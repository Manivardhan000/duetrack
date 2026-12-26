import os
import tempfile
import unittest
from datetime import timedelta
from fastapi.testclient import TestClient
from backend.app import app,today,status_for

class LedgerTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.old=dict(os.environ)
        os.environ.update(DUETRACK_DB=self.temp.name+"/test.db",DUETRACK_SEED="0")
        self.client=TestClient(app).__enter__()
        self.tenant=self.client.post("/api/tenants",json={"name":"Test Tenant","room":"101","phone":"","rent_paise":500000}).json()["id"]
        self.month=today().strftime("%Y-%m")
        self.rent=self.make_rent(self.month,today().isoformat())
    def tearDown(self):
        self.client.__exit__(None,None,None)
        os.environ.clear();os.environ.update(self.old);self.temp.cleanup()
    def make_rent(self,month,due):
        r=self.client.post("/api/rents",json={"tenant_id":self.tenant,"month":month,"due_date":due,"amount_paise":500000})
        self.assertEqual(r.status_code,201,r.text)
        return r.json()["id"]
    def pay(self,amount,ref="P1"):
        return self.client.post("/api/payments",json={"rent_id":self.rent,"amount_paise":amount,"method":"UPI","reference":ref,"paid_on":today().isoformat()})
    def row(self):
        return next(x for x in self.client.get("/api/rents").json() if x["id"]==self.rent)
    def receipt(self,amount,ref="R1"):
        return self.client.post("/api/receipts",json={"payer":"Parent","amount_paise":amount,"method":"UPI","reference":ref,"paid_on":today().isoformat()})
    def allocate(self,rid):
        return self.client.post(f"/api/receipts/{rid}/allocate",json={"rent_id":self.rent})
    def test_full(self):
        self.assertEqual(self.pay(500000).status_code,201);self.assertEqual(self.row()["status"],"Paid")
    def test_partial(self):
        self.assertEqual(self.pay(150000).status_code,201);self.assertEqual(self.row()["balance_paise"],350000)
        self.assertEqual(self.row()["status"],"Pending")
    def test_overdue_logic(self):
        self.assertEqual(status_for(100,20,"2025-01-01","2025-01-02"),"Overdue")
        prev=today().replace(day=1)-timedelta(days=1)
        self.make_rent(prev.strftime("%Y-%m"),prev.isoformat())
        self.assertEqual(len(self.client.get("/api/rents?status=Overdue").json()),1)
    def test_multiple_months(self):
        prev=today().replace(day=1)-timedelta(days=1)
        self.make_rent(prev.strftime("%Y-%m"),prev.isoformat())
        self.assertEqual(self.client.get("/api/dashboard").json()["outstanding_paise"],1000000)
    def test_invalid_amount(self):
        for amount in (-100,0,500001,10.5):
            self.assertEqual(self.pay(amount).status_code,422)
        self.assertEqual(self.row()["paid_paise"],0)
    def test_duplicate_reference(self):
        self.assertEqual(self.pay(100000,"AbC").status_code,201)
        self.assertEqual(self.pay(100000,"abc").status_code,409)
        self.assertEqual(self.receipt(100000,"ABC").status_code,409)
        self.assertEqual(self.row()["paid_paise"],100000)
    def test_search_filter(self):
        self.assertEqual(len(self.client.get("/api/rents?search=101&status=Pending").json()),1)
        self.assertEqual(self.client.get("/api/rents?search=missing").json(),[])
    def test_reminder(self):
        self.pay(150000)
        self.assertIn("3,500.00",self.client.get(f"/api/rents/{self.rent}/reminder").json()["message"])
    def test_persistence(self):
        self.pay(150000)
        with TestClient(app) as new:
            self.assertEqual(new.get("/api/rents").json()[0]["paid_paise"],150000)
    def test_unmatched_then_allocate(self):
        rid=self.receipt(250000).json()["id"]
        self.assertEqual(self.row()["paid_paise"],0)
        self.assertEqual(self.allocate(rid).status_code,200)
        self.assertEqual(self.row()["balance_paise"],250000)
        self.assertEqual(self.allocate(rid).status_code,409)
        self.assertEqual(self.pay(10000,"R1").status_code,409)
    def test_overallocation(self):
        rid=self.receipt(500001).json()["id"]
        self.assertEqual(self.allocate(rid).status_code,422)
        self.assertEqual(self.row()["paid_paise"],0)
        self.assertIsNone(self.client.get("/api/receipts").json()[0]["payment_id"])
    def test_duplicate_month(self):
        r=self.client.post("/api/rents",json={"tenant_id":self.tenant,"month":self.month,"due_date":today().isoformat(),"amount_paise":500000})
        self.assertEqual(r.status_code,409)
    def test_export(self):
        self.assertIn("Test Tenant",self.client.get("/api/export").text)

if __name__=="__main__": unittest.main()
