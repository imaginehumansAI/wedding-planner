"use client";
import { useCallback, useEffect, useState } from "react";
import type { CollectionName, Person, PlannerData, RowOf, Settings } from "@/lib/types";
import { describeRemove, describeSave, describeSettings } from "@/lib/activity";
import { readWho, writeWho } from "./people";
import { api } from "./api";
import { StoreContext, type Store, type ViewKey } from "./store";
import { ConfirmDialog, FormDialog, type FormSpec } from "./FormDialog";
import { IconCheck, IconClock, IconGuests, IconHome, IconMore, IconSettings, IconTable, IconWallet } from "./icons";
import Assistant from "./Assistant";
import Home from "./views/Home";
import Budget from "./views/Budget";
import Guests from "./views/Guests";
import Seating from "./views/Seating";
import Checklist from "./views/Checklist";
import Schedule from "./views/Schedule";
import SettingsView from "./views/SettingsView";

const VIEWS: { key: ViewKey; label: string; short: string; icon: () => React.ReactElement; mobile: boolean }[] = [
  { key: "home", label: "Home", short: "Home", icon: IconHome, mobile: true },
  { key: "budget", label: "Budget", short: "Budget", icon: IconWallet, mobile: true },
  { key: "guests", label: "Guests", short: "Guests", icon: IconGuests, mobile: true },
  { key: "seating", label: "Seating", short: "Seating", icon: IconTable, mobile: true },
  { key: "checklist", label: "Checklist", short: "Checklist", icon: IconCheck, mobile: false },
  { key: "day", label: "Wedding day", short: "Wedding day", icon: IconClock, mobile: false },
  { key: "settings", label: "Settings", short: "Settings", icon: IconSettings, mobile: false },
];

type ConfirmOpts = Parameters<Store["confirm"]>[0];

export default function Planner() {
  const [data, setData] = useState<PlannerData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [view, setView] = useState<ViewKey>("home");
  const [moreOpen, setMoreOpen] = useState(false);
  // Read on first render: the planner shows "Opening…" until data loads, so server and browser markup still match.
  const [who, setWhoState] = useState<Person>(() => (typeof window === "undefined" ? "" : readWho()));
  const setWho = useCallback((p: Person) => {
    writeWho(p);
    setWhoState(p);
  }, []);
  const [saving, setSaving] = useState(0);
  const [form, setForm] = useState<FormSpec | null>(null);
  const [confirm, setConfirm] = useState<ConfirmOpts | null>(null);
  const [toastMsg, setToastMsg] = useState<{ msg: string; action?: { label: string; run: () => void } } | null>(null);
  const toast = useCallback((msg: string, action?: { label: string; run: () => void }) => setToastMsg({ msg, action }), []);
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), toastMsg.action ? 6000 : 3500);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const refresh = useCallback(
    () =>
      api.load().then(
        (d) => {
          setData(d);
          setLoadError("");
        },
        (e) => setLoadError(e instanceof Error ? e.message : "Couldn't load the planner."),
      ),
    [],
  );

  useEffect(() => {
    api.load().then(setData, (e) => setLoadError(e instanceof Error ? e.message : "Couldn't load the planner."));
    // Pick up changes the other person made.
    const onFocus = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
  }, [refresh]);

  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.slice(1) as ViewKey;
      if (VIEWS.some((v) => v.key === h)) setView(h);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const go = useCallback((v: ViewKey) => {
    setView(v);
    history.replaceState(null, "", v === "home" ? "/" : `#${v}`);
    window.scrollTo({ top: 0 });
  }, []);

  const track = useCallback(async <T,>(p: Promise<T>): Promise<T> => {
    setSaving((n) => n + 1);
    try {
      return await p;
    } finally {
      setSaving((n) => n - 1);
    }
  }, []);

  const store: Store | null = (() => {
    if (!data) return null;
    const upsertLocal = <C extends CollectionName>(c: C, rows: RowOf<C>[]) =>
      setData((d) => {
        if (!d) return d;
        const list = [...(d[c] as RowOf<C>[])];
        for (const r of rows) {
          const i = list.findIndex((x) => x.id === r.id);
          if (i >= 0) list[i] = r;
          else list.push(r);
        }
        return { ...d, [c]: list };
      });

    // Add a line to "Recent changes". Best effort: a failed log never undoes or blocks a save.
    const log = (text: string) => {
      if (!text) return;
      api.activity(who, text).then(
        (a) => setData((d) => (d ? { ...d, activity: [a, ...d.activity].slice(0, 20) } : d)),
        () => {},
      );
    };

    const s: Store = {
      data,
      go,
      who,
      setWho,
      toast,
      openForm: setForm,
      confirm: setConfirm,
      replaceAll: setData,
      async save(c, rowOrRows) {
        const rows = Array.isArray(rowOrRows) ? rowOrRows : [rowOrRows];
        upsertLocal(c, rows);
        try {
          const saved = await track(api.save<RowOf<typeof c>>(c, rows));
          upsertLocal(c, saved);
          log(describeSave(c, rows, data));
        } catch (e) {
          toast(e instanceof Error ? e.message : "That didn't save.");
          refresh();
          throw e;
        }
      },
      async remove(c, id, label) {
        const old = (data[c] as { id: string }[]).find((x) => x.id === id) as RowOf<typeof c> | undefined;
        const seatedHere = c === "tables" ? data.guests.filter((g) => g.tableId === id) : [];
        setData((d) => {
          if (!d) return d;
          const next = { ...d, [c]: (d[c] as { id: string }[]).filter((x) => x.id !== id) };
          if (c === "tables") next.guests = d.guests.map((g) => (g.tableId === id ? { ...g, tableId: null } : g));
          return next;
        });
        try {
          await track(api.remove(c, id));
          log(describeRemove(c, old));
          if (old)
            toast(`${label ?? "Item"} deleted`, {
              label: "Undo",
              run: async () => {
                await s.save(c, old);
                if (seatedHere.length) await s.save("guests", seatedHere);
              },
            });
        } catch (e) {
          toast(e instanceof Error ? e.message : "That didn't delete.");
          refresh();
        }
      },
      async saveSettings(patch) {
        const next: Settings = { ...data.settings, ...patch };
        setData((d) => (d ? { ...d, settings: next } : d));
        try {
          const saved = await track(api.settings(next));
          setData((d) => (d ? { ...d, settings: saved } : d));
          log(describeSettings(data.settings, saved));
        } catch (e) {
          toast(e instanceof Error ? e.message : "That didn't save.");
          refresh();
          throw e;
        }
      },
    };
    return s;
  })();

  if (!store) {
    return (
      <main className="login">
        <div className="stack" style={{ textAlign: "center" }}>
          <p className="quote">Malithi &amp; Timal</p>
          {loadError ? (
            <>
              <p role="alert">{loadError}</p>
              <button className="btn" onClick={refresh}>Try again</button>
            </>
          ) : (
            <p className="muted">Opening your planner…</p>
          )}
        </div>
      </main>
    );
  }

  const View = { home: Home, budget: Budget, guests: Guests, seating: Seating, checklist: Checklist, day: Schedule, settings: SettingsView }[view];

  return (
    <StoreContext.Provider value={store}>
      <div className={`shell${view === "home" ? " on-home" : ""}`}>
        <header className="topbar">
          <div className="wrap">
            <button className="brand" style={{ background: "none", border: 0, cursor: "pointer" }} onClick={() => go("home")}>
              M&amp;T
            </button>
            <nav className="nav-desktop" aria-label="Sections">
              {VIEWS.map((v) => (
                <button key={v.key} className="nav-link" aria-current={view === v.key ? "page" : undefined} onClick={() => go(v.key)}>
                  {v.label}
                </button>
              ))}
            </nav>
            <span className="status" role="status">{saving ? "Saving…" : "All changes saved"}</span>
          </div>
        </header>
        <main className="wrap">
          <View />
        </main>
        <nav className="nav-mobile" aria-label="Sections">
          {VIEWS.filter((v) => v.mobile).map((v) => (
            <button key={v.key} aria-current={view === v.key ? "page" : undefined} onClick={() => go(v.key)}>
              <v.icon />
              {v.short}
            </button>
          ))}
          <button aria-current={moreOpen || VIEWS.some((v) => !v.mobile && v.key === view) ? "page" : undefined} aria-expanded={moreOpen} onClick={() => setMoreOpen((o) => !o)}>
            <IconMore />
            More
          </button>
        </nav>
        {moreOpen && (
          <>
            <div className="more-scrim" onClick={() => setMoreOpen(false)} />
            <div className="more-menu" role="menu" aria-label="More sections">
              {VIEWS.filter((v) => !v.mobile).map((v) => (
                <button key={v.key} role="menuitem" aria-current={view === v.key ? "page" : undefined} onClick={() => { setMoreOpen(false); go(v.key); }}>
                  <v.icon />
                  {v.label}
                </button>
              ))}
            </div>
          </>
        )}
        <Assistant />
      </div>
      {form && <FormDialog key={form.title} spec={form} onClose={() => setForm(null)} />}
      {confirm && <ConfirmDialog {...confirm} onClose={() => setConfirm(null)} />}
      {toastMsg && (
        <div className="toast" role="status">
          <span>{toastMsg.msg}</span>
          {toastMsg.action && (
            <button onClick={() => { toastMsg.action!.run(); setToastMsg(null); }}>{toastMsg.action.label}</button>
          )}
        </div>
      )}
    </StoreContext.Provider>
  );
}
