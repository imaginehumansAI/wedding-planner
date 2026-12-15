"use client";
import { useState } from "react";
import { calcSeating, fitsAtTable, seatsFor, type TableRow } from "@/lib/calc";
import type { Guest, SeatingTable, Settings } from "@/lib/types";
import type { Values } from "../FormDialog";
import { IconClose, IconEdit, IconPlus, IconSpark } from "../icons";
import { newId, useStore } from "../store";

export const askClaude = (question: string) => window.dispatchEvent(new CustomEvent("ask-claude", { detail: question }));

const DEFAULT_SEATS = 10;
const sideKey = (s: Guest["side"]) => (s === "Bride" ? "bride" : s === "Groom" ? "groom" : s === "Both" ? "both" : "none");
const sideName = (st: Settings, s: Guest["side"]) => (s === "Bride" ? st.bride || "Bride" : s === "Groom" ? st.groom || "Groom" : s === "Both" ? "Both" : "Side not set");
const replyText = (g: Guest) => (g.rsvp === "Yes" ? "Coming" : g.rsvp === "No" ? "Not coming" : "Not replied");
const initials = (name: string) => {
  const parts = name.replace(/[^\p{L}\s'-]/gu, " ").split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
};
/** "Table 7" shows as "7" in the circle; other names show as written. */
const shortName = (name: string) => name.match(/^table\s*(\d+)$/i)?.[1] ?? name;

interface SeatDot { guest?: Guest; over?: boolean }
function seatsOf(t: TableRow): SeatDot[] {
  const filled: SeatDot[] = t.guests.flatMap((g) => Array.from({ length: seatsFor(g) }, () => ({ guest: g })));
  const total = Math.max(t.cap || DEFAULT_SEATS, filled.length);
  return Array.from({ length: total }, (_, i) => (filled[i] ? { ...filled[i], over: t.cap > 0 && i >= t.cap } : {}));
}

function Avatar({ g }: { g: Guest }) {
  return <span className={`avatar s-${sideKey(g.side)}${g.rsvp === "" ? " waiting" : ""}`} aria-hidden>{initials(g.name)}</span>;
}

function RoundTable({ t, selected, picking, onClick }: { t: TableRow; selected: boolean; picking: boolean; onClick: () => void }) {
  const seats = seatsOf(t);
  const n = seats.length;
  const r = n > 14 ? 66 : 60;
  const size = n > 14 ? 11 : 10; // seat radius
  const label = t.cap ? `${t.assigned}/${t.cap}` : `${t.assigned} seated`;
  return (
    <button
      className={`rtable${selected ? " sel" : ""}${picking ? " picking" : ""}${t.over > 0 ? " over" : ""}`}
      onClick={onClick}
      aria-label={`${t.name}, ${t.assigned} ${t.cap ? `of ${t.cap} ` : ""}seats taken${picking ? ". Seat the picked guest here" : ""}`}
    >
      <svg viewBox="-80 -80 160 160" aria-hidden>
        {seats.map((s, i) => {
          const a = (i / n) * Math.PI * 2 - Math.PI / 2;
          const cls = s.guest ? `seat-dot s-${sideKey(s.guest.side)}${s.guest.rsvp === "" ? " waiting" : ""}${s.guest.rsvp === "No" ? " declined" : ""}${s.over ? " overflow" : ""}` : `seat-dot empty${t.cap ? "" : " unset"}`;
          return (
            <circle key={i} className={cls} cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={size}>
              {s.guest && <title>{s.guest.name}</title>}
            </circle>
          );
        })}
        <circle className="top" r={43} />
      </svg>
      <span className="lbl">
        <b>{shortName(t.name)}</b>
        <small>{label}</small>
      </span>
    </button>
  );
}

export default function Seating() {
  const { data, save, remove, openForm, confirm, toast } = useStore();
  const st = data.settings;
  const s = calcSeating(data.tables, data.guests);
  const toSeat = s.unassigned.filter((g) => g.rsvp !== "No");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pickId, setPickId] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [queueOff, setQueueOff] = useState(false);

  const selected = s.tables.find((t) => t.id === selectedId) ?? s.tables.find((t) => t.guests.length) ?? s.tables[0];
  const picked = data.guests.find((g) => g.id === pickId) ?? null;
  // Phone: the banner offers the next guest to seat unless one was picked.
  const queue = [...toSeat.filter((g) => !skipped.includes(g.id)), ...toSeat.filter((g) => skipped.includes(g.id))];
  const phonePick = picked ?? (queueOff ? null : queue[0] ?? null);

  const capped = s.tables.filter((t) => t.cap > 0);
  const allCapped = s.tables.length > 0 && capped.length === s.tables.length;
  const free = capped.reduce((a, t) => a + Math.max(0, t.cap - t.assigned), 0);
  const inUse = s.tables.filter((t) => t.assigned > 0).length;
  const filledPct = allCapped && s.totalSeats ? Math.min(100, (s.occupied / s.totalSeats) * 100) : 0;
  const noCount = s.tables.length - capped.length;

  const seat = (g: Guest, t: TableRow) => {
    const table = data.tables.find((x) => x.id === t.id);
    if (table && !fitsAtTable(table, data.guests, g)) toast(`${t.name} is now over capacity.`);
    else toast(`${g.name} is at ${t.name}`);
    save("guests", { ...g, tableId: t.id });
    setPickId(null);
    setSelectedId(t.id);
  };
  const clickTable = (t: TableRow, guest: Guest | null) => (guest ? seat(guest, t) : setSelectedId(t.id));
  const unseat = (g: Guest) => {
    save("guests", { ...g, tableId: null });
    toast(`${g.name} moved to "To seat"`, { label: "Undo", run: () => save("guests", g) });
  };

  const editTable = (t?: SeatingTable) => {
    const row: SeatingTable = t ?? { id: newId(), name: `Table ${data.tables.length + 1}`, capacity: DEFAULT_SEATS, sortOrder: Math.max(0, ...data.tables.map((x) => x.sortOrder)) + 1, notes: "" };
    openForm({
      title: t ? `Edit ${t.name}` : "Add table",
      fields: [
        { k: "name", label: "Table name", required: true },
        { k: "capacity", label: "Seats", type: "number" },
        { k: "notes", label: "Notes (for example: near the dance floor)", type: "area" },
      ],
      initial: { ...row, capacity: row.capacity ?? "" } as unknown as Values,
      onSubmit: (v) => save("tables", { ...row, name: String(v.name), notes: String(v.notes ?? ""), capacity: v.capacity === "" || v.capacity == null ? null : Math.max(0, Math.floor(Number(v.capacity))) }),
      onDelete: t
        ? () => {
            const n = data.guests.filter((g) => g.tableId === t.id).length;
            confirm({
              title: `Delete ${t.name}?`,
              body: n ? `${n} guest${n > 1 ? "s" : ""} on this table will move to "To seat".` : "No one is seated here yet.",
              confirmLabel: "Delete table",
              danger: true,
              onConfirm: () => remove("tables", t.id, t.name),
            });
          }
        : undefined,
      deleteLabel: "Delete table",
    });
  };
  const plan = () => askClaude("Suggest a seating plan for the guests who have said yes. Keep families together and respect each table's capacity.");

  const tablePanel = (t: TableRow, closable = false) => (
    <section className="card s-panel" aria-label={`${t.name} guests`}>
      <div className="spread">
        <h3>{t.name}</h3>
        <div className="row">
          <button className="icon-btn boxed" aria-label={`Edit ${t.name}`} onClick={() => editTable(data.tables.find((x) => x.id === t.id))}><IconEdit /></button>
          {closable && <button className="icon-btn" aria-label="Close" onClick={() => setSelectedId(null)}><IconClose /></button>}
        </div>
      </div>
      <p className="small muted">{t.cap ? `${t.assigned} of ${t.cap} seats taken` : `${t.assigned} seated · no seat count yet`}{t.over > 0 && <b className="neg"> · over by {t.over}</b>}</p>
      {t.cap > 0 && <div className="thin-bar"><i className={t.over ? "over" : ""} style={{ width: `${Math.min(100, (t.assigned / t.cap) * 100)}%` }} /></div>}
      {t.notes && <p className="small muted">{t.notes}</p>}
      <div className="s-guests">
        {t.guests.length === 0 && <p className="small muted">No one seated yet. Pick a guest, then click this table.</p>}
        {t.guests.map((g) => (
          <div key={g.id} className={`s-guest${pickId === g.id ? " moving" : ""}`}>
            <Avatar g={g} />
            <div className="txt">
              <b>{g.name || "(no name)"}</b>
              <small className={g.rsvp === "Yes" ? "" : g.rsvp === "No" ? "neg" : "warn"}>
                {sideName(st, g.side)} · {replyText(g)}{seatsFor(g) > 1 && ` · ${seatsFor(g)} seats`}
                {g.rsvp !== "No" && <> · <span className={g.meal ? "" : "warn"}>{g.meal || "No meal yet"}</span></>}
              </small>
            </div>
            <button className="btn secondary xs" onClick={() => setPickId(pickId === g.id ? null : g.id)}>{pickId === g.id ? "Cancel" : "Move"}</button>
            <button className="icon-btn sm" aria-label={`Remove ${g.name} from ${t.name}`} onClick={() => unseat(g)}><IconClose /></button>
          </div>
        ))}
      </div>
    </section>
  );

  const moveNote = picked && (
    <div className="pick-note" role="status">
      <span>Moving <b>{picked.name}</b>. Click a table.</span>
      <button className="btn ghost xs" onClick={() => setPickId(null)}>Cancel</button>
    </div>
  );

  return (
    <div className="page seating-page">
      {/* Desktop */}
      <div className="sd">
        <div className="page-head">
          <div>
            <h1>Seating</h1>
            <p className="muted">Pick a guest, then click a table to seat them. Children take their own seat.</p>
          </div>
          <div className="row">
            <button className="btn secondary" onClick={plan}><IconSpark /> Ask Claude for a plan</button>
            <button className="btn" onClick={() => editTable()}>+ Add table</button>
          </div>
        </div>

        <div className="s-stats">
          <div className="card stat2">
            <span className="k">Seats filled</span>
            <span className="v"><b>{s.occupied}</b>{allCapped && <> of {s.totalSeats}</>}</span>
            {allCapped && <div className="thin-bar"><i style={{ width: `${filledPct}%` }} /></div>}
          </div>
          <div className="card stat2">
            <span className="k">Seats free</span>
            <span className="v"><b>{free}</b></span>
            {noCount > 0 && <span className="small muted">{noCount} table{noCount > 1 ? "s have" : " has"} no seat count</span>}
          </div>
          <div className="card stat2">
            <span className="k">Tables in use</span>
            <span className="v"><b>{inUse}</b> of {s.tables.length}</span>
          </div>
          <div className="card stat2 amber">
            <span className="k">Waiting for a seat</span>
            <span className="v"><b>{toSeat.length}</b></span>
          </div>
        </div>

        <div className="s-main">
          <div className="s-side">
            {moveNote}
            {selected ? tablePanel(selected) : <div className="card empty">No tables yet. Add one to start.</div>}
            <section className="card s-panel">
              <h3>To seat <span className="warn">{toSeat.length}</span></h3>
              {toSeat.length === 0 && <p className="small muted">Everyone who is coming or hasn&apos;t replied has a seat.</p>}
              <div className="to-seat">
                {toSeat.map((g) => (
                  <button key={g.id} className="to-seat-row" aria-pressed={pickId === g.id} onClick={() => setPickId(pickId === g.id ? null : g.id)}>
                    <Avatar g={g} />
                    <span className="txt">
                      <b>{g.name || "(no name)"}{seatsFor(g) > 1 && <span className="muted"> · {seatsFor(g)} seats</span>}</b>
                      <small>{sideName(st, g.side)} · {replyText(g)}</small>
                    </span>
                  </button>
                ))}
              </div>
            </section>
            {s.declinedButSeated.length > 0 && (
              <section className="card s-panel note">
                <h3>Can&apos;t come but still seated</h3>
                {s.declinedButSeated.map((g) => (
                  <div key={g.id} className="spread small">
                    <span>{g.name}</span>
                    <button className="btn ghost xs" onClick={() => save("guests", { ...g, tableId: null })}>Remove from table</button>
                  </div>
                ))}
              </section>
            )}
          </div>

          <section className="card floor">
            <div className="spread floor-head">
              <h3>Floor plan</h3>
              <div className="floor-legend">
                <span><i className="seat-key s-bride" />{st.bride || "Bride"}</span>
                <span><i className="seat-key s-groom" />{st.groom || "Groom"}</span>
                <span><i className="seat-key s-both" />Both</span>
                <span><i className="seat-key waiting" />Not replied</span>
                <span><i className="seat-key open" />Empty seat</span>
              </div>
            </div>
            <div className="floor-body">
              <div className="bridal">
                <div className="bridal-seats" aria-hidden>
                  {Array.from({ length: 10 }, (_, i) => <i key={i} className={i === 4 ? "s-bride" : i === 5 ? "s-groom" : ""} />)}
                </div>
                <div className="bridal-table"><span className="mt">M&amp;T</span> Bridal table · 2/10</div>
              </div>
              <div className="dance">Dance floor</div>
              <div className="rtables">
                {s.tables.map((t) => (
                  <RoundTable key={t.id} t={t} selected={!picked && selected?.id === t.id} picking={!!picked} onClick={() => clickTable(t, picked)} />
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Phone */}
      <div className="sm-view">
        <div className="spread">
          <h1>Seating</h1>
          <button className="round-add" aria-label="Add table" onClick={() => editTable()}><IconPlus /></button>
        </div>
        <div className="sm-fill">
          <span><b>{s.occupied}</b>{allCapped ? <> of {s.totalSeats}</> : ""} seats filled</span>
          {allCapped && <div className="thin-bar"><i style={{ width: `${filledPct}%` }} /></div>}
        </div>
        {phonePick && (
          <div className="sm-banner" role="status">
            <Avatar g={phonePick} />
            <span className="txt">
              <b>{phonePick.name}</b>
              <small>{picked && phonePick.tableId ? "Moving · tap a table" : `${toSeat.length} to seat · tap a table`}</small>
            </span>
            {picked ? (
              <button className="btn secondary xs" onClick={() => setPickId(null)}>Cancel</button>
            ) : (
              <>
                <button className="btn secondary xs" onClick={() => setSkipped((k) => [...k.filter((id) => id !== phonePick.id), phonePick.id])}>Skip</button>
                <button className="icon-btn sm" aria-label="Stop seating for now" onClick={() => setQueueOff(true)}><IconClose /></button>
              </>
            )}
          </div>
        )}
        {!phonePick && queueOff && toSeat.length > 0 && (
          <button className="btn secondary sm" onClick={() => setQueueOff(false)}>Seat {toSeat.length} waiting guest{toSeat.length > 1 ? "s" : ""}</button>
        )}
        {!phonePick && selectedId && selected && tablePanel(selected, true)}
        <div className="rtables two">
          {s.tables.map((t) => (
            <RoundTable key={t.id} t={t} selected={!phonePick && selectedId === t.id} picking={!!phonePick} onClick={() => clickTable(t, phonePick)} />
          ))}
        </div>
      </div>
    </div>
  );
}
