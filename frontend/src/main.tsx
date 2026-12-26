import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Building2,
  LayoutDashboard,
  Inbox,
  Users,
  ReceiptText,
  Download,
  Plus,
  Search,
  ArrowUpRight,
  Wallet,
  Clock,
  CheckCircle2,
  AlertCircle,
  X,
  MessageCircle,
  ChevronRight,
  Menu,
  Copy,
  RefreshCw,
} from "lucide-react";
import "./style.css";
type Rent = {
  id: number;
  tenant_id: number;
  name: string;
  room: string;
  month: string;
  due_date: string;
  amount_paise: number;
  paid_paise: number;
  balance_paise: number;
  status: string;
};
type Tenant = {
  id: number;
  name: string;
  room: string;
  phone: string;
  rent_paise: number;
};
type Receipt = {
  id: number;
  payer: string;
  amount_paise: number;
  method: string;
  reference: string;
  paid_on: string;
  payment_id: number | null;
};
type Payment = {
  rent_id: number;
  id: number;
  name: string;
  room: string;
  month: string;
  amount_paise: number;
  method: string;
  reference: string;
  paid_on: string;
};
type Stats = {
  tenants: number;
  billed_paise: number;
  collected_paise: number;
  outstanding_paise: number;
  overdue_paise: number;
  counts: Record<string, number>;
  as_of: string;
};
type Modal = {
  type: "tenant" | "rent" | "receipt" | "allocate" | "payment" | "reminder";
  rent?: Rent;
  receipt?: Receipt;
};
const money = (v: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(v / 100);
const monthName = (v: string) =>
  new Date(v + "-01T12:00:00").toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  });
const dateName = (v: string) =>
  new Date(v + "T12:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const ist = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
async function api<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(
    "/api" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  if (!res.ok) {
    let d = await res.json();
    throw new Error(
      typeof d.detail === "string"
        ? d.detail
        : d.detail?.map((x: any) => x.msg).join("; ") || "Request failed",
    );
  }
  return res.json();
}
const tabs = [
  ["Overview", LayoutDashboard],
  ["Payment inbox", Inbox],
  ["Rent ledger", ReceiptText],
  ["Tenants", Users],
  ["Payment history", Clock],
] as const;
function App() {
  const [tab, setTab] = useState("Overview"),
    [rents, setRents] = useState<Rent[]>([]),
    [tenants, setTenants] = useState<Tenant[]>([]),
    [receipts, setReceipts] = useState<Receipt[]>([]),
    [payments, setPayments] = useState<Payment[]>([]),
    [stats, setStats] = useState<Stats | null>(null),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState("All"),
    [month, setMonth] = useState(""),
    [modal, setModal] = useState<Modal | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [menu, setMenu] = useState(false),
    [loading, setLoading] = useState(true);
  async function refresh() {
    try {
      setError("");
      let [r, t, e, p, s] = await Promise.all([
        api<Rent[]>("/rents"),
        api<Tenant[]>("/tenants"),
        api<Receipt[]>("/receipts"),
        api<Payment[]>("/payments"),
        api<Stats>("/dashboard"),
      ]);
      setRents(r);
      setTenants(t);
      setReceipts(e);
      setPayments(p);
      setStats(s);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 4000);
      return () => clearTimeout(t);
    }
  }, [notice]);
  const outstanding = receipts.filter((r) => !r.payment_id),
    unmatched = outstanding.reduce((s, r) => s + r.amount_paise, 0);
  const filtered = rents.filter(
    (r) =>
      (status === "All" || r.status === status) &&
      (!month || r.month === month) &&
      (!query ||
        [r.name, r.room].join(" ").toLowerCase().includes(query.toLowerCase())),
  );
  const select = (t: string) => {
    setTab(t);
    setQuery("");
    setStatus("All");
    setMonth("");
    setMenu(false);
  };
  const rate = stats?.billed_paise
    ? Math.round((stats.collected_paise / stats.billed_paise) * 100)
    : 0;
  const [statement, setStatement] = useState<Tenant | null>(null);
  const table = (items: Rent[]) => (
    <div className="tableScroll">
      <table>
        <thead>
          <tr>
            <th>Tenant / room</th>
            <th>Period</th>
            <th>Rent</th>
            <th>Received</th>
            <th>Balance</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((r) => (
            <tr key={r.id}>
              <td>
                <div className="person">
                  <span className="avatar">
                    {r.name
                      .split(" ")
                      .map((x) => x[0])
                      .slice(0, 2)
                      .join("")}
                  </span>
                  <div>
                    <b>{r.name}</b>
                    <small>Room {r.room}</small>
                  </div>
                </div>
              </td>
              <td>
                {monthName(r.month)}
                <small>Due {dateName(r.due_date)}</small>
              </td>
              <td>{money(r.amount_paise)}</td>
              <td>{money(r.paid_paise)}</td>
              <td className={r.balance_paise ? "balance" : ""}>
                {money(r.balance_paise)}
              </td>
              <td>
                <span className={"pill " + r.status.toLowerCase()}>
                  {r.status}
                </span>
              </td>
              <td>
                <div className="actions">
                  {r.balance_paise > 0 ? (
                    <>
                      <button
                        className="iconbutton"
                        title="Record payment"
                        aria-label={"Record payment for " + r.name}
                        onClick={() => setModal({ type: "payment", rent: r })}
                      >
                        <Plus size={17} />
                      </button>
                      <button
                        className="iconbutton"
                        title="Generate reminder"
                        aria-label={"Generate reminder for " + r.name}
                        onClick={() => setModal({ type: "reminder", rent: r })}
                      >
                        <MessageCircle size={17} />
                      </button>
                    </>
                  ) : (
                    <CheckCircle2 size={18} className="green" />
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!items.length && <div className="empty">No matching rent records.</div>}
    </div>
  );
  return (
    <div className="app">
      <aside className={menu ? "sidebar show" : "sidebar"}>
        <div className="brand">
          <div className="brandicon">
            <Building2 size={25} />
          </div>
          <div>
            DueTrack<small>RENT RECONCILIATION</small>
          </div>
        </div>
        <div className="workspace">
          <span className="workicon">S</span>
          <div>
            <b>Sunrise Residency</b>
            <small>Demo workspace</small>
          </div>
        </div>
        <nav>
          {tabs.map(([label, Icon]) => (
            <button
              key={label}
              className={tab === label ? "active" : ""}
              onClick={() => select(label)}
            >
              <Icon size={19} />
              {label}
              {label === "Payment inbox" && outstanding.length > 0 && (
                <em>{outstanding.length}</em>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebottom">
          <span className="dot" />{" "}
          <div>
            <b>Local demo</b>
            <small>Synthetic data · No bank connection</small>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="mobileMenu iconbutton"
            aria-label="Toggle menu"
            onClick={() => setMenu(!menu)}
          >
            <Menu />
          </button>
          <div className="crumb">
            Workspace <ChevronRight size={14} /> <b>{tab}</b>
          </div>
          <div className="headright">
            <a className="button secondary" href="/api/export">
              <Download size={17} /> Export CSV
            </a>
            <button
              className="button primary"
              onClick={() => setModal({ type: "receipt" })}
            >
              <Plus size={18} /> Add receipt
            </button>
          </div>
        </header>
        <div className="content">
          <div className="intro">
            <div>
              <div className="eyebrow">SUNRISE RESIDENCY</div>
              <h1>{tab === "Overview" ? "Collection overview" : tab}</h1>
              <p>
                {tab === "Overview"
                  ? "All rent periods · " + (stats?.tenants || 0) + " tenants"
                  : tab === "Payment inbox"
                    ? "Review incoming payments before they change any tenant balance."
                    : tab === "Rent ledger"
                      ? "Track rent by tenant and month, with every partial payment accounted for."
                      : tab === "Tenants"
                        ? "Manage tenant records and monthly rent amounts."
                        : "Review allocated payments and their unique receipt references."}
              </p>
            </div>
            {tab === "Overview" && stats && (
              <span className="datebox">
                <Clock size={16} /> As of {dateName(stats.as_of)}
              </span>
            )}
            {tab === "Tenants" && (
              <button
                className="button primary"
                onClick={() => setModal({ type: "tenant" })}
              >
                <Plus size={18} /> Add tenant
              </button>
            )}
            {tab === "Rent ledger" && (
              <button
                className="button primary"
                onClick={() => setModal({ type: "rent" })}
              >
                <Plus size={18} /> Create rent
              </button>
            )}
          </div>
          {error && (
            <div role="alert" className="error">
              {error} <button onClick={refresh}>Retry</button>
            </div>
          )}
          {loading && <div className="empty">Loading ledger…</div>}
          {tab === "Overview" && stats && (
            <>
              <div className="quick">
                <button onClick={() => setModal({ type: "tenant" })}>
                  <Users size={17} /> Add tenant
                </button>
                <button onClick={() => setModal({ type: "rent" })}>
                  <ReceiptText size={17} /> Create rent
                </button>
                <button
                  onClick={() => {
                    select("Rent ledger");
                    setStatus("Overdue");
                  }}
                >
                  <Clock size={17} /> Review overdue
                </button>
                <button onClick={refresh}>
                  <RefreshCw size={16} /> Refresh
                </button>
              </div>
              <div className="cards">
                {[
                  {
                    label: "Total billed",
                    v: stats.billed_paise,
                    icon: Wallet,
                    desc: "All rent records",
                    c: "navy",
                  },
                  {
                    label: "Collected",
                    v: stats.collected_paise,
                    icon: CheckCircle2,
                    desc: rate + "% of billed amount",
                    c: "green",
                  },
                  {
                    label: "Outstanding",
                    v: stats.outstanding_paise,
                    icon: Clock,
                    desc: "Unpaid tenant balances",
                    c: "gold",
                  },
                  {
                    label: "Overdue",
                    v: stats.overdue_paise,
                    icon: AlertCircle,
                    desc: "Past due date",
                    c: "red",
                  },
                ].map((x) => (
                  <div key={x.label} className="card metric">
                    <div className="metriclabel">
                      {x.label}
                      <span className={"metricicon " + x.c}>
                        <x.icon size={20} />
                      </span>
                    </div>
                    <strong>{money(x.v)}</strong>
                    <small>{x.desc}</small>
                  </div>
                ))}
              </div>
              <div className="summarygrid">
                <section className="card chart">
                  <div className="sectionhead">
                    <div>
                      <h2>Collection progress</h2>
                      <p>Across all rent periods</p>
                    </div>
                    <span className="pill paid">{rate}% collected</span>
                  </div>
                  <div className="bar">
                    <div style={{ width: rate + "%" }} />
                  </div>
                  <div className="legend">
                    <span>
                      <i className="marker greenbg" /> Collected{" "}
                      <b>{money(stats.collected_paise)}</b>
                    </span>
                    <span>
                      <i className="marker graybg" /> Outstanding{" "}
                      <b>{money(stats.outstanding_paise)}</b>
                    </span>
                  </div>
                  <div className="countgrid">
                    {Object.entries(stats.counts).map(([k, v]) => (
                      <div key={k}>
                        <small>{k}</small>
                        <b>{v}</b>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="card inboxcall">
                  <div className="inboxicon">
                    <Inbox size={25} />
                  </div>
                  <h2>
                    {outstanding.length} unmatched receipt
                    {outstanding.length !== 1 ? "s" : ""}
                  </h2>
                  <strong>{money(unmatched)}</strong>
                  <p>
                    Money recorded in the inbox is not counted as rent collected
                    until you verify the tenant and month.
                  </p>
                  <button
                    className="button primary"
                    onClick={() => select("Payment inbox")}
                  >
                    Review inbox <ArrowUpRight size={17} />
                  </button>
                </section>
              </div>
              <section className="card ledger">
                <div className="sectionhead">
                  <div>
                    <h2>Recent rent records</h2>
                    <p>All periods · Latest month first</p>
                  </div>
                  <button
                    className="textbutton"
                    onClick={() => select("Rent ledger")}
                  >
                    View ledger <ChevronRight size={16} />
                  </button>
                </div>
                {table(rents.slice(0, 6))}
              </section>
            </>
          )}
          {tab === "Rent ledger" && (
            <section className="card ledger">
              <div className="filters">
                <label className="search">
                  <Search size={18} />
                  <input
                    aria-label="Search tenants"
                    placeholder="Search tenant or room"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Status filter"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {["All", "Paid", "Pending", "Overdue"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <select
                  aria-label="Month filter"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                >
                  <option value="">All months</option>
                  {[...new Set(rents.map((r) => r.month))].map((m) => (
                    <option value={m} key={m}>
                      {monthName(m)}
                    </option>
                  ))}
                </select>
                <button
                  className="textbutton"
                  onClick={() => {
                    setQuery("");
                    setStatus("All");
                    setMonth("");
                  }}
                >
                  Clear filters
                </button>
              </div>
              {table(filtered)}
            </section>
          )}
          {tab === "Payment inbox" && (
            <>
              <div className="callout">
                <Inbox size={22} />
                <div>
                  <b>{money(unmatched)} awaiting allocation</b>
                  <p>
                    Check the payer name, reference and amount against your bank
                    app or cash receipt. Confirm the correct month with the
                    tenant; no automatic matching.
                  </p>
                </div>
              </div>
              <div className="receiptgrid">
                {receipts.map((r) => (
                  <section className="card receipt" key={r.id}>
                    <div className="sectionhead">
                      <div className="avatar">
                        {r.method === "UPI" ? "UP" : "CA"}
                      </div>
                      <span
                        className={
                          "pill " + (r.payment_id ? "paid" : "pending")
                        }
                      >
                        {r.payment_id ? "Allocated" : "Unmatched"}
                      </span>
                    </div>
                    <h2>{money(r.amount_paise)}</h2>
                    <b>{r.payer}</b>
                    <small>
                      {r.method} · {dateName(r.paid_on)}
                    </small>
                    <div className="reference">
                      <small>Reference</small>
                      <b>{r.reference}</b>
                    </div>
                    {!r.payment_id ? (
                      <button
                        className="button primary"
                        onClick={() =>
                          setModal({ type: "allocate", receipt: r })
                        }
                      >
                        Match to rent <ChevronRight size={16} />
                      </button>
                    ) : (
                      <span className="green">Allocation complete</span>
                    )}
                  </section>
                ))}
                {!receipts.length && (
                  <div className="empty">
                    No receipts yet. Add one to begin.
                  </div>
                )}
              </div>
            </>
          )}
          {tab === "Tenants" && (
            <section className="card ledger">
              <div className="tableScroll">
                <table>
                  <thead>
                    <tr>
                      <th>Tenant</th>
                      <th>Room</th>
                      <th>Monthly rent</th>
                      <th>Mobile</th>
                      <th>Account</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tenants.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <b>{t.name}</b>
                        </td>
                        <td>{t.room}</td>
                        <td>{money(t.rent_paise)}</td>
                        <td>{t.phone || "Not entered"}</td>
                        <td>
                          <button
                            className="textbutton"
                            onClick={() => setStatement(t)}
                          >
                            Statement <ChevronRight size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {tab === "Payment history" && (
            <section className="card ledger">
              <div className="tableScroll">
                <table>
                  <thead>
                    <tr>
                      <th>Tenant</th>
                      <th>Rent month</th>
                      <th>Amount</th>
                      <th>Method</th>
                      <th>Reference</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <b>{p.name}</b>
                          <small>Room {p.room}</small>
                        </td>
                        <td>{monthName(p.month)}</td>
                        <td>{money(p.amount_paise)}</td>
                        <td>{p.method}</td>
                        <td>{p.reference}</td>
                        <td>{dateName(p.paid_on)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!payments.length && (
                  <div className="empty">No allocated payments yet.</div>
                )}
              </div>
            </section>
          )}
          <footer>
            DueTrack · Prototype for SmartDocs / Vector · All initial records
            are synthetic
          </footer>
        </div>
      </main>
      {statement && (
        <div className="overlay">
          <section
            className="modal"
            role="dialog"
            aria-label="Tenant statement"
          >
            <div className="sectionhead">
              <h2>
                {statement.name} · {statement.room}
              </h2>
              <button
                aria-label="Close statement"
                className="iconbutton"
                onClick={() => setStatement(null)}
              >
                <X />
              </button>
            </div>
            <div className="preview">
              <p>Total outstanding</p>
              <strong>
                {money(
                  rents
                    .filter((r) => r.tenant_id === statement.id)
                    .reduce((a, b) => a + b.balance_paise, 0),
                )}
              </strong>
            </div>
            {rents
              .filter((r) => r.tenant_id === statement.id)
              .map((r) => (
                <article key={r.id} className="py-4 border-b border-slate-200">
                  <div className="sectionhead">
                    <b>{monthName(r.month)}</b>
                    <span className={"pill " + r.status.toLowerCase()}>
                      {r.status}
                    </span>
                  </div>
                  <p>
                    Rent {money(r.amount_paise)} · Balance{" "}
                    {money(r.balance_paise)}
                  </p>
                  {payments
                    .filter((x) => x.rent_id === r.id)
                    .map((x) => (
                      <small key={x.id}>
                        {dateName(x.paid_on)} · {x.method} ·{" "}
                        {money(x.amount_paise)} · {x.reference}
                      </small>
                    ))}
                </article>
              ))}
            {!rents.some((r) => r.tenant_id === statement.id) && (
              <p>No rent recorded yet.</p>
            )}
            <button
              className="button primary mt-4"
              onClick={() => window.print()}
            >
              Print or save PDF
            </button>
          </section>
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 size={20} />
          {notice}
        </div>
      )}
      {modal && (
        <FormModal
          key={modal.type}
          modal={modal}
          unresolved={outstanding.length}
          tenants={tenants}
          rents={rents}
          close={() => setModal(null)}
          done={async (s) => {
            setModal(null);
            setNotice(s);
            await refresh();
          }}
        />
      )}
    </div>
  );
}
function FormModal({
  modal,
  unresolved,
  tenants,
  rents,
  close,
  done,
}: {
  modal: Modal;
  unresolved: number;
  tenants: Tenant[];
  rents: Rent[];
  close: () => void;
  done: (s: string) => void;
}) {
  const [chosen, choose] = useState(0);
  const target = rents.find((x) => x.id === chosen);
  const [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [tenant, setTenant] = useState(tenants[0]?.id || 0),
    [message, setMessage] = useState(""),
    [phone, setPhone] = useState(""),
    [copied, setCopied] = useState(false);
  const { type, rent, receipt } = modal;
  useEffect(() => {
    if (type === "reminder" && rent)
      api<{ message: string; phone: string }>("/rents/" + rent.id + "/reminder")
        .then((r) => {
          setMessage(r.message);
          setPhone(r.phone);
        })
        .catch((e) => setErr(String(e)));
  }, [type, rent]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [close]);
  const title = {
    tenant: "Add tenant",
    rent: "Create monthly rent",
    receipt: "Record incoming receipt",
    allocate: "Match receipt to rent",
    payment: "Record verified payment",
    reminder: "Generate reminder",
  }[type];
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const val = (k: string) => String(f.get(k) || "");
    const paise = (k: string) => Math.round(Number(val(k)) * 100);
    try {
      if (type === "tenant")
        await api("/tenants", {
          name: val("name"),
          room: val("room"),
          phone: val("phone"),
          rent_paise: paise("amount"),
        });
      else if (type === "rent")
        await api("/rents", {
          tenant_id: tenant,
          month: val("month"),
          due_date: val("due_date"),
          amount_paise: paise("amount"),
        });
      else if (type === "receipt")
        await api("/receipts", {
          payer: val("payer"),
          amount_paise: paise("amount"),
          method: val("method"),
          reference: val("reference"),
          paid_on: val("paid_on"),
        });
      else if (type === "payment")
        await api("/payments", {
          rent_id: rent!.id,
          amount_paise: paise("amount"),
          method: val("method"),
          reference: val("reference"),
          paid_on: val("paid_on"),
        });
      else if (type === "allocate")
        await api("/receipts/" + receipt!.id + "/allocate", {
          rent_id: Number(val("rent_id")),
        });
      done(
        type === "allocate"
          ? "Receipt allocated successfully"
          : type === "receipt"
            ? "Receipt added to unmatched inbox"
            : "Saved successfully",
      );
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const amount = (v?: number) => (
    <label>
      Amount (₹)
      <input
        name="amount"
        type="number"
        min=".01"
        max={type === "payment" ? rent!.balance_paise / 100 : 1000000}
        step=".01"
        defaultValue={v}
        required
      />
    </label>
  );
  return (
    <div
      className="overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) close();
      }}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="sectionhead">
          <h2 id="modal-title">{title}</h2>
          <button
            className="iconbutton"
            aria-label="Close dialog"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {err && (
          <div className="error" role="alert">
            {err}
          </div>
        )}
        {type === "reminder" ? (
          <>
            {unresolved > 0 && (
              <div className="error">
                Check the inbox first. {unresolved} unmatched receipt(s) could
                affect this balance.
              </div>
            )}
            <p>
              Review the message before sending. Nothing is sent automatically.
            </p>
            <textarea
              aria-label="Reminder message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={6}
            />
            <div className="modalactions">
              <button
                className="button secondary"
                disabled={!message}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(message);
                    setCopied(true);
                  } catch {
                    setErr("Copy manually from the message box.");
                  }
                }}
              >
                <Copy size={17} />
                {copied ? "Copied" : "Copy message"}
              </button>
              {phone && (
                <a
                  className="button primary"
                  href={
                    "https://wa.me/91" +
                    phone +
                    "?text=" +
                    encodeURIComponent(message)
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  Open WhatsApp
                </a>
              )}
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            {type === "tenant" && (
              <>
                <label>
                  Tenant name
                  <input name="name" required maxLength={80} autoFocus />
                </label>
                <label>
                  Room / bed
                  <input name="room" required maxLength={30} />
                </label>
                <label>
                  Mobile number (optional)
                  <input
                    name="phone"
                    inputMode="numeric"
                    pattern="[6-9][0-9]{9}"
                    maxLength={10}
                  />
                </label>
                {amount()}
              </>
            )}
            {type === "rent" && (
              <>
                {!tenants.length && <p>Add a tenant first from Overview.</p>}
                <label>
                  Tenant
                  <select
                    value={tenant}
                    onChange={(e) => setTenant(Number(e.target.value))}
                    required
                  >
                    {tenants.map((t) => (
                      <option value={t.id} key={t.id}>
                        {t.name} · {t.room}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Rent month
                  <input
                    name="month"
                    type="month"
                    defaultValue={ist().slice(0, 7)}
                    onChange={(e) => {
                      const due = e.currentTarget.form?.elements.namedItem(
                        "due_date",
                      ) as HTMLInputElement;
                      if (due) due.value = e.target.value + "-05";
                    }}
                    required
                  />
                </label>
                <label>
                  Due date
                  <input
                    name="due_date"
                    type="date"
                    defaultValue={ist().slice(0, 7) + "-05"}
                    required
                  />
                </label>
                <React.Fragment key={tenant}>
                  {amount(
                    tenants.find((t) => t.id === tenant)?.rent_paise! / 100 ||
                      undefined,
                  )}
                </React.Fragment>
              </>
            )}
            {(type === "receipt" || type === "payment") && (
              <>
                {type === "receipt" ? (
                  <>
                    <p>
                      Enter a verified incoming transfer or cash receipt.
                      Allocate it later when the payer and rent period are
                      confirmed.
                    </p>
                    <label>
                      Payer name or descriptor
                      <input name="payer" required maxLength={80} autoFocus />
                    </label>
                  </>
                ) : (
                  <p>
                    {rent!.name} · {monthName(rent!.month)} · Outstanding{" "}
                    {money(rent!.balance_paise)}
                  </p>
                )}
                {amount(
                  type === "payment" ? rent!.balance_paise / 100 : undefined,
                )}
                <label>
                  Method
                  <select name="method">
                    <option>UPI</option>
                    <option>Cash</option>
                  </select>
                </label>
                <label>
                  Unique UPI transaction / cash receipt reference
                  <input name="reference" required maxLength={80} />
                </label>
                <label>
                  Received date
                  <input
                    type="date"
                    name="paid_on"
                    defaultValue={ist()}
                    max={ist()}
                    required
                  />
                </label>
              </>
            )}
            {type === "allocate" && (
              <>
                <p>
                  <b>
                    {receipt!.payer} · {money(receipt!.amount_paise)}
                  </b>
                  <br />
                  {receipt!.reference}
                </p>
                <label>
                  Confirm tenant and rent month
                  <select
                    name="rent_id"
                    onChange={(e) => choose(Number(e.target.value))}
                    required
                    defaultValue=""
                  >
                    <option value="" disabled>
                      Select outstanding rent
                    </option>
                    {rents
                      .filter((r) => r.balance_paise >= receipt!.amount_paise)
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} · {monthName(r.month)} ·{" "}
                          {money(r.balance_paise)} due
                        </option>
                      ))}
                  </select>
                </label>
                {target && (
                  <div className="preview">
                    <b>
                      {target.name} · Room {target.room}
                    </b>
                    <p>{monthName(target.month)} balance after matching</p>
                    <strong>
                      {money(target.balance_paise)} →{" "}
                      {money(target.balance_paise - receipt!.amount_paise)}
                    </strong>
                  </div>
                )}
                <label className="checkbox">
                  <input type="checkbox" required /> I verified the payer and
                  intended rent month.
                </label>
                <p>
                  The exact receipt amount will be allocated once. If the
                  correct month cannot be identified, leave this receipt
                  unmatched.
                </p>
              </>
            )}
            <div className="modalactions">
              <button
                type="button"
                className="button secondary"
                onClick={close}
              >
                Cancel
              </button>
              <button
                className="button primary"
                disabled={busy || (type === "rent" && !tenants.length)}
              >
                {busy
                  ? "Saving…"
                  : type === "allocate"
                    ? "Confirm allocation"
                    : "Save"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
