"use client";
import type { Activity, CollectionName, Person, PlannerData, Settings } from "@/lib/types";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  if (r.status === 401) {
    window.location.href = "/login";
    throw new Error("Please sign in again.");
  }
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error ?? "That didn't save. Try again in a moment.");
  return body as T;
}

export const api = {
  load: () => call<PlannerData>("/api/data", { cache: "no-store" }),
  save: <T,>(c: CollectionName, rows: Partial<T>[]) =>
    call<{ rows: T[] }>(`/api/items/${c}`, { method: "POST", body: JSON.stringify({ rows }) }).then((b) => b.rows),
  remove: (c: CollectionName, id: string) => call<{ ok: true }>(`/api/items/${c}/${encodeURIComponent(id)}`, { method: "DELETE" }),
  settings: (s: Settings) => call<Settings>("/api/settings", { method: "PUT", body: JSON.stringify(s) }),
  restore: (backup: unknown, mode: "merge" | "replace") =>
    call<{ data: PlannerData; skipped: number }>("/api/import", { method: "POST", body: JSON.stringify({ backup, mode }) }),
  activity: (who: Person, text: string) => call<Activity>("/api/activity", { method: "POST", body: JSON.stringify({ who, text }) }),
  logout: () => fetch("/api/logout", { method: "POST" }),
};
