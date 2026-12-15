"use client";
import { useEffect, useRef, useState } from "react";
import { calcGuests, seatsFor } from "@/lib/calc";
import { SIDES } from "@/lib/constants";
import type { Guest, Rsvp, Settings } from "@/lib/types";
import type { Field, Values } from "../FormDialog";
import { csvCell, downloadFile } from "../download";
import { IconPlus, IconSearch } from "../icons";
import { newId, useStore } from "../store";

export const blankGuest = (o: Partial<Guest> = {}): Guest => ({
  id: newId(), name: "", group: "", side: "", children: 0, tableId: null, rsvp: "", meal: "", diet: "", email: "", phone: "",
  address: "", state: "", country: "Australia", zip: "", saveTheDate: false, inviteSent: false, notes: "", ...o,
});

export function useGuestEditor() {
  const { data, save, remove, openForm } = useStore();
  const tables = [...data.tables].sort((a, b) => a.sortOrder - b.sortOrder);
  const fields: Field[] = [
    { k: "name", label: "Name", required: true, placeholder: "Danushka Perera" },
    { k: "group", label: "Family or group", placeholder: "Perera family" },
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

type Focus = "" | "waiting" | "nomeal" | "unseated" | "noinvite";
type SideFilter = "" | "Bride" | "Groom" | "Both";
type ReplyFilter = "" | "Yes" | "No" | "Waiting";

const going = (x: Guest) => x.rsvp !== "No";
const needs = {
  waiting: (x: Guest) => !x.rsvp,
  nomeal: (x: Guest) => going(x) && !x.meal,
  unseated: (x: Guest) => going(x) && !x.tableId,
  noinvite: (x: Guest) => going(x) && !x.inviteSent && !x.saveTheDate,
};
const sideKey = (s: Guest["side"]) => (s === "Bride" ? "bride" : s === "Groom" ? "groom" : s === "Both" ? "both" : "none");
const sideName = (st: Settings, s: Guest["side"], long = false) =>
  s === "Bride" ? st.bride || "Bride" : s === "Groom" ? st.groom || "Groom" : s === "Both" ? (long ? "Both of us" : "Both") : "Not set";
const initials = (name: string) => {
  const parts = name.replace(/[^\p{L}\s'-]/gu, " ").split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
};
const byAdded = (a: Guest, b: Guest) => (a.createdAt || "￿").localeCompare(b.createdAt || "￿") || a.name.localeCompare(b.name);

function Avatar({ g }: { g: Guest }) {
  return <span className={`avatar s-${sideKey(g.side)}`} aria-hidden>{initials(g.name)}</span>;
}

function ReplyPill({ rsvp }: { rsvp: Rsvp }) {
  if (rsvp === "Yes") return <span className="pill yes">Coming</span>;
  if (rsvp === "No") return <span className="pill grey">Not coming</span>;
  return <span className="pill wait">Waiting</span>;
}

function RowMenu({ g, onEdit }: { g: Guest; onEdit: () => void }) {
  const { save, remove } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  const act = (fn: () => void) => () => { setOpen(false); fn(); };
  return (
    <div className="menu" ref={ref}>
      <button className="icon-btn dots" aria-label={`More for ${g.name}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span aria-hidden>···</span>
      </button>
      {open && (
        <div className="menu-list" role="menu">
          <button role="menuitem" onClick={act(onEdit)}>Edit guest</button>
          {g.rsvp !== "Yes" && <button role="menuitem" onClick={act(() => save("guests", { ...g, rsvp: "Yes" }))}>Mark as coming</button>}
          {g.rsvp !== "No" && <button role="menuitem" onClick={act(() => save("guests", { ...g, rsvp: "No" }))}>Mark as not coming</button>}
          {g.rsvp && <button role="menuitem" onClick={act(() => save("guests", { ...g, rsvp: "" }))}>Mark as waiting</button>}
          {!g.inviteSent && <button role="menuitem" onClick={act(() => save("guests", { ...g, inviteSent: true }))}>Mark invite sent</button>}
          <button role="menuitem" className="danger" onClick={act(() => remove("guests", g.id, "Guest"))}>Remove</button>
        </div>
      )}
    </div>
  );
}

export default function Guests() {
  const { data, save, openForm, toast } = useStore();
  const st = data.settings;
  const g = calcGuests(st, data.guests);
  const edit = useGuestEditor();
  const [q, setQ] = useState("");
  const [side, setSide] = useState<SideFilter>("");
  const [reply, setReply] = useState<ReplyFilter>("");
  const [focus, setFocus] = useState<Focus>("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const tables = [...data.tables].sort((a, b) => a.sortOrder - b.sortOrder);
  const tableName = new Map(data.tables.map((t) => [t.id, t.name]));

  const replied = g.yes + g.no;
  const pct = (n: number) => (g.entries ? (n / g.entries) * 100 : 0);
  const count = {
    waiting: data.guests.filter(needs.waiting).length,
    nomeal: data.guests.filter(needs.nomeal).length,
    unseated: data.guests.filter(needs.unseated).length,
    noinvite: data.guests.filter(needs.noinvite).length,
  };
  const ql = q.trim().toLowerCase();
  const list = data.guests
    .filter((x) => !ql || [x.name, x.group, x.meal, x.diet, x.notes].join(" ").toLowerCase().includes(ql))
    .filter((x) => !side || x.side === side)
    .filter((x) => !reply || (reply === "Waiting" ? !x.rsvp : x.rsvp === reply))
    .filter((x) => !focus || needs[focus](x))
    .sort(byAdded);

  const visibleIds = list.map((x) => x.id);
  const chosen = data.guests.filter((x) => picked.has(x.id));
  const allPicked = visibleIds.length > 0 && visibleIds.every((id) => picked.has(id));
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setPicked(allPicked ? new Set() : new Set(visibleIds));
  const bulk = async (patch: Partial<Guest>, msg: string) => {
    await save("guests", chosen.map((x) => ({ ...x, ...patch })));
    toast(`${msg} for ${chosen.length} guest${chosen.length > 1 ? "s" : ""}`);
    setPicked(new Set());
  };

  const importList = () =>
    openForm({
      title: "Import guest list",
      submitLabel: "Add guests",
      fields: [
        { k: "side", label: "Guest of", type: "select", options: [["", "Not set"], ...SIDES.map((s): [string, string] => [s, sideName(st, s, true)])] },
        { k: "group", label: "Family or group (optional)", placeholder: "Perera family" },
        { k: "names", label: "Names, one per line", type: "area", rows: 10, wide: true, placeholder: "Danushka Perera\nJayamini Perera" },
      ],
      initial: { side: "", group: "", names: "" },
      onSubmit: async (v) => {
        const names = String(v.names ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
        if (!names.length) throw new Error("Add at least one name.");
        await save("guests", names.map((name) => blankGuest({ name, side: v.side as Guest["side"], group: String(v.group ?? "").trim() })));
        toast(`Added ${names.length} guests`);
      },
    });

  const csv = () => {
    const h = ["Guest of", "Name", "Family or group", "RSVP", "Children", "Seats", "Table", "Meal", "Dietary", "Email", "Phone", "Address", "State", "Postcode", "Country", "Save the date", "Invite sent", "Notes"];
    const rows = [...data.guests].sort(byAdded).map((x) => [x.side, x.name, x.group, x.rsvp || "Waiting", x.children || "", seatsFor(x), x.tableId ? tableName.get(x.tableId) : "", x.meal, x.diet, x.email, x.phone, x.address, x.state, x.zip, x.country, x.saveTheDate ? "Yes" : "", x.inviteSent ? "Yes" : "", x.notes]);
    downloadFile("guest-list.csv", [h, ...rows].map((r) => r.map(csvCell).join(",")).join("\n"), "text/csv");
  };

  const seg = <T extends string>(value: T, current: T, set: (v: T) => void, label: string, n: number) => (
    <button className="seg-btn" aria-pressed={current === value} onClick={() => set(value)}>
      {label} <span className="n">{n}</span>
    </button>
  );
  const attention: [Exclude<Focus, "">, string][] = [
    ["waiting", "Haven't replied yet"],
    ["nomeal", "No meal chosen"],
    ["unseated", "Not seated yet"],
    ["noinvite", "Invite not sent"],
  ];
  const subtitle = (x: Guest) => x.group || (x.notes ? x.notes.split("\n")[0] : "");
  const empty = data.guests.length ? "No guests match." : "No guests yet. Add one, or import a list.";

  // Phone: one row of chips that sets either the reply or the side filter.
  const phoneChips: [string, () => boolean, () => void, number][] = [
    ["All", () => !side && !reply && !focus, () => { setSide(""); setReply(""); setFocus(""); }, g.entries],
    ["Waiting", () => reply === "Waiting", () => { setSide(""); setFocus(""); setReply("Waiting"); }, g.waiting],
    [sideName(st, "Bride"), () => side === "Bride", () => { setReply(""); setFocus(""); setSide("Bride"); }, g.Bride],
    [sideName(st, "Groom"), () => side === "Groom", () => { setReply(""); setFocus(""); setSide("Groom"); }, g.Groom],
    ["Both", () => side === "Both", () => { setReply(""); setFocus(""); setSide("Both"); }, g.Both],
    ["Coming", () => reply === "Yes", () => { setSide(""); setFocus(""); setReply("Yes"); }, g.yes],
    ["Not coming", () => reply === "No", () => { setSide(""); setFocus(""); setReply("No"); }, g.no],
  ];
  const groups: [string, string, Guest[]][] = [
    ["Waiting to hear", "wait", list.filter((x) => !x.rsvp)],
    ["Coming", "yes", list.filter((x) => x.rsvp === "Yes")],
    ["Not coming", "grey", list.filter((x) => x.rsvp === "No")],
  ];
  const phoneMeta = (x: Guest) => {
    const parts: React.ReactNode[] = [sideName(st, x.side)];
    if (x.rsvp !== "No") {
      parts.push(x.tableId ? tableName.get(x.tableId) ?? "Table" : <span className="warn">Unseated</span>);
      if (needs.noinvite(x)) parts.push(<span className="warn">Invite not sent</span>);
      else if (!x.meal) parts.push(<span className="warn">No meal yet</span>);
      else {
        parts.push(x.meal);
        if (x.diet && x.diet !== "None") parts.push(x.diet);
      }
    }
    return parts.map((p, i) => <span key={i}>{i > 0 && " · "}{p}</span>);
  };

  return (
    <div className="page guests-page">
      {/* Desktop */}
      <div className="gd">
        <div className="page-head">
          <div>
            <h1>Guests</h1>
            <p className="muted">{g.entries} guest{g.entries === 1 ? "" : "s"} on the list · {replied} {replied === 1 ? "has" : "have"} replied</p>
          </div>
          <div className="row">
            <button className="btn secondary" onClick={importList}>Import list</button>
            <button className="btn secondary" onClick={csv}>Export CSV</button>
            <button className="btn" onClick={() => edit()}>+ Add guest</button>
          </div>
        </div>

        <div className="g-cards">
          <section className="card g-rsvp">
            <div className="spread"><h3>RSVPs</h3><span className="small muted">{Math.round(pct(replied))}% replied</span></div>
            <p className="big"><b>{replied}</b> of {g.entries} replied</p>
            <div className="seg-bar" role="img" aria-label={`${g.yes} coming, ${g.no} not coming, ${g.waiting} waiting`}>
              {g.yes > 0 && <i className="yes" style={{ width: `${pct(g.yes)}%` }} />}
              {g.no > 0 && <i className="no" style={{ width: `${pct(g.no)}%` }} />}
              {g.waiting > 0 && <i className="wait" style={{ width: `${pct(g.waiting)}%` }} />}
            </div>
            <div className="legend">
              <span><i className="yes" />Coming <b>{g.yes}</b></span>
              <span><i className="no" />Not coming <b>{g.no}</b></span>
              <span><i className="wait" />Waiting <b>{g.waiting}</b></span>
            </div>
          </section>

          <section className="card g-attn">
            <h3>Needs attention</h3>
            <div className="attn">
              {attention.map(([k, label]) => (
                <button key={k} aria-pressed={focus === k} onClick={() => setFocus(focus === k ? "" : k)}>
                  <span>{label}</span><b className={count[k] ? "warn" : "muted"}>{count[k]}</b>
                </button>
              ))}
            </div>
          </section>

          <section className="card g-side">
            <h3>By side</h3>
            <ul className="list sides">
              <li><span><i className="dot s-bride" />{sideName(st, "Bride")}</span><b>{g.Bride}</b></li>
              <li><span><i className="dot s-groom" />{sideName(st, "Groom")}</span><b>{g.Groom}</b></li>
              <li><span><i className="dot s-both" />Both of us</span><b>{g.Both}</b></li>
              {g.unassignedSide > 0 && <li><span><i className="dot s-none" />Side not set</span><b>{g.unassignedSide}</b></li>}
              <li className="kids"><span>Children</span><b>{g.children}</b></li>
            </ul>
          </section>
        </div>

        <div className="g-filters">
          <label className="searchbox">
            <IconSearch />
            <input type="search" placeholder="Search name, family, meal or diet" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search guests" />
          </label>
          <div className="seg" role="group" aria-label="Filter by side">
            {seg<SideFilter>("", side, setSide, "Everyone", g.entries)}
            {seg<SideFilter>("Bride", side, setSide, sideName(st, "Bride"), g.Bride)}
            {seg<SideFilter>("Groom", side, setSide, sideName(st, "Groom"), g.Groom)}
            {seg<SideFilter>("Both", side, setSide, "Both", g.Both)}
          </div>
          <div className="seg" role="group" aria-label="Filter by reply">
            {seg<ReplyFilter>("", reply, setReply, "Any reply", g.entries)}
            {seg<ReplyFilter>("Yes", reply, setReply, "Coming", g.yes)}
            {seg<ReplyFilter>("Waiting", reply, setReply, "Waiting", g.waiting)}
            {seg<ReplyFilter>("No", reply, setReply, "Not coming", g.no)}
          </div>
        </div>

        {focus && (
          <div className="focus-note">
            Showing guests with: <b>{attention.find(([k]) => k === focus)?.[1]}</b>
            <button className="btn ghost sm" onClick={() => setFocus("")}>Show everyone</button>
          </div>
        )}

        {chosen.length > 0 && (
          <div className="bulk" role="region" aria-label="Selected guests">
            <b>{chosen.length} selected</b>
            <button className="btn secondary sm" onClick={() => bulk({ inviteSent: true }, "Invite marked sent")}>Mark invite sent</button>
            <button className="btn secondary sm" onClick={() => bulk({ saveTheDate: true }, "Save the date marked sent")}>Mark save the date sent</button>
            <select className="input sm" aria-label="Assign a table" value="" onChange={(e) => e.target.value && bulk({ tableId: e.target.value === "none" ? null : e.target.value }, "Table updated")}>
              <option value="">Assign a table…</option>
              {tables.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              <option value="none">Remove from table</option>
            </select>
            <select className="input sm" aria-label="Set reply" value="" onChange={(e) => e.target.value && bulk({ rsvp: (e.target.value === "W" ? "" : e.target.value) as Rsvp }, "Reply updated")}>
              <option value="">Set reply…</option>
              <option value="Yes">Coming</option>
              <option value="No">Not coming</option>
              <option value="W">Waiting</option>
            </select>
            <button className="btn ghost sm" onClick={() => setPicked(new Set())}>Clear</button>
          </div>
        )}

        <div className="gtable" role="table" aria-label="Guest list">
          <div className="gt-row gt-head" role="row">
            <span role="columnheader"><input type="checkbox" aria-label="Select all shown guests" checked={allPicked} onChange={toggleAll} /></span>
            <span role="columnheader">Guest</span>
            <span role="columnheader">Side</span>
            <span role="columnheader">Reply</span>
            <span role="columnheader">Meal</span>
            <span role="columnheader">Dietary</span>
            <span role="columnheader">Table</span>
            <span role="columnheader">Invite</span>
            <span role="columnheader"><span className="sr-only">Actions</span></span>
          </div>
          {list.length === 0 && <p className="empty" style={{ padding: 24 }}>{empty}</p>}
          {list.map((x) => {
            const no = x.rsvp === "No";
            return (
              <div key={x.id} className={`gt-row${picked.has(x.id) ? " picked" : ""}`} role="row">
                <span role="cell"><input type="checkbox" aria-label={`Select ${x.name}`} checked={picked.has(x.id)} onChange={() => toggle(x.id)} /></span>
                <button role="cell" className="who" onClick={() => edit(x)}>
                  <Avatar g={x} />
                  <span><b>{x.name || "(no name)"}</b>{subtitle(x) && <small>{subtitle(x)}</small>}</span>
                </button>
                <span role="cell" className="side"><i className={`dot s-${sideKey(x.side)}`} />{sideName(st, x.side)}</span>
                <span role="cell"><ReplyPill rsvp={x.rsvp} /></span>
                <span role="cell" className={no ? "faint" : !x.meal ? "warn" : ""}>{no ? "Not needed" : x.meal || "Not chosen"}</span>
                <span role="cell" className={!x.diet || x.diet === "None" ? "faint" : ""}>{x.diet || "None"}</span>
                <span role="cell" className={no ? "faint" : !x.tableId ? "warn" : ""}>{no ? "Not needed" : x.tableId ? tableName.get(x.tableId) ?? "Table" : "Unseated"}</span>
                <span role="cell" className={x.inviteSent || x.saveTheDate ? "" : no ? "faint" : "warn"}>{x.inviteSent ? "Invited" : x.saveTheDate ? "Save the date" : "Not sent"}</span>
                <span role="cell"><RowMenu g={x} onEdit={() => edit(x)} /></span>
              </div>
            );
          })}
        </div>
        <div className="spread small muted gt-foot">
          <span>Showing {list.length} of {g.entries} guests</span>
          <span>Tip: select rows to mark invites sent or assign a table in one go</span>
        </div>
      </div>

      {/* Phone */}
      <div className="gm">
        <div className="spread">
          <h1>Guests</h1>
          <button className="round-add" aria-label="Add guest" onClick={() => edit()}><IconPlus /></button>
        </div>
        <div className="gm-tiles">
          <button className="tile yes" aria-pressed={reply === "Yes"} onClick={() => { setSide(""); setReply(reply === "Yes" ? "" : "Yes"); }}><b>{g.yes}</b>Coming</button>
          <button className="tile wait" aria-pressed={reply === "Waiting"} onClick={() => { setSide(""); setReply(reply === "Waiting" ? "" : "Waiting"); }}><b>{g.waiting}</b>Waiting</button>
          <button className="tile grey" aria-pressed={reply === "No"} onClick={() => { setSide(""); setReply(reply === "No" ? "" : "No"); }}><b>{g.no}</b>Not coming</button>
        </div>
        <label className="searchbox">
          <IconSearch />
          <input type="search" placeholder={`Search ${g.entries} guests`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search guests" />
        </label>
        <div className="gm-chips">
          {phoneChips.map(([label, on, set, n]) => (
            <button key={label} className="chip" aria-pressed={on()} onClick={set}>{label} {n}</button>
          ))}
        </div>
        {list.length === 0 && <p className="empty">{empty}</p>}
        {groups.filter(([, , xs]) => xs.length).map(([title, tone, xs]) => (
          <section key={title} className="gm-group">
            <h2 className={`overline ${tone}`}>{title} · {xs.length}</h2>
            {xs.map((x) => (
              <button key={x.id} className="gm-row" onClick={() => edit(x)}>
                <Avatar g={x} />
                <span className="txt"><b>{x.name || "(no name)"}</b><small>{phoneMeta(x)}</small></span>
                <i className={`state ${tone}`} aria-label={title} />
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
