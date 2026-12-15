"use client";
import { useEffect, useRef, useState } from "react";
import { IconClose } from "./icons";

export type FieldType = "text" | "number" | "money" | "date" | "time" | "select" | "check" | "area" | "email" | "tel";
export interface Field {
  k: string;
  label: string;
  type?: FieldType;
  options?: (string | [string, string])[];
  wide?: boolean;
  placeholder?: string;
  rows?: number;
  required?: boolean;
}
export type Values = Record<string, unknown>;
export interface FormSpec {
  title: string;
  fields: Field[];
  initial: Values;
  submitLabel?: string;
  onSubmit: (values: Values) => Promise<void> | void;
  onDelete?: () => void;
  deleteLabel?: string;
}

const toInput = (v: unknown) => (v === null || v === undefined ? "" : String(v));

export function FormDialog({ spec, onClose }: { spec: FormSpec; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState<Values>(spec.initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const set = (k: string, v: unknown) => setValues((x) => ({ ...x, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await spec.onSubmit(values);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't save. Try again.");
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onCancel={onClose} aria-labelledby="sheet-title">
      <form onSubmit={submit}>
        <div className="sheet-head">
          <h2 id="sheet-title">{spec.title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><IconClose /></button>
        </div>
        <div className="sheet-body">
          <div className="form-grid">
            {spec.fields.map((f) => {
              const id = `f-${f.k}`;
              const v = values[f.k];
              if (f.type === "check")
                return (
                  <label key={f.k} className={`check ${f.wide ? "field wide" : ""}`}>
                    <input type="checkbox" checked={!!v} onChange={(e) => set(f.k, e.target.checked)} /> {f.label}
                  </label>
                );
              return (
                <label key={f.k} className={`field ${f.wide || f.type === "area" ? "wide" : ""}`} htmlFor={id}>
                  {f.label}
                  {f.type === "select" ? (
                    <select id={id} value={toInput(v)} onChange={(e) => set(f.k, e.target.value)}>
                      {(f.options ?? []).map((o) => {
                        const [val, lab] = Array.isArray(o) ? o : [o, o || "Not set"];
                        return <option key={val} value={val}>{lab}</option>;
                      })}
                    </select>
                  ) : f.type === "area" ? (
                    <textarea id={id} rows={f.rows ?? 3} value={toInput(v)} placeholder={f.placeholder} onChange={(e) => set(f.k, e.target.value)} />
                  ) : (
                    <input
                      id={id}
                      required={f.required}
                      type={f.type === "money" ? "number" : f.type ?? "text"}
                      inputMode={f.type === "money" ? "decimal" : f.type === "number" ? "numeric" : undefined}
                      step={f.type === "money" ? "0.01" : f.type === "number" ? "1" : undefined}
                      min={f.type === "money" || f.type === "number" ? 0 : undefined}
                      value={toInput(v)}
                      placeholder={f.placeholder}
                      onChange={(e) => set(f.k, e.target.value)}
                    />
                  )}
                </label>
              );
            })}
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
        </div>
        <div className="sheet-foot">
          {spec.onDelete && (
            <button type="button" className="btn danger left" onClick={() => { spec.onDelete!(); onClose(); }}>
              {spec.deleteLabel ?? "Delete"}
            </button>
          )}
          <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? "Saving…" : spec.submitLabel ?? "Save"}</button>
        </div>
      </form>
    </dialog>
  );
}

export function ConfirmDialog({ title, body, confirmLabel, danger, onConfirm, onClose }: { title: string; body: string; confirmLabel: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onCancel={onClose} aria-labelledby="confirm-title">
      <div className="sheet-head"><h2 id="confirm-title">{title}</h2></div>
      <div className="sheet-body"><p>{body}</p></div>
      <div className="sheet-foot">
        <button className="btn secondary" onClick={onClose}>Cancel</button>
        <button className={danger ? "btn danger" : "btn"} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button>
      </div>
    </dialog>
  );
}
