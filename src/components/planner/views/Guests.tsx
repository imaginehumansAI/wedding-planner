"use client";
import { useState } from "react";
import { calcGuests, seatsFor } from "@/lib/calc";
import { SIDES } from "@/lib/constants";
import type { Guest, Rsvp } from "@/lib/types";
import type { Field, Values } from "../FormDialog";
import { csvCell, downloadFile } from "../download";
import { newId, useStore } from "../store";
import { PageHead } from "../ui";

export const blankGuest = (o: Partial<Guest> = {}): Guest => ({
  id: newId(), name: "", side: "", children: 0, tableId: null, rsvp: "", meal: "", diet: "", email: "", phone: "",
  address: "", state: "", country: "Australia", zip: "", saveTheDate: false, inviteSent: false, notes: "", ...o,
});

export function useGuestEditor() {
  const { data, save, remove, openForm } = useStore();
  const tables = [...data.tables].sort((a, b) => a.sortOrder - b.sortOrder);
  const fields: Field[] = [
    { k: "name", label: "Name(s)", wide: true, required: true, placeholder: "Jane and John Smith" },
    { k: "side", label: "Guest of", type: "select", options: [["", "Not set"], ...SIDES.map((s): [string, string] => [s, s === "Both" ? "Both of us" : s])] },
    { k: "rsvp", label: "RSVP", type: "select", options: [["", "Waiting"], ["Yes", "Coming"], ["No", "Not coming"]] },
    { k: "children", label: "Children coming", type: "number" },
    { k: "tableId", label: "Table", type: "select", options: [["", "No table yet"], ...tables.map((t): [string, string] => [t.id, t.name])] },
    { k: "meal", label: "Meal", type: "select", options: ["", ...data.settings.meals] },
    { k: "diet", label: "Dietary needs", type: "select", options: ["", ...data.settings.diets] },
    { k: "saveTheDate", label: "Save the date sent", type: "check" },
    { k: "inviteSent", label: "Invitation sent", type: "check" },
    { k: "email", label: "Email", type: "email" },
    { k: "phone", label: "Phone", type: "tel" },
    { k: "address", label: "Address", wide: true },
    { k: "state", label: "State" },
    { k: "zip", label: "Postcode" },
    { k: "country", label: "Country" },
    { k: "notes", label: "Notes (Claude reads these for seating)", type: "area", placeholder: "Uni friends with the Perera family. Needs to sit near an exit." },
  ];
  return (g?: Guest) => {
    const row = g ?? blankGuest();
    openForm({
      title: g ? "Edit guest" : "Add guest",
      fields,
      initial: { ...row, tableId: row.tableId ?? "" } as unknown as Values,
      onSubmit: (v) => save("guests", { ...row, ...(v as Partial<Guest>), children: Math.max(0, Math.floor(Number(v.children) || 0)), tableId: (v.tableId as string) || null }),
      onDelete: g ? () => remove("guests", g.id, "Guest") : undefined,
    });
  };
}

export default function Guests() {
  const { data, save, openForm, toast } = useStore();
  const st = data.settings;
  const g = calcGuests(st, data.guests);
  const edit = useGuestEditor();
  const [q, setQ] = useState("");
  const [side, setSide] = useState("");
  const [rsvp, setRsvp] = useState("");
  const tableName = new Map(data.tables.map((t) => [t.id, t.name]));

  const list = data.guests
    .filter((x) => !q || [x.name, x.email, x.phone, x.notes].join(" ").toLowerCase().includes(q.toLowerCase()))
    .filter((x) => !side || x.side === side)
    .filter((x) => !rsvp || (rsvp === "Waiting" ? !x.rsvp : x.rsvp === rsvp))
    .sort((a, b) => a.name.localeCompare(b.name));

  const addMany = () =>
    openForm({
      title: "Add many guests",
      submitLabel: "Add guests",
      fields: [
        { k: "side", label: "Guest of", type: "select", options: [["", "Not set"], ...SIDES.map((s): [string, string] => [s, s])] },
        { k: "names", label: "Names, one per line", type: "area", rows: 10, placeholder: "Jane and John Smith\nAunty Priya" },
      ],
      initial: { side: "", names: "" },
      onSubmit: async (v) => {
        const names = String(v.names ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
        if (!names.length) throw new Error("Add at least one name.");
        await save("guests", names.map((name) => blankGuest({ name, side: v.side as Guest["side"] })));
        toast(`Added ${names.length} guests`);
      },
    });

  const csv = () => {
    const h = ["Guest of", "Name(s)", "RSVP", "Children", "Seats", "Table", "Meal", "Dietary", "Email", "Phone", "Address", "State", "Postcode", "Country", "Save the date", "Invite sent", "Notes"];
    const rows = [...data.guests].sort((a, b) => a.name.localeCompare(b.name)).map((x) => [x.side, x.name, x.rsvp || "Waiting", x.children || "", seatsFor(x), x.tableId ? tableName.get(x.tableId) : "", x.meal, x.diet, x.email, x.phone, x.address, x.state, x.zip, x.country, x.saveTheDate ? "Yes" : "", x.inviteSent ? "Yes" : "", x.notes]);
    downloadFile("guest-list.csv", [h, ...rows].map((r) => r.map(csvCell).join(",")).join("\n"), "text/csv");
  };

  const chip = (value: string, current: string, setter: (v: string) => void, label: string) => (
    <button className="chip" aria-pressed={current === value} onClick={() => setter(value)}>{label}</button>
  );

  return (
    <div className="page">
      <PageHead title="Guests" sub={`${g.entries} invitations · ${g.total} people including children`}>
        <button className="btn secondary" onClick={addMany}>Add many</button>
        <button className="btn" onClick={() => edit()}>Add guest</button>
      </PageHead>

      <div className="two">
        <div className="card">
          <h3>Who&apos;s coming</h3>
          <ul className="list num">
            <li><span>Coming</span><b className="pos">{g.yes} ({g.attendingPeople} people)</b></li>
            <li><span>Not coming</span><b>{g.no}</b></li>
            <li><span>Waiting to hear</span><b>{g.waiting}</b></li>
          </ul>
        </div>
        <div className="card">
          <h3>Our people</h3>
          <ul className="list num">
            <li><span>{st.bride || "Bride"}&apos;s side</span><b>{g.Bride}</b></li>
            <li><span>{st.groom || "Groom"}&apos;s side</span><b>{g.Groom}</b></li>
            <li><span>Both of us</span><b>{g.Both}</b></li>
            <li><span>Children</span><b>{g.children}</b></li>
          </ul>
        </div>
        <div className="card">
          <h3>Invitations</h3>
          <ul className="list num">
            <li><span>Save the dates sent</span><b>{g.saveTheDateSent}</b></li>
            <li><span>Invitations sent</span><b>{g.invitesSent}</b></li>
          </ul>
        </div>
        <div className="card">
          <h3>Meals and diets</h3>
          <p className="overline" style={{ marginTop: 12 }}>Meals</p>
          <ul className="list num small">
            {g.meals.filter(([, n]) => n).map(([k, n]) => <li key={k}><span>{k}</span><b>{n}</b></li>)}
            {!g.meals.some(([, n]) => n) && <li><span className="muted">No meal choices yet</span></li>}
          </ul>
          <p className="overline" style={{ marginTop: 8 }}>Dietary needs</p>
          <ul className="list num small">
            {g.diets.filter(([k, n]) => n && k !== "None").map(([k, n]) => <li key={k}><span>{k}</span><b>{n}</b></li>)}
            {!g.diets.some(([k, n]) => n && k !== "None") && <li><span className="muted">None so far</span></li>}
          </ul>
        </div>
      </div>

      <div className="stack">
        <input type="search" className="input search" placeholder="Search names, email, phone or notes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search guests" />
        <div className="chips">
          {chip("", side, setSide, "Everyone")}
          {chip("Bride", side, setSide, st.bride || "Bride")}
          {chip("Groom", side, setSide, st.groom || "Groom")}
          {chip("Both", side, setSide, "Both")}
        </div>
        <div className="chips">
          {chip("", rsvp, setRsvp, "Any reply")}
          {chip("Yes", rsvp, setRsvp, "Coming")}
          {chip("No", rsvp, setRsvp, "Not coming")}
          {chip("Waiting", rsvp, setRsvp, "Waiting")}
        </div>
      </div>

      <div className="rows">
        {list.length === 0 && <p className="empty" style={{ padding: 20 }}>{data.guests.length ? "No guests match." : "No guests yet. Add one, or paste a list with Add many."}</p>}
        {list.map((x) => (
          <div key={x.id} className="rowi">
            <button className="title" style={{ all: "unset", cursor: "pointer", fontWeight: 700 }} onClick={() => edit(x)}>
              {x.name || "(no name)"}
              <div className="meta" style={{ fontWeight: 400 }}>
                {[x.side && (x.side === "Both" ? "Both" : `${x.side === "Bride" ? st.bride || "Bride" : st.groom || "Groom"}'s side`), x.children ? `+${x.children} ${x.children > 1 ? "children" : "child"}` : "", x.tableId ? tableName.get(x.tableId) : "No table", x.meal, x.diet && x.diet !== "None" ? `Diet: ${x.diet}` : ""].filter(Boolean).join(" · ")}
              </div>
            </button>
            <div className="end">
              <select className="input" style={{ width: "auto", minHeight: 40 }} value={x.rsvp} aria-label={`RSVP for ${x.name}`} onChange={(e) => save("guests", { ...x, rsvp: e.target.value as Rsvp })}>
                <option value="">Waiting</option>
                <option value="Yes">Coming</option>
                <option value="No">Not coming</option>
              </select>
            </div>
          </div>
        ))}
      </div>
      <div><button className="btn secondary sm" onClick={csv}>Download guest list (CSV)</button></div>
    </div>
  );
}
