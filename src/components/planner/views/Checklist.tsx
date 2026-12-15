"use client";
import { calcTasks, formatDate, parseDate, suggestedDue } from "@/lib/calc";
import { PHASES, SUGGESTED_TASKS } from "@/lib/constants";
import type { PhaseKey, Task } from "@/lib/types";
import type { Values } from "../FormDialog";
import { IconEdit } from "../icons";
import { newId, useStore } from "../store";
import { Bar, PageHead } from "../ui";
import { OwnerChip, ownerOptions } from "../people";

export default function Checklist() {
  const { data, save, remove, openForm, toast, go } = useStore();
  const t = calcTasks(data.tasks);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const edit = (task?: Task, phase: PhaseKey = "p24") => {
    const row: Task = task ?? { id: newId(), text: "", phase, due: null, done: false, owner: "" };
    openForm({
      title: task ? "Edit task" : "Add task",
      fields: [
        { k: "text", label: "Task", wide: true, required: true },
        { k: "phase", label: "When", type: "select", options: PHASES.map((p): [string, string] => [p.key, p.label]) },
        { k: "due", label: "Due date", type: "date" },
        { k: "owner", label: "Who's doing it", type: "select", options: ownerOptions(data.settings) },
        { k: "done", label: "Done", type: "check" },
      ],
      initial: row as unknown as Values,
      onSubmit: (v) => save("tasks", { ...row, ...(v as Partial<Task>), due: (v.due as string) || null }),
      onDelete: task ? () => remove("tasks", task.id, "Task") : undefined,
    });
  };

  const addSuggested = async () => {
    const have = new Set(data.tasks.map((x) => x.text.toLowerCase()));
    const rows: Task[] = [];
    for (const p of PHASES)
      for (const text of SUGGESTED_TASKS[p.key])
        if (!have.has(text.toLowerCase())) rows.push({ id: newId(), text, phase: p.key, due: suggestedDue(data.settings.weddingDate, p.daysBefore), done: false, owner: "" });
    if (!rows.length) return toast("All the suggested tasks are already on your list.");
    await save("tasks", rows);
    toast(`Added ${rows.length} suggested tasks`);
  };

  return (
    <div className="page">
      <PageHead title="Checklist" sub={<>{t.done} of {t.total} done{!data.settings.weddingDate && <> · <button className="btn ghost sm" style={{ padding: 0, minHeight: 0 }} onClick={() => go("settings")}>add your date</button> for suggested due dates</>}</>}>
        <button className="btn secondary" onClick={addSuggested}>Add suggested tasks</button>
        <button className="btn" onClick={() => edit()}>Add task</button>
      </PageHead>

      <div className="card">
        <div className="brow" style={{ gridTemplateColumns: "minmax(0,8em) minmax(0,1fr) auto" }}>
          <b>All tasks</b>
          <Bar value={t.done} max={t.total} gold label="Overall progress" />
          <b className="num">{t.pct}%</b>
        </div>
      </div>

      <div className="two">
        {t.phases.map((p) => {
          const tasks = data.tasks
            .filter((x) => x.phase === p.key && x.text.trim())
            .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
          return (
            <section className="card" key={p.key}>
              <div className="spread"><h3>{p.label}</h3><span className="small muted">{p.done}/{p.total}</span></div>
              <div style={{ margin: "8px 0" }}><Bar value={p.done} max={p.total} label={`${p.label} progress`} /></div>
              {tasks.map((x) => {
                const late = !x.done && x.due && parseDate(x.due)! < today;
                return (
                  <div key={x.id} className={`task${x.done ? " done" : ""}`}>
                    <input type="checkbox" checked={x.done} onChange={(e) => save("tasks", { ...x, done: e.target.checked })} aria-label={`Done: ${x.text}`} />
                    <span className="t">{x.text}{x.due && <span className={`small ${late ? "neg" : "muted"}`}> · {late ? "was due " : ""}{formatDate(x.due)}</span>}</span>
                    {x.owner && <OwnerChip owner={x.owner} />}
                    <button className="icon-btn" onClick={() => edit(x)} aria-label={`Edit ${x.text}`}><IconEdit /></button>
                  </div>
                );
              })}
              <button className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => edit(undefined, p.key as PhaseKey)}>Add task</button>
            </section>
          );
        })}
      </div>
    </div>
  );
}
