"use client";
import type { Owner, Person, Settings } from "@/lib/types";
import { useStore } from "./store";

export const brideName = (st: Settings) => st.bride || "Malithi";
export const groomName = (st: Settings) => st.groom || "Timal";

export function personName(st: Settings, p: Owner): string {
  return p === "Bride" ? brideName(st) : p === "Groom" ? groomName(st) : p === "Both" ? "Both" : "";
}

export const ownerOptions = (st: Settings): [string, string][] => [
  ["", "Not set"],
  ["Bride", brideName(st)],
  ["Groom", groomName(st)],
  ["Both", "Both of us"],
];

const ownerClass = (p: Owner) => (p === "Bride" ? "bride" : p === "Groom" ? "groom" : "both");

export function OwnerChip({ owner }: { owner: Owner }) {
  const { data } = useStore();
  if (!owner) return null;
  return <span className={`owner-chip ${ownerClass(owner)}`}><i />{personName(data.settings, owner)}</span>;
}

export function Avatar({ who }: { who: Person }) {
  const { data } = useStore();
  const name = personName(data.settings, who) || "?";
  return <span className={`avatar ${who ? ownerClass(who) : "none"}`} aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>;
}

/** Which of the two of you is using this device (kept on the device only). */
const KEY = "planner-who";
export function readWho(): Person {
  try {
    const v = localStorage.getItem(KEY);
    return v === "Bride" || v === "Groom" ? v : "";
  } catch {
    return "";
  }
}
export function writeWho(p: Person) {
  try {
    if (p) localStorage.setItem(KEY, p);
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: fine, we just won't remember */
  }
}
