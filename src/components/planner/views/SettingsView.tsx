"use client";
import { useRef, useState } from "react";
import { isoDate } from "@/lib/calc";
import { CURRENCIES } from "@/lib/constants";
import { toBackup } from "@/lib/importer";
import { api } from "../api";
import { downloadFile } from "../download";
import { useStore } from "../store";
import { PageHead } from "../ui";
import { personName } from "../people";
import type { Person } from "@/lib/types";

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

export default function SettingsView() {
  const { data, saveSettings, toast, confirm, replaceAll, who, setWho } = useStore();
  const st = data.settings;
  const [f, setF] = useState({ ...st, weddingDate: st.weddingDate ?? "", categories: st.categories.join("\n"), meals: st.meals.join("\n"), diets: st.diets.join("\n") });
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveSettings({ ...f, weddingDate: f.weddingDate || null, budget: Number(f.budget) || 0, categories: lines(f.categories), meals: lines(f.meals), diets: lines(f.diets) });
      toast("Details saved");
    } catch {
      /* toast shown by the store */
    } finally {
      setBusy(false);
    }
  }

  async function restore(backup: unknown, mode: "merge" | "replace") {
    try {
      const r = await api.restore(backup, mode);
      replaceAll(r.data);
      toast(`Backup restored${r.skipped ? `, ${r.skipped} rows skipped` : ""}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "That backup didn't restore.");
    }
  }

  async function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const fl = e.target.files?.[0];
    e.target.value = "";
    if (!fl) return;
    let o: unknown;
    try {
      o = JSON.parse(await fl.text());
    } catch {
      return toast("Couldn't read that file. Is it a .json backup?");
    }
    confirm({
      title: "Restore this backup?",
      body: "This adds and updates everything in the backup, and keeps anything here that the backup doesn't have.",
      confirmLabel: "Merge it in",
      onConfirm: () => restore(o, "merge"),
    });
  }

  return (
    <div className="page">
      <PageHead title="Settings" />
      <form className="card" onSubmit={saveDetails}>
        <h3>Our details</h3>
        <div className="form-grid">
          <label className="field">Bride<input value={f.bride} onChange={(e) => set("bride", e.target.value)} /></label>
          <label className="field">Groom<input value={f.groom} onChange={(e) => set("groom", e.target.value)} /></label>
          <label className="field">Wedding day<input type="date" value={f.weddingDate} onChange={(e) => set("weddingDate", e.target.value)} /></label>
          <label className="field">Venue<input value={f.venue} onChange={(e) => set("venue", e.target.value)} /></label>
          <label className="field">Currency
            <select value={f.currency} onChange={(e) => set("currency", e.target.value)}>
              {[...new Set([f.currency, ...CURRENCIES])].map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="field">Planned budget<input type="number" inputMode="decimal" min={0} step="0.01" value={f.budget || ""} onChange={(e) => set("budget", e.target.value)} /></label>
          <label className="field wide">Budget categories (one per line)<textarea rows={6} value={f.categories} onChange={(e) => set("categories", e.target.value)} /></label>
          <label className="field">Meal choices (one per line)<textarea rows={5} value={f.meals} onChange={(e) => set("meals", e.target.value)} /></label>
          <label className="field">Dietary needs (one per line)<textarea rows={5} value={f.diets} onChange={(e) => set("diets", e.target.value)} /></label>
        </div>
        <div className="row" style={{ marginTop: 16 }}><button className="btn" disabled={busy}>{busy ? "Saving…" : "Save details"}</button></div>
      </form>

      <section className="two">
        <div className="card">
          <h3>Backups</h3>
          <p className="small muted">Everything is saved in your database as you go. A backup file is an extra copy you can keep in Google Drive.</p>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" onClick={() => downloadFile(`wedding-planner-backup-${isoDate(new Date())}.json`, JSON.stringify(toBackup(data), null, 1), "application/json")}>Download backup</button>
            <button className="btn secondary" onClick={() => file.current?.click()}>Restore a backup</button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={pickFile} />
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>Backups from the first version of the planner work here too.</p>
        </div>
        <div className="card">
          <h3>Signing in</h3>
          <p className="small muted">The password is set in Vercel as APP_PASSWORD. Changing it there signs everyone out.</p>
          <p className="small muted" style={{ marginTop: 12 }}>Who uses this device? It sets the home page greeting and the name on recent changes.</p>
          <div className="chips" style={{ marginTop: 8 }}>
            {(["Bride", "Groom"] as Person[]).map((p) => (
              <button key={p} className="chip" aria-pressed={who === p} onClick={() => setWho(who === p ? "" : p)}>{personName(st, p)}</button>
            ))}
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn secondary" onClick={async () => { await api.logout(); window.location.href = "/login"; }}>Sign out</button>
          </div>
        </div>
      </section>
    </div>
  );
}
