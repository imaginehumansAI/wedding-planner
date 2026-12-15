"use client";
import { timeAgo } from "@/lib/activity";
import { budgetBreakdown, expenseStatus, fmt } from "@/lib/budget";
import { calcBudget, calcGuests, calcSeating, calcTasks, daysUntil, expenseBalance, isoDate, monthsUntil, parseDate } from "@/lib/calc";
import { phaseLabel } from "@/lib/constants";
import type { Person, Task } from "@/lib/types";
import { Avatar, brideName, groomName, OwnerChip, personName } from "../people";
import { useStore } from "../store";
import { isBridal } from "./Seating";

const COUPLE = 2;

const shortDate = (s: string) => parseDate(s)!.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
const longDate = (s: string) => parseDate(s)!.toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const greeting = (h: number) => (h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");

export default function Home() {
  const { data, go, save, toast, who, setWho } = useStore();
  const st = data.settings;
  const cur = st.currency;
  const now = new Date();
  const today = isoDate(now);
  const bride = brideName(st);
  const groom = groomName(st);

  // Countdown
  const days = daysUntil(st.weddingDate, now);
  const wedding = parseDate(st.weddingDate);
  const counts = days !== null && days > 0 && wedding
    ? [[days, days === 1 ? "day" : "days"], [Math.floor(days / 7), "weeks"], [monthsUntil(wedding, now), "months"]] as const
    : null;

  // Guests (entries, as on the Guests page)
  const g = calcGuests(st, data.guests);
  const pctOf = (n: number, of: number) => (of > 0 ? Math.min(100, (n / of) * 100) : 0);
  const noMeal = data.guests.filter((x) => x.rsvp !== "No" && !x.meal).length;

  // Seating (the couple take two seats at the bridal table, as on the Seating page)
  const s = calcSeating(data.tables, data.guests);
  const hasBridal = s.tables.some(isBridal);
  const seated = s.occupied + (hasBridal ? COUPLE : 0);
  const allCapped = s.tables.length > 0 && s.tables.every((t) => t.cap > 0);
  const noTable = s.unassigned.filter((x) => x.rsvp !== "No").length;

  // Budget
  const b = calcBudget(st, data.expenses);
  const bd = budgetBreakdown(b.budget, data.expenses);
  const overdue = data.expenses
    .filter((e) => expenseStatus(e, today) === "overdue")
    .sort((a, c) => (a.due ?? "").localeCompare(c.due ?? ""));
  const overdueTotal = overdue.reduce((a, e) => a + (expenseBalance(e) ?? 0), 0);

  // Checklist
  const t = calcTasks(data.tasks);
  const next = data.tasks
    .filter((x) => !x.done && x.text.trim())
    .sort((a, c) => (a.due || "9999").localeCompare(c.due || "9999") || (a.createdAt ?? "").localeCompare(c.createdAt ?? ""));
  const late = (x: Task) => !!x.due && x.due < today;
  const tick = async (x: Task) => {
    await save("tasks", { ...x, done: true });
    toast(`Ticked off “${x.text}”`, { label: "Undo", run: () => save("tasks", { ...x, done: false }) });
  };

  const venue = st.venue.trim();
  const when = st.weddingDate || venue ? (
    <>
      {st.weddingDate && longDate(st.weddingDate)}
      {venue && <span className={st.weddingDate ? "hh-venue" : undefined}>{st.weddingDate && " · "}{venue}</span>}
    </>
  ) : null;
  const hello = who ? `${greeting(now.getHours())}, ${personName(st, who)}` : greeting(now.getHours());

  const attention: { key: string; label: string; n: number; go: () => void }[] = [
    { key: "wait", label: "Guests who haven't replied", n: g.waiting, go: () => go("guests") },
    { key: "meal", label: "Guests with no meal chosen", n: noMeal, go: () => go("guests") },
    { key: "table", label: "Guests without a table", n: noTable, go: () => go("seating") },
  ].filter((a) => a.n > 0);

  const whoPicker = !who && (
    <div className="who-pick">
      <span>Who&apos;s this?</span>
      {(["Bride", "Groom"] as Person[]).map((p) => (
        <button key={p} className="chip" onClick={() => setWho(p)}>{personName(st, p)}</button>
      ))}
    </div>
  );

  const stepRow = (x: Task, phone = false) => (
    <li key={x.id} className="step">
      <button className="step-check" onClick={() => tick(x)} aria-label={`Mark done: ${x.text}`} />
      <div className="step-text">
        <b>{x.text}</b>
        <span className={late(x) ? "late" : ""}>
          {late(x)
            ? phone ? <>Overdue{x.owner && <> · {personName(st, x.owner)}</>}</> : `Overdue since ${shortDate(x.due!)}`
            : <>{x.due ? `Due ${shortDate(x.due)}` : phaseLabel(x.phase)}{phone && x.owner && <> · {personName(st, x.owner)}</>}</>}
        </span>
      </div>
      {!phone && <OwnerChip owner={x.owner} />}
    </li>
  );

  return (
    <div className="page home-page">
      <section className="home-hero" aria-label="Welcome">
        <div className="hh-main">
          <p className="hh-hello">{hello}</p>
          <h1 className="hh-names">{bride} <span className="amp">&amp;</span> {groom}</h1>
          {when ? <p className="hh-when">{when}</p> : <button className="btn ghost sm hh-when" onClick={() => go("settings")}>Add your date and venue</button>}
          <p className="hh-tag">Planning our forever, one little thing at a time.</p>
          {whoPicker}
        </div>
        {counts && (
          <div className="hh-side">
            <div className="countdown" aria-label={`${days} days to go`}>
              {counts.map(([n, l]) => (
                <div key={l}><b className="num">{n}</b><span>{l}</span></div>
              ))}
            </div>
            <div className="hh-progress">
              <div className="spread small"><span className="muted">Planning progress</span><span><b>{t.done} of {t.total}</b> <span className="muted">tasks done</span></span></div>
              <div className="thin-bar gold" role="progressbar" aria-label="Planning progress" aria-valuenow={t.pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${t.pct}%` }} /></div>
            </div>
          </div>
        )}
        {days === 0 && <p className="hh-today">Today&apos;s the day 💍</p>}
      </section>

      {/* Phone: overdue payment banner */}
      {overdue.length > 0 && (
        <button className="hm overdue-banner" onClick={() => go("budget")}>
          <i />
          <span>{overdue.length === 1 ? `${overdue[0].description || "A"} payment overdue` : `${overdue.length} payments overdue`}</span>
          <b className="num">{fmt(overdueTotal, cur)}</b>
        </button>
      )}

      {/* Desktop summary cards */}
      <div className="hd home-cards">
        <button className="card home-card" onClick={() => go("guests")}>
          <span className="k">Guests</span>
          <span className="v"><b className="num">{g.yes}</b> coming of {g.entries}</span>
          <div className="seg-bar" aria-hidden>
            {g.yes > 0 && <i className="yes" style={{ width: `${pctOf(g.yes, g.entries)}%` }} />}
            {g.no > 0 && <i className="no" style={{ width: `${pctOf(g.no, g.entries)}%` }} />}
            {g.waiting > 0 && <i className="wait" style={{ width: `${pctOf(g.waiting, g.entries)}%` }} />}
          </div>
          <span className="note warn">{g.waiting ? `${g.waiting} still to reply` : "Everyone has replied"}</span>
        </button>
        <button className="card home-card" onClick={() => go("seating")}>
          <span className="k">Seating</span>
          <span className="v"><b className="num">{seated}</b> {allCapped ? `of ${s.totalSeats} seats filled` : "seated"}</span>
          <div className="thin-bar" aria-hidden><i style={{ width: `${allCapped ? pctOf(seated, s.totalSeats) : 0}%` }} /></div>
          <span className="note warn">{noTable ? `${noTable} guest${noTable > 1 ? "s" : ""} without a table` : "Everyone has a table"}</span>
        </button>
        <button className="card home-card" onClick={() => go("budget")}>
          <span className="k">Budget left</span>
          <span className="v"><b className={`num money${b.remaining < 0 ? " neg" : ""}`}>{fmt(b.remaining, cur)}</b> of {fmt(b.budget, cur)}</span>
          <div className="stack-bar" aria-hidden>
            {bd.paid > 0 && <i className="paid" style={{ width: `${pctOf(bd.paid, Math.max(b.budget, bd.paid + bd.owed))}%` }} />}
            {bd.owed > 0 && <i className="owed" style={{ width: `${pctOf(bd.owed, Math.max(b.budget, bd.paid + bd.owed))}%` }} />}
          </div>
          <span className="note owe">{fmt(bd.owed, cur)} still owed{overdue.length > 0 && ` · ${overdue.length} overdue`}</span>
        </button>
      </div>

      {/* Phone summary tiles */}
      <div className="hm home-tiles">
        <button className="card tile-h" onClick={() => go("guests")}>
          <span className="k">Guests</span>
          <span className="v"><b className="num">{g.yes}</b> coming</span>
          <span className="note warn">{g.waiting ? `${g.waiting} to reply` : "All replied"}</span>
        </button>
        <button className="card tile-h" onClick={() => go("seating")}>
          <span className="k">Seating</span>
          <span className="v"><b className="num">{seated}</b> seated</span>
          <span className="note warn">{noTable ? `${noTable} without a table` : "All seated"}</span>
        </button>
        <button className="card tile-h" onClick={() => go("budget")}>
          <span className="k">Budget left</span>
          <span className="v"><b className={`num money${b.remaining < 0 ? " neg" : ""}`}>{fmt(b.remaining, cur)}</b></span>
          <span className="note muted">{fmt(bd.owed, cur)} owed</span>
        </button>
        <button className="card tile-h" onClick={() => go("checklist")}>
          <span className="k">Checklist</span>
          <span className="v"><b className="num">{t.done}</b> of {t.total}</span>
          <div className="thin-bar gold" aria-hidden><i style={{ width: `${t.pct}%` }} /></div>
        </button>
      </div>

      <div className="hd home-two">
        <section className="card">
          <div className="spread"><h3>Your next steps</h3><button className="link-btn" onClick={() => go("checklist")}>Open checklist</button></div>
          {next.length ? <ul className="steps">{next.slice(0, 5).map((x) => stepRow(x))}</ul> : <p className="empty">Nothing left on the checklist.</p>}
        </section>
        <div className="home-side">
          <section className="card">
            <h3>Needs your attention</h3>
            <div className="attn-list">
              {overdue.map((e) => (
                <button key={e.id} className="alert" onClick={() => go("budget")}>
                  <i /><span>{e.description || "A"} payment is overdue</span><b className="num">{fmt(expenseBalance(e) ?? 0, cur)}</b>
                </button>
              ))}
              {attention.map((a) => (
                <button key={a.key} onClick={a.go}><i /><span>{a.label}</span><b className="num">{a.n}</b></button>
              ))}
              {!overdue.length && !attention.length && <p className="small muted">All caught up. Nothing needs you right now.</p>}
            </div>
          </section>
          <section className="card">
            <h3>Recent changes</h3>
            {data.activity.length ? (
              <ul className="changes">
                {data.activity.slice(0, 5).map((a) => (
                  <li key={a.id}>
                    <Avatar who={a.who} />
                    <div><p><b>{personName(st, a.who) || "Someone"}</b> {a.text}</p><span>{timeAgo(a.createdAt, now)}</span></div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small muted" style={{ marginTop: 12 }}>Changes you both make will show up here.</p>
            )}
          </section>
        </div>
      </div>

      {/* Phone next steps */}
      <section className="hm">
        <h2 className="overline">Next steps</h2>
        {next.length ? <ul className="steps">{next.slice(0, 3).map((x) => stepRow(x, true))}</ul> : <p className="empty">Nothing left on the checklist.</p>}
      </section>
    </div>
  );
}
