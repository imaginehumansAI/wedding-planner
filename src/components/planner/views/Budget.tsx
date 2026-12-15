"use client";
import { useState } from "react";
import { calcBudget, cents, expenseBalance, formatDate, has, isoDate, num, parseDate } from "@/lib/calc";
import { budgetBreakdown, expenseStatus, fmt, type Status } from "@/lib/budget";

type Filter = "" | Status | "over";
import type { Expense } from "@/lib/types";
import type { Field, Values } from "../FormDialog";
import { IconPlus, IconSearch } from "../icons";
import { newId, useStore } from "../store";

const blank = (): Expense => ({ id: newId(), description: "", category: "", due: null, planned: null, actual: null, paid: null, vendor: "", phone: "", address: "", notes: "" });
const amt = (v: unknown) => (v === "" || v === null || v === undefined ? null : Number(v));

const statusPill: Record<Status, [string, string]> = {
  owing: ["rose", "Owing"],
  overdue: ["over", "Overdue"],
  paid: ["yes", "Paid"],
  notbooked: ["grey", "Not booked"],
};

function DateChip({ iso, late }: { iso: string | null; late?: boolean }) {
  const d = parseDate(iso);
  return (
    <span className={`date-chip${late ? " late" : ""}`} aria-hidden>
      {d ? <><b>{d.getDate()}</b><small>{d.toLocaleDateString("en-AU", { month: "short" }).toUpperCase()}</small></> : <small>NO DATE</small>}
    </span>
  );
}

export default function Budget() {
  const { data, save, remove, openForm, saveSettings, toast } = useStore();
  const st = data.settings;
  const m = (n: number) => fmt(n, st.currency);
  const b = calcBudget(st, data.expenses);
  const k = budgetBreakdown(b.budget, data.expenses);
  const today = isoDate(new Date());
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("");

  const fields: Field[] = [
    { k: "description", label: "What is it?", wide: true, required: true, placeholder: "Venue and catering" },
    { k: "category", label: "Category", type: "select", options: ["", ...st.categories] },
    { k: "due", label: "Next payment due", type: "date" },
    { k: "planned", label: "Planned cost", type: "money" },
    { k: "actual", label: "Actual cost (leave empty until booked)", type: "money" },
    { k: "paid", label: "Amount paid", type: "money" },
    { k: "vendor", label: "Vendor" },
    { k: "phone", label: "Vendor phone", type: "tel" },
    { k: "address", label: "Vendor address", wide: true },
    { k: "notes", label: "Notes", type: "area" },
  ];
  const edit = (e?: Expense) => {
    const row = e ?? blank();
    openForm({
      title: e ? "Edit expense" : "Add expense",
      fields,
      initial: row as unknown as Values,
      onSubmit: (v) => save("expenses", { ...row, ...(v as Partial<Expense>), planned: amt(v.planned), actual: amt(v.actual), paid: amt(v.paid), due: (v.due as string) || null }),
      onDelete: e ? () => remove("expenses", e.id, "Expense") : undefined,
    });
  };
  const editBudget = () =>
    openForm({
      title: "Our total budget",
      fields: [{ k: "budget", label: `Planned budget (${st.currency})`, type: "money", wide: true }],
      initial: { budget: st.budget || "" },
      onSubmit: (v) => saveSettings({ budget: num(v.budget) }),
    });
  const markPaid = (e: Expense) => {
    save("expenses", { ...e, paid: e.actual });
    toast(`${e.description} marked as paid`, { label: "Undo", run: () => save("expenses", e) });
  };

  const byAdded = [...data.expenses].sort((a, c) => (a.createdAt || "￿").localeCompare(c.createdAt || "￿"));
  const status = new Map(data.expenses.map((e) => [e.id, expenseStatus(e, today)]));
  const isOver = (e: Expense) => has(e.actual) && has(e.planned) && num(e.actual) > num(e.planned);
  const count = (f: Filter) => data.expenses.filter((e) => (f === "over" ? isOver(e) : f === "owing" ? (expenseBalance(e) ?? 0) > 0 : !f || status.get(e.id) === f)).length;
  const ql = q.trim().toLowerCase();
  const rows = byAdded
    .filter((e) => !ql || [e.description, e.category, e.vendor, e.notes].join(" ").toLowerCase().includes(ql))
    .filter((e) => (filter === "over" ? isOver(e) : filter === "owing" ? (expenseBalance(e) ?? 0) > 0 : !filter || status.get(e.id) === filter));
  const upcoming = data.expenses
    .filter((e) => (expenseBalance(e) ?? 0) > 0)
    .sort((a, c) => (a.due || "9999").localeCompare(c.due || "9999") || a.description.localeCompare(c.description));
  const overdue = upcoming.filter((e) => status.get(e.id) === "overdue");
  const nextUp = upcoming.filter((e) => status.get(e.id) !== "overdue");
  const cats = b.byCategory.filter((c) => c.planned || c.actual);
  const totalBar = Math.max(b.budget, k.paid + k.owed + k.notBooked, 1);
  const w = (n: number) => `${(n / totalBar) * 100}%`;

  const chips: [Filter, string][] = [["", "All"], ["owing", "Owing"], ["overdue", "Overdue"], ["paid", "Paid"], ["notbooked", "Not booked"], ["over", "Over plan"]];

  const summary = (
    <section className="card b-summary">
      <div className="spread top">
        <div>
          <span className="k">Remaining budget</span>
          <div className={`big${b.remaining < 0 ? " neg" : ""}`}>{m(b.remaining)}</div>
          <span className="small muted">{b.budget ? <>of {m(b.budget)} planned budget</> : <button className="link" onClick={editBudget}>Set your planned budget</button>}</span>
        </div>
        {k.overCount > 0 && (
          <button className="over-badge" onClick={() => setFilter("over")}>{k.overCount} item{k.overCount > 1 ? "s" : ""} over plan by {m(k.overBy)}</button>
        )}
      </div>
      <div className="stack-bar" role="img" aria-label={`${m(k.paid)} paid, ${m(k.owed)} still to pay, ${m(k.notBooked)} not booked yet, ${m(k.free)} free`}>
        {k.paid > 0 && <i className="paid" style={{ width: w(k.paid) }} />}
        {k.owed > 0 && <i className="owed" style={{ width: w(k.owed) }} />}
        {k.notBooked > 0 && <i className="nb" style={{ width: w(k.notBooked) }} />}
      </div>
      <div className="b-legend">
        <div><span><i className="paid" />Paid</span><b>{m(k.paid)}</b></div>
        <div><span><i className="owed" />Still to pay</span><b>{m(k.owed)}</b></div>
        <div><span><i className="nb" />Not booked yet</span><b>{m(k.notBooked)}</b></div>
        <div><span><i className="free" />Free</span><b>{m(k.free)}</b></div>
      </div>
    </section>
  );

  const payRow = (e: Expense) => {
    const late = status.get(e.id) === "overdue";
    return (
      <button key={e.id} className="pay-row" onClick={() => edit(e)}>
        <DateChip iso={e.due} late={late} />
        <span className="txt">
          <b>{e.description}</b>
          <small className={late ? "late" : ""}>{late ? `Overdue since ${formatDate(e.due)}` : e.due ? `Due ${formatDate(e.due)}` : "No due date yet"}</small>
        </span>
        <b className="num">{m(expenseBalance(e) ?? 0)}</b>
      </button>
    );
  };

  const categories = (
    <section className="card b-cats">
      <div className="spread">
        <h3>By category</h3>
        <div className="b-cat-key"><span><i className="pl" />Planned</span><span><i className="ac" />Actual</span><span><i className="ov" />Over plan</span></div>
      </div>
      {cats.length === 0 ? (
        <p className="empty">Add expenses to see each category.</p>
      ) : (
        <div className="cat-grid">
          {cats.map((c) => {
            const over = c.planned > 0 && c.actual > c.planned;
            const pctW = c.planned > 0 ? Math.min(100, (c.actual / c.planned) * 100) : c.actual > 0 ? 100 : 0;
            return (
              <div key={c.category} className="cat-row">
                <div className="spread"><b>{c.category}</b><span className="small num"><b className={over ? "warn" : ""}>{m(c.actual)}</b> <span className="muted">of {m(c.planned)}</span></span></div>
                <div className="cat-bar" role="img" aria-label={`${c.category}: ${m(c.actual)} of ${m(c.planned)} planned`}><i className={over ? "ov" : "ac"} style={{ width: `${pctW}%` }} /></div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="page budget-page">
      {/* Desktop */}
      <div className="bd">
        <div className="page-head">
          <div>
            <h1>Budget</h1>
            <p className="muted">Every cost, who it&apos;s with, and what&apos;s still owed.</p>
          </div>
          <div className="row">
            <button className="btn secondary" onClick={editBudget}>Change budget</button>
            <button className="btn" onClick={() => edit()}>+ Add expense</button>
          </div>
        </div>

        <div className="b-top">
          {summary}
          <section className="card b-upcoming">
            <div className="spread"><h3>Upcoming payments</h3><span className="small muted">{m(k.owed)} owed</span></div>
            {upcoming.length === 0 && <p className="small muted" style={{ marginTop: 12 }}>Nothing owed right now.</p>}
            <div className="pay-list">{upcoming.slice(0, 5).map(payRow)}</div>
            {upcoming.length > 5 && <button className="btn ghost sm" onClick={() => setFilter("owing")}>See all {upcoming.length}</button>}
          </section>
        </div>

        <div className="g-filters">
          <label className="searchbox">
            <IconSearch />
            <input type="search" placeholder="Search expenses or category" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search expenses" />
          </label>
          <div className="seg" role="group" aria-label="Filter expenses">
            {chips.map(([f, label]) => (
              <button key={label} className="seg-btn" aria-pressed={filter === f} onClick={() => setFilter(f)}>{label} <span className="n">{count(f)}</span></button>
            ))}
          </div>
        </div>

        <div className="btable" role="table" aria-label="Expenses">
          <div className="bt-row bt-head" role="row">
            <span role="columnheader">Expense</span>
            <span role="columnheader" className="r">Planned</span>
            <span role="columnheader" className="r">Actual</span>
            <span role="columnheader">Paid</span>
            <span role="columnheader" className="r">Still owed</span>
            <span role="columnheader">Next due</span>
            <span role="columnheader">Status</span>
          </div>
          {rows.length === 0 && <p className="empty" style={{ padding: 24 }}>{data.expenses.length ? "No expenses match." : "No expenses yet. Add your first one."}</p>}
          {rows.map((e) => {
            const s = status.get(e.id)!;
            const owed = expenseBalance(e) ?? 0;
            const diff = has(e.actual) && has(e.planned) ? cents(num(e.actual) - num(e.planned)) : null;
            const paidPct = has(e.actual) && num(e.actual) > 0 ? Math.min(100, (num(e.paid) / num(e.actual)) * 100) : 0;
            return (
              <button key={e.id} className="bt-row" role="row" onClick={() => edit(e)}>
                <span role="cell" className="what"><b>{e.description || "(no description)"}</b><small>{e.category || "No category"}</small></span>
                <span role="cell" className="r muted num">{has(e.planned) ? m(num(e.planned)) : "–"}</span>
                <span role="cell" className="r num">
                  {has(e.actual) ? (
                    <>
                      <b>{m(num(e.actual))}</b>
                      {diff !== null && diff !== 0 && <small className={diff > 0 ? "warn" : "pos"}>{diff > 0 ? `+${m(diff)} over` : `${m(-diff)} under`}</small>}
                    </>
                  ) : (
                    <span className="muted strong">Quote needed</span>
                  )}
                </span>
                <span role="cell" className="paidcell num"><span className="pbar"><i style={{ width: `${paidPct}%` }} /></span><span className="muted">{m(num(e.paid))}</span></span>
                <span role="cell" className="r num">{owed > 0 ? <b>{m(owed)}</b> : <span className="faint strong">Nothing</span>}</span>
                <span role="cell" className={s === "overdue" ? "late" : owed > 0 ? "" : "faint"}>{owed > 0 ? (e.due ? formatDate(e.due) : "Not set") : "None"}</span>
                <span role="cell"><span className={`pill ${statusPill[s][0]}`}>{statusPill[s][1]}</span></span>
              </button>
            );
          })}
          {rows.length > 0 && (
            <div className="bt-row bt-foot" role="row">
              <span role="cell"><b>Total · {rows.length} item{rows.length > 1 ? "s" : ""}</b></span>
              <span role="cell" className="r muted num"><b>{m(rows.reduce((a, e) => a + num(e.planned), 0))}</b></span>
              <span role="cell" className="r num"><b>{m(rows.reduce((a, e) => a + num(e.actual), 0))}</b></span>
              <span role="cell" className="r num pos"><b>{m(rows.reduce((a, e) => a + num(e.paid), 0))}</b></span>
              <span role="cell" className="r num owedc"><b>{m(rows.reduce((a, e) => a + Math.max(0, expenseBalance(e) ?? 0), 0))}</b></span>
              <span role="cell" />
              <span role="cell" />
            </div>
          )}
        </div>

        {categories}
      </div>

      {/* Phone */}
      <div className="bm">
        <div className="spread">
          <h1>Budget</h1>
          <button className="round-add" aria-label="Add expense" onClick={() => edit()}><IconPlus /></button>
        </div>
        {summary}
        {overdue.map((e) => (
          <div key={e.id} className="overdue-card">
            <button className="txt" onClick={() => edit(e)}>
              <b>{e.description} · {m(expenseBalance(e) ?? 0)}</b>
              <small>Overdue since {formatDate(e.due)}</small>
            </button>
            <button className="btn secondary xs" onClick={() => markPaid(e)}>Mark paid</button>
          </div>
        ))}
        {nextUp.length > 0 && (
          <section>
            <h2 className="overline">Next payments</h2>
            <div className="pay-list">{nextUp.map(payRow)}</div>
          </section>
        )}
        <section>
          <h2 className="overline">By category</h2>
          {cats.length === 0 && <p className="empty">Add expenses to see each category.</p>}
          {cats.map((c) => {
            const over = c.planned > 0 && c.actual > c.planned;
            const pctW = c.planned > 0 ? Math.min(100, (c.actual / c.planned) * 100) : c.actual > 0 ? 100 : 0;
            return (
              <div key={c.category} className="cat-row">
                <div className="spread"><b>{c.category}</b><span className="small num"><b className={over ? "warn" : ""}>{m(c.actual)}</b> <span className="muted">of {m(c.planned)}</span></span></div>
                <div className="cat-bar"><i className={over ? "ov" : "ac"} style={{ width: `${pctW}%` }} /></div>
              </div>
            );
          })}
        </section>
        <section>
          <div className="spread"><h2 className="overline">All expenses · {data.expenses.length}</h2><button className="btn ghost xs" onClick={editBudget}>Change budget</button></div>
          {byAdded.length === 0 && <p className="empty">No expenses yet. Tap + to add one.</p>}
          {byAdded.map((e) => {
            const s = status.get(e.id)!;
            const owed = expenseBalance(e) ?? 0;
            return (
              <button key={e.id} className="exp-row" onClick={() => edit(e)}>
                <span className="txt"><b>{e.description || "(no description)"}</b><small>{e.category || "No category"} · {has(e.actual) ? `${m(num(e.actual))} actual` : "Quote needed"}</small></span>
                <span className="end">
                  {owed > 0 ? <b className="num">{m(owed)}</b> : null}
                  <span className={`pill ${statusPill[s][0]}`}>{statusPill[s][1]}</span>
                </span>
              </button>
            );
          })}
        </section>
      </div>
    </div>
  );
}
