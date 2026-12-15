"use client";
import { formatDate, formatTime } from "@/lib/calc";
import { SAMPLE_DAY, SECTIONS } from "@/lib/constants";
import type { DayEvent, SectionKey } from "@/lib/types";
import type { Values } from "../FormDialog";
import { IconEdit } from "../icons";
import { newId, useStore } from "../store";
import { PageHead } from "../ui";

export default function Schedule() {
  const { data, save, remove, openForm, toast } = useStore();

  const edit = (ev?: DayEvent, section: SectionKey = "pre") => {
    const row: DayEvent = ev ?? { id: newId(), section, time: "", event: "", notes: "" };
    openForm({
      title: ev ? "Edit moment" : "Add moment",
      fields: [
        { k: "section", label: "Part of the day", type: "select", options: SECTIONS.map((s): [string, string] => [s.key, s.label]) },
        { k: "time", label: "Time", type: "time" },
        { k: "event", label: "What's happening", wide: true, required: true },
        { k: "notes", label: "Notes", type: "area" },
      ],
      initial: row as unknown as Values,
      onSubmit: (v) => save("events", { ...row, ...(v as Partial<DayEvent>) }),
      onDelete: ev ? () => remove("events", ev.id, "Moment") : undefined,
    });
  };

  const sample = async () => {
    const rows: DayEvent[] = [];
    for (const s of SECTIONS) for (const [time, event] of SAMPLE_DAY[s.key]) rows.push({ id: newId(), section: s.key, time, event, notes: "" });
    await save("events", rows);
    toast("Added a sample day. Change anything to make it yours.");
  };

  return (
    <div className="page">
      <PageHead title="Our wedding day" sub={formatDate(data.settings.weddingDate) || "The day, hour by hour"}>
        {data.events.length === 0 && <button className="btn secondary" onClick={sample}>Start from a sample day</button>}
        <button className="btn" onClick={() => edit()}>Add moment</button>
      </PageHead>
      <div className="two">
        {SECTIONS.map((s) => {
          const evs = data.events.filter((e) => e.section === s.key).sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
          return (
            <section className="card" key={s.key}>
              <h3>{s.label}</h3>
              <div className="timeline" style={{ marginTop: 8 }}>
                {evs.length === 0 && <p className="small muted" style={{ padding: "8px 0" }}>Nothing planned yet</p>}
                {evs.map((e) => (
                  <div className="ev" key={e.id}>
                    <span className="tm">{formatTime(e.time) || "--"}</span>
                    <div>
                      <div>{e.event}</div>
                      {e.notes && <div className="small muted">{e.notes}</div>}
                    </div>
                    <button className="icon-btn" onClick={() => edit(e)} aria-label={`Edit ${e.event}`}><IconEdit /></button>
                  </div>
                ))}
              </div>
              <button className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => edit(undefined, s.key)}>Add moment</button>
            </section>
          );
        })}
      </div>
    </div>
  );
}
