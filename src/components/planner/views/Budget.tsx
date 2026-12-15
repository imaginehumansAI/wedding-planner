"use client";
import { useState } from "react";
import { calcBudget, expenseBalance, formatDate, has, money, num } from "@/lib/calc";
import type { Expense } from "@/lib/types";
import type { Field, Values } from "../FormDialog";
import { newId, useStore } from "../store";
import { Bar, PageHead, Stat } from "../ui";

const blank = (): Expense => ({ id: newId(), description: "", category: "", due: null, planned: null, actual: null, paid: null, vendor: "", phone: "", address: "", notes: "" });
const amt = (v: unknown) => (v === "" || v === null || v === undefined ? null : Number(v));

export default function Budget() {
  const { data, save, remove, openForm, saveSettings } = useStore();
  const st = data.settings;
  const m = (n: number) => money(n, st.currency);
  const b = calcBudget(st, data.expenses);
  const [sort, setSort] = useState<"added" | "category" | "owed">("added");

  const fields: Field[] = [
    { k: "description", label: "What is it?", wide: true, required: true, placeholder: "Venue hire" },
    { k: "category", label: "Category", type: "select", options: ["", ...st.categories] },
    { k: "due", label: "Payment due", type: "date" },
    { k: "planned", label: "Planned cost", type: "money" },
    { k: "actual", label: "Actual cost", type: "money" },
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

  const rows = [...data.expenses].sort((a, c) =>
    sort === "category" ? a.category.localeCompare(c.category) : sort === "owed" ? (expenseBalance(c) ?? 0) - (expenseBalance(a) ?? 0) : (a.createdAt ?? "").localeCompare(c.createdAt ?? ""),
  );
  const used = b.byCategory.filter((c) => c.planned || c.actual);
  const maxCat = Math.max(1, ...used.map((c) => Math.max(c.planned, c.actual)));

  return (
    <div className="page">
      <PageHead title="Budget" sub="Every cost, who it's with, and what's still owed.">
        <button className="btn" onClick={() => edit()}>Add expense</button>
      </PageHead>

      <div className="grid">
        <div className="card stat">
          <div className="k">Planned budget</div>
          <div className="v num">{m(b.budget)}</div>
          <button className="btn ghost sm" style={{ marginTop: 6, marginLeft: -16 }} onClick={editBudget}>Change budget</button>
        </div>
        <Stat label="Total spent" value={m(b.spent)} note="Sum of actual costs" />
        <Stat label="Remaining budget" value={<span className={b.remaining < 0 ? "neg" : ""}>{m(b.remaining)}</span>} hi />
        <Stat label="Still to pay" value={m(b.balance)} note={`${m(b.paid)} paid so far`} />
      </div>

      <div className="card">
        <div className="brow" style={{ gridTemplateColumns: "minmax(0,6em) minmax(0,1fr) auto" }}>
          <b>Spent</b>
          <Bar value={b.spent} max={b.budget} over={b.overBudget} label="Budget spent" />
          <b className="num">{b.budget ? `${b.percentSpent}%` : "No budget set"}</b>
        </div>
        {b.overBudget && <p className="small neg" style={{ marginTop: 6 }}>You&apos;re {m(b.spent - b.budget)} over budget.</p>}
      </div>

      <section className="stack">
        <div className="spread">
          <h2>Expenses</h2>
          <select className="input" style={{ width: "auto", minHeight: 40, borderRadius: 999 }} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort expenses">
            <option value="added">Order added</option>
            <option value="category">Category</option>
            <option value="owed">Most owed first</option>
          </select>
        </div>
        <div className="rows">
          {rows.length === 0 && <p className="empty" style={{ padding: 20 }}>No expenses yet. Add your first one.</p>}
          {rows.map((e) => {
            const bal = expenseBalance(e);
            return (
              <div key={e.id} className="rowi click" role="button" tabIndex={0} onClick={() => edit(e)} onKeyDown={(k) => k.key === "Enter" && edit(e)}>
                <div>
                  <div className="title">{e.description || "(no description)"}</div>
                  <div className="meta">{[e.category, e.vendor, e.due ? `Due ${formatDate(e.due)}` : ""].filter(Boolean).join(" · ") || "No category"}</div>
                  <div className="meta">Planned {has(e.planned) ? m(num(e.planned)) : "-"} · Paid {has(e.paid) ? m(num(e.paid)) : "-"}</div>
                </div>
                <div className="end">
                  <div className="title num">{has(e.actual) ? m(num(e.actual)) : "-"}</div>
                  {bal !== null && (bal > 0 ? <span className="pill wait">{m(bal)} owed</span> : <span className="pill yes">Paid</span>)}
                </div>
              </div>
            );
          })}
          {rows.length > 0 && (
            <div className="rows-foot num"><span>Total</span><span>Planned {m(b.planned)} · Actual {m(b.actual)} · Owed {m(b.balance)}</span></div>
          )}
        </div>
      </section>

      <section className="two">
        <div className="card">
          <h3>By category</h3>
          {used.length === 0 ? (
            <p className="empty">Add expenses to see each category.</p>
          ) : (
            <ul className="list">
              {used.map((c) => (
                <li key={c.category} style={{ display: "grid", gap: 6, justifyContent: "stretch" }}>
                  <div className="spread"><b>{c.category}</b><span className={`small num ${c.difference < 0 ? "neg" : "muted"}`}>{c.difference < 0 ? `${m(-c.difference)} over plan` : `${m(c.difference)} under plan`}</span></div>
                  <div className="small muted num">Planned {m(c.planned)} · Actual {m(c.actual)}</div>
                  <Bar value={c.actual} max={maxCat} over={c.actual > c.planned && c.planned > 0} label={`${c.category} actual`} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          <h3>Planned vs actual</h3>
          <div className="inset small num" style={{ display: "grid", gap: 6 }}>
            <div className="spread"><span>Total planned</span><b>{m(b.planned)}</b></div>
            <div className="spread"><span>Total actual</span><b>{m(b.actual)}</b></div>
            <div className="spread"><span>Difference</span><b className={b.planned - b.actual < 0 ? "neg" : ""}>{m(b.planned - b.actual)}</b></div>
          </div>
        </div>
      </section>
    </div>
  );
}
