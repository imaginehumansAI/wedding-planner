"use client";
import { calcSeating, fitsAtTable, seatsFor } from "@/lib/calc";
import type { Guest, SeatingTable } from "@/lib/types";
import type { Values } from "../FormDialog";
import { IconEdit, IconSpark } from "../icons";
import { newId, useStore } from "../store";
import { Bar, PageHead, RsvpPill, Stat } from "../ui";

export const askClaude = (question: string) => window.dispatchEvent(new CustomEvent("ask-claude", { detail: question }));

export default function Seating() {
  const { data, save, remove, openForm, confirm, toast } = useStore();
  const s = calcSeating(data.tables, data.guests);

  const seat = (g: Guest, tableId: string) => {
    const t = data.tables.find((x) => x.id === tableId);
    if (t && !fitsAtTable(t, data.guests, g)) toast(`${t.name} is now over capacity.`);
    save("guests", { ...g, tableId: tableId || null });
  };

  const editTable = (t?: SeatingTable) => {
    const row: SeatingTable = t ?? { id: newId(), name: `Table ${data.tables.length + 1}`, capacity: null, sortOrder: Math.max(0, ...data.tables.map((x) => x.sortOrder)) + 1, notes: "" };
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
              body: n ? `${n} guest${n > 1 ? "s" : ""} on this table will move to "Waiting for a seat".` : "No one is seated here yet.",
              confirmLabel: "Delete table",
              danger: true,
              onConfirm: () => remove("tables", t.id, t.name),
            });
          }
        : undefined,
      deleteLabel: "Delete table",
    });
  };

  const makeTables = () =>
    openForm({
      title: "Add several tables",
      submitLabel: "Add tables",
      fields: [
        { k: "count", label: "How many tables?", type: "number", required: true },
        { k: "capacity", label: "Seats at each table", type: "number" },
      ],
      initial: { count: 10, capacity: 10 },
      onSubmit: async (v) => {
        const count = Math.min(60, Math.max(1, Math.floor(Number(v.count) || 0)));
        const cap = v.capacity === "" ? null : Math.max(0, Math.floor(Number(v.capacity)));
        const start = data.tables.length;
        const base = Math.max(0, ...data.tables.map((x) => x.sortOrder));
        await save("tables", Array.from({ length: count }, (_, i) => ({ id: newId(), name: `Table ${start + i + 1}`, capacity: cap, sortOrder: base + i + 1, notes: "" })));
      },
    });

  const tableOptions = () => (
    <>
      <option value="">No table</option>
      {s.tables.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}{t.cap ? ` · ${t.free} free` : ""}
        </option>
      ))}
    </>
  );

  const guestLine = (g: Guest, current: string | null) => (
    <div className="seat" key={g.id}>
      <span>
        {g.name || "(no name)"} {seatsFor(g) > 1 && <span className="pill plain">{seatsFor(g)} seats</span>} <RsvpPill rsvp={g.rsvp} />
      </span>
      <select className="input" value={current ?? ""} onChange={(e) => seat(g, e.target.value)} aria-label={`Table for ${g.name}`}>
        {tableOptions()}
      </select>
    </div>
  );

  return (
    <div className="page">
      <PageHead title="Seating" sub="Each guest takes one seat, plus one for each child.">
        <button className="btn secondary" onClick={() => askClaude("Suggest a seating plan for the guests who have said yes. Keep families together and respect each table's capacity.")}>
          <IconSpark /> Ask Claude for a plan
        </button>
        <button className="btn secondary" onClick={makeTables}>Add several</button>
        <button className="btn" onClick={() => editTable()}>Add table</button>
      </PageHead>

      <div className="grid">
        <Stat label="Seats free" value={s.available} hi />
        <Stat label="Seats filled" value={s.occupied} />
        <Stat label="Total seats" value={s.totalSeats} note={s.tables.some((t) => !t.capacity) ? "Some tables have no seat count yet" : undefined} />
        <Stat label="Waiting for a seat" value={s.unassigned.length} />
      </div>

      {(s.overCapacity.length > 0 || s.declinedButSeated.length > 0) && (
        <div className="card" style={{ background: "var(--lock-soft)", borderColor: "transparent" }} role="note">
          <h3 style={{ color: "var(--lock-text)" }}>Worth a look</h3>
          <ul className="list small">
            {s.overCapacity.map((t) => <li key={t.id}><span>{t.name} is over by {t.over} seat{t.over > 1 ? "s" : ""}</span></li>)}
            {s.declinedButSeated.map((g) => <li key={g.id}><span>{g.name} said they can&apos;t come but still has a seat</span><button className="btn ghost sm" onClick={() => seat(g, "")}>Remove from table</button></li>)}
          </ul>
        </div>
      )}

      {s.unassigned.length > 0 && (
        <div className="card">
          <h3>Waiting for a seat</h3>
          <div>{s.unassigned.map((g) => guestLine(g, null))}</div>
        </div>
      )}

      {s.tables.length === 0 ? (
        <div className="card empty">No tables yet. Add them one at a time, or several at once.</div>
      ) : (
        <div className="tables">
          {s.tables.map((t) => (
            <div className="card" key={t.id}>
              <div className="spread">
                <h3>{t.name}</h3>
                <button className="icon-btn" onClick={() => editTable(data.tables.find((x) => x.id === t.id))} aria-label={`Edit ${t.name}`}><IconEdit /></button>
              </div>
              <p className="small muted" style={{ margin: "4px 0 8px" }}>
                {t.assigned} of {t.capacity ?? "?"} seats{t.over > 0 && <b className="neg"> · over by {t.over}</b>}
                {t.notes && <> · {t.notes}</>}
              </p>
              <Bar value={t.assigned} max={t.cap} over={t.over > 0} label={`${t.name} seats filled`} />
              <div style={{ marginTop: 8 }}>{t.guests.length ? t.guests.map((g) => guestLine(g, t.id)) : <p className="small muted" style={{ padding: "8px 0" }}>No one seated yet</p>}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
