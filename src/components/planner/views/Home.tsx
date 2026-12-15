"use client";
import { calcBudget, calcGuests, calcSeating, calcTasks, formatDate, money, parseDate } from "@/lib/calc";
import { phaseLabel } from "@/lib/constants";
import { Ornament } from "../Ornament";
import { useStore } from "../store";
import { Bar, Stat } from "../ui";

export default function Home() {
  const { data, go } = useStore();
  const st = data.settings;
  const b = calcBudget(st, data.expenses);
  const g = calcGuests(st, data.guests);
  const s = calcSeating(data.tables, data.guests);
  const t = calcTasks(data.tasks);
  const bride = st.bride || "Malithi";
  const groom = st.groom || "Timal";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const next = data.tasks
    .filter((x) => !x.done && x.text.trim())
    .sort((a, c) => (a.due || "9999").localeCompare(c.due || "9999"))
    .slice(0, 5);
  const when = [st.weddingDate ? formatDate(st.weddingDate) : "", st.venue].filter(Boolean).join("  ·  ");

  return (
    <div className="page">
      <section className="hero" aria-label="Welcome">
        <Ornament />
        <h1 className="names">
          {bride} <span className="amp">&amp;</span> {groom}
        </h1>
        {when && <p className="when">{when}</p>}
        <p className="tag">Planning our forever, one little thing at a time.</p>
      </section>

      <div className="grid">
        <Stat label="Budget left" value={money(b.remaining, st.currency)} note={b.budget ? `${money(b.spent, st.currency)} spent of ${money(b.budget, st.currency)}` : "Set your budget in Budget"} hi />
        <Stat label="Coming" value={g.attendingPeople} note={`${g.waiting} still to reply`} />
        <Stat label="Seats free" value={s.available} note={`${s.occupied} of ${s.totalSeats} seats filled`} />
        <div className="card stat">
          <div className="k">Checklist</div>
          <div className="v num">{t.done}/{t.total}</div>
          <div style={{ marginTop: 10 }}><Bar value={t.done} max={t.total} gold label="Checklist progress" /></div>
        </div>
      </div>

      <div className="two">
        <div className="card">
          <div className="spread"><h3>Coming up</h3><button className="btn ghost sm" onClick={() => go("checklist")}>Open checklist</button></div>
          {next.length ? (
            <ul className="list">
              {next.map((x) => {
                const late = x.due && parseDate(x.due)! < today;
                return (
                  <li key={x.id}>
                    <span>{x.text}</span>
                    <span className={`small ${late ? "neg" : "muted"}`}>{x.due ? (late ? `Was due ${formatDate(x.due)}` : formatDate(x.due)) : phaseLabel(x.phase)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="empty">Nothing on the list yet.</p>
          )}
        </div>
        <div className="card">
          <h3>Little reminders</h3>
          <ul className="list">
            <li><span>Guests without a table</span><button className="btn ghost sm" onClick={() => go("seating")}>{s.unassigned.length}</button></li>
            <li><span>Still owed to vendors</span><button className="btn ghost sm" onClick={() => go("budget")}>{money(b.balance, st.currency)}</button></li>
            <li><span>Invitations sent</span><button className="btn ghost sm" onClick={() => go("guests")}>{g.invitesSent} of {g.entries}</button></li>
          </ul>
        </div>
      </div>
    </div>
  );
}
