"""DueTrack: small, single-owner rent ledger. Monetary values are integer paise."""
import csv
import io
import os
import re
import sqlite3
from contextlib import asynccontextmanager, contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

ROOT = Path(__file__).resolve().parents[1]
IST = timezone(timedelta(hours=5, minutes=30))
def today():
    return datetime.now(IST).date()
def db_path():
    return Path(os.getenv("DUETRACK_DB", str(ROOT / "data" / "duetrack.sqlite3")))
@contextmanager
def db():
    path = db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(path, timeout=10)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    try:
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise
    finally:
        con.close()

SCHEMA = """
CREATE TABLE IF NOT EXISTS tenants (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, room TEXT NOT NULL,
 phone TEXT NOT NULL, rent_paise INTEGER NOT NULL CHECK(rent_paise>0)
);
CREATE TABLE IF NOT EXISTS rents (
 id INTEGER PRIMARY KEY, tenant_id INTEGER NOT NULL REFERENCES tenants(id),
 month TEXT NOT NULL, due_date TEXT NOT NULL,
 amount_paise INTEGER NOT NULL CHECK(amount_paise>0), UNIQUE(tenant_id,month)
);
CREATE TABLE IF NOT EXISTS payments (
 id INTEGER PRIMARY KEY, rent_id INTEGER NOT NULL REFERENCES rents(id),
 amount_paise INTEGER NOT NULL CHECK(amount_paise>0),
 method TEXT NOT NULL CHECK(method IN ('UPI','Cash')),
 reference TEXT NOT NULL UNIQUE COLLATE NOCASE,
 paid_on TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS receipts (
 id INTEGER PRIMARY KEY, payer TEXT NOT NULL, amount_paise INTEGER NOT NULL CHECK(amount_paise>0),
 method TEXT NOT NULL CHECK(method IN ('UPI','Cash')), reference TEXT NOT NULL UNIQUE COLLATE NOCASE,
 paid_on TEXT NOT NULL, payment_id INTEGER UNIQUE REFERENCES payments(id)
);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
"""
RENT_SQL = """
SELECT r.id,r.tenant_id,r.month,r.due_date,r.amount_paise,t.name,t.room,t.phone,
 COALESCE(SUM(p.amount_paise),0) AS paid_paise
FROM rents r JOIN tenants t ON t.id=r.tenant_id
LEFT JOIN payments p ON p.rent_id=r.id GROUP BY r.id
"""
def status_for(amount, paid, due_date, as_of):
    if paid >= amount:
        return "Paid"
    if due_date < as_of:
        return "Overdue"
    return "Pending"
def decorate(row, as_of=None):
    item = dict(row)
    item["balance_paise"] = item["amount_paise"] - item["paid_paise"]
    item["status"] = status_for(item["amount_paise"], item["paid_paise"], item["due_date"], as_of or today().isoformat())
    return item
def seed(con):
    if con.execute("SELECT 1 FROM meta WHERE key='initialized'").fetchone():
        return
    if os.getenv("DUETRACK_SEED", "1") == "1":
        current = today().replace(day=1)
        previous = (current - timedelta(days=1)).replace(day=1)
        people = [("Arjun Rao","101",6500),("Meera Shah","102",7500),("Rohan Kumar","103",6000),("Priya Varma","201",8000),("Sana Khan","202",7000),("Vikram Das","203",6500)]
        for i,(name,room,rent) in enumerate(people,1):
            con.execute("INSERT INTO tenants VALUES(?,?,?,?,?)",(i,name,room,"",rent*100))
            due = current.replace(day=5 if i < 5 else 28)
            rid = con.execute("INSERT INTO rents(tenant_id,month,due_date,amount_paise) VALUES(?,?,?,?)",(i,current.strftime("%Y-%m"),due.isoformat(),rent*100)).lastrowid
            if i in (1,2,4,5):
                amount = rent if i in (1,2,5) else 3000
                con.execute("INSERT INTO payments(rent_id,amount_paise,method,reference,paid_on) VALUES(?,?,?,?,?)",(rid,amount*100,"UPI" if i!=2 else "Cash",f"DEMO-{i}",min(today(),current.replace(day=3)).isoformat()))
        con.execute("INSERT INTO rents(tenant_id,month,due_date,amount_paise) VALUES(?,?,?,?)",(3,previous.strftime("%Y-%m"),previous.replace(day=5).isoformat(),600000))
        con.execute("INSERT INTO receipts(payer,amount_paise,method,reference,paid_on) VALUES(?,?,?,?,?)",("A. Kumar (payer name differs)",250000,"UPI","DEMO-UNMATCHED-01",today().isoformat()))
    con.execute("INSERT INTO meta VALUES('initialized','1')")

@asynccontextmanager
async def lifespan(app):
    with db() as con:
        con.executescript(SCHEMA)
        con.execute("BEGIN IMMEDIATE")
        seed(con)
    yield
app = FastAPI(title="DueTrack API",version="1.0.0",lifespan=lifespan)

class TenantIn(BaseModel):
    name: str = Field(min_length=1,max_length=80)
    room: str = Field(min_length=1,max_length=30)
    phone: str = Field(default="",max_length=10)
    rent_paise: int = Field(gt=0,le=100000000,strict=True)
    @field_validator("name","room","phone",mode="before")
    @classmethod
    def trim(cls,v):
        return v.strip() if isinstance(v,str) else v
    @field_validator("phone")
    @classmethod
    def phone_check(cls,v):
        if v and not re.fullmatch(r"[6-9][0-9]{9}",v):
            raise ValueError("Use a 10-digit Indian mobile number or leave blank")
        return v

class RentIn(BaseModel):
    tenant_id: int
    month: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    due_date: date
    amount_paise: int = Field(gt=0,le=100000000,strict=True)

class PaymentIn(BaseModel):
    rent_id: int
    amount_paise: int = Field(gt=0,le=100000000,strict=True)
    method: Literal["UPI","Cash"]
    reference: str = Field(min_length=1,max_length=80)
    paid_on: date
    @field_validator("reference",mode="before")
    @classmethod
    def normalize(cls,v):
        return v.strip() if isinstance(v,str) else v

@app.get("/api/tenants")
def tenants():
    with db() as con:
        return [dict(r) for r in con.execute("SELECT * FROM tenants ORDER BY name,id")]

@app.post("/api/tenants",status_code=201)
def add_tenant(body:TenantIn):
    with db() as con:
        tid=con.execute("INSERT INTO tenants(name,room,phone,rent_paise) VALUES(?,?,?,?)",(body.name,body.room,body.phone,body.rent_paise)).lastrowid
        return dict(con.execute("SELECT * FROM tenants WHERE id=?",(tid,)).fetchone())

@app.post("/api/rents",status_code=201)
def create_rent(body:RentIn):
    if body.due_date.strftime("%Y-%m") != body.month:
        raise HTTPException(422,"Due date must fall within the rent month")
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        if not con.execute("SELECT 1 FROM tenants WHERE id=?",(body.tenant_id,)).fetchone():
            raise HTTPException(404,"Tenant not found")
        try:
            rid=con.execute("INSERT INTO rents(tenant_id,month,due_date,amount_paise) VALUES(?,?,?,?)",(body.tenant_id,body.month,body.due_date.isoformat(),body.amount_paise)).lastrowid
        except sqlite3.IntegrityError:
            raise HTTPException(409,"Rent already exists for this tenant and month")
        return {"id":rid}

def all_rents(con):
    return [decorate(r) for r in con.execute(RENT_SQL+" ORDER BY r.month DESC,t.name")]

@app.get("/api/rents")
def rents(search:str="",status:Literal["All","Paid","Pending","Overdue"]="All",month:str=""):
    with db() as con:
        return [r for r in all_rents(con) if (status=="All" or r["status"]==status) and (not month or r["month"]==month) and (not search or search.casefold() in f'{r["name"]} {r["room"]}'.casefold())]

@app.get("/api/dashboard")
def dashboard():
    with db() as con:
        rows=all_rents(con)
        count=con.execute("SELECT COUNT(*) FROM tenants").fetchone()[0]
        return {"tenants":count,"billed_paise":sum(r["amount_paise"] for r in rows),"collected_paise":sum(r["paid_paise"] for r in rows),"outstanding_paise":sum(r["balance_paise"] for r in rows),"overdue_paise":sum(r["balance_paise"] for r in rows if r["status"]=="Overdue"),"counts":{s:sum(r["status"]==s for r in rows) for s in ("Paid","Pending","Overdue")},"as_of":today().isoformat()}

@app.post("/api/payments",status_code=201)
def record_payment(body:PaymentIn):
    if body.paid_on > today():
        raise HTTPException(422,"Payment date cannot be in the future")
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        if con.execute("SELECT 1 FROM payments WHERE reference=? UNION SELECT 1 FROM receipts WHERE reference=?",(body.reference,body.reference)).fetchone():
            raise HTTPException(409,"Payment reference already recorded")
        row=con.execute("SELECT amount_paise,(SELECT COALESCE(SUM(amount_paise),0) FROM payments WHERE rent_id=rents.id) AS paid FROM rents WHERE id=?",(body.rent_id,)).fetchone()
        if not row:
            raise HTTPException(404,"Rent record not found")
        if body.amount_paise > row["amount_paise"]-row["paid"]:
            raise HTTPException(422,"Payment exceeds outstanding balance")
        pid=con.execute("INSERT INTO payments(rent_id,amount_paise,method,reference,paid_on) VALUES(?,?,?,?,?)",(body.rent_id,body.amount_paise,body.method,body.reference,body.paid_on.isoformat())).lastrowid
        return {"id":pid}
class ReceiptIn(BaseModel):
    payer: str = Field(min_length=1,max_length=80)
    amount_paise: int = Field(gt=0,le=100000000,strict=True)
    method: Literal["UPI","Cash"]
    reference: str = Field(min_length=1,max_length=80)
    paid_on: date
    @field_validator("payer","reference",mode="before")
    @classmethod
    def trim(cls,v):
        return v.strip() if isinstance(v,str) else v

class AllocationIn(BaseModel):
    rent_id: int

@app.get("/api/receipts")
def receipts():
    with db() as con:
        return [dict(r) for r in con.execute("SELECT * FROM receipts ORDER BY payment_id IS NOT NULL,id DESC")]

@app.post("/api/receipts",status_code=201)
def add_receipt(body:ReceiptIn):
    if body.paid_on > today(): raise HTTPException(422,"Payment date cannot be in the future")
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        if con.execute("SELECT 1 FROM payments WHERE reference=? UNION SELECT 1 FROM receipts WHERE reference=?",(body.reference,body.reference)).fetchone():
            raise HTTPException(409,"Reference already recorded")
        rid=con.execute("INSERT INTO receipts(payer,amount_paise,method,reference,paid_on) VALUES(?,?,?,?,?)",(body.payer,body.amount_paise,body.method,body.reference,body.paid_on.isoformat())).lastrowid
        return {"id":rid}

@app.post("/api/receipts/{receipt_id}/allocate")
def allocate(receipt_id:int,body:AllocationIn):
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        receipt=con.execute("SELECT * FROM receipts WHERE id=?",(receipt_id,)).fetchone()
        if not receipt: raise HTTPException(404,"Receipt not found")
        if receipt["payment_id"]: raise HTTPException(409,"Receipt already allocated")
        row=con.execute("SELECT amount_paise-COALESCE((SELECT SUM(amount_paise) FROM payments WHERE rent_id=rents.id),0) AS balance FROM rents WHERE id=?",(body.rent_id,)).fetchone()
        if not row: raise HTTPException(404,"Rent record not found")
        if receipt["amount_paise"]>row["balance"]: raise HTTPException(422,"Receipt exceeds outstanding balance; leave it unmatched for manual review")
        pid=con.execute("INSERT INTO payments(rent_id,amount_paise,method,reference,paid_on) VALUES(?,?,?,?,?)",(body.rent_id,receipt["amount_paise"],receipt["method"],receipt["reference"],receipt["paid_on"])).lastrowid
        con.execute("UPDATE receipts SET payment_id=? WHERE id=?",(pid,receipt_id))
        return {"payment_id":pid}

@app.get("/api/payments")
def payments(rent_id:int|None=None):
    with db() as con:
        return [dict(r) for r in con.execute("SELECT p.*,t.name,t.room,r.month FROM payments p JOIN rents r ON r.id=p.rent_id JOIN tenants t ON t.id=r.tenant_id WHERE (? IS NULL OR p.rent_id=?) ORDER BY p.paid_on DESC,p.id DESC",(rent_id,rent_id))]
@app.get("/api/rents/{rid}/reminder")
def reminder(rid:int):
    with db() as con:
        row=next((r for r in all_rents(con) if r["id"]==rid),None)
        if not row: raise HTTPException(404,"Rent record not found")
        if not row["balance_paise"]: raise HTTPException(409,"Rent is already paid")
        amount=f'{row["balance_paise"]/100:,.2f}'
        msg=f'Hi {row["name"]}, a friendly reminder: Rs. {amount} rent for {row["month"]} (room {row["room"]}) remains outstanding. Due date: {row["due_date"]}. Please confirm after payment. Thank you!'
        return {"message":msg,"phone":row["phone"]}
@app.get("/api/export")
def export():
    def safe(value):
        return "'"+value if isinstance(value,str) and value.startswith(("=","+","-","@","\t","\r","\n")) else value
    with db() as con:
        rows=all_rents(con)
    out=io.StringIO()
    writer=csv.writer(out)
    writer.writerow(["Tenant","Room","Month","Due date","Rent INR","Paid INR","Balance INR","Status"])
    for r in rows:
        writer.writerow([safe(r["name"]),safe(r["room"]),r["month"],r["due_date"],f'{r["amount_paise"]/100:.2f}',f'{r["paid_paise"]/100:.2f}',f'{r["balance_paise"]/100:.2f}',r["status"]])
    return StreamingResponse(iter([out.getvalue()]),media_type="text/csv",headers={"Content-Disposition":"attachment; filename=duetrack-ledger.csv"})

dist=ROOT/"frontend"/"dist"
if dist.exists():
    app.mount("/",StaticFiles(directory=dist,html=True),name="frontend")

# Optional shared demo access, including static files and OpenAPI.
import secrets
import base64
from fastapi import Request
from fastapi.responses import Response

@app.middleware("http")
async def demo_access(request: Request, call_next):
    password = os.getenv("DUETRACK_PASSWORD")
    if password:
        expected = b"Basic " + base64.b64encode(("owner:" + password).encode())
        if not secrets.compare_digest(request.headers.get("authorization","").encode(), expected):
            return Response(status_code=401, headers={"WWW-Authenticate":'Basic realm="DueTrack"'})
    return await call_next(request)
