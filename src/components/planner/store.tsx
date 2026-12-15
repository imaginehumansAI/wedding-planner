"use client";
import { createContext, useContext } from "react";
import type { CollectionName, Person, PlannerData, RowOf, Settings } from "@/lib/types";
import type { FormSpec } from "./FormDialog";

export interface Store {
  data: PlannerData;
  save: <C extends CollectionName>(c: C, rows: RowOf<C> | RowOf<C>[]) => Promise<void>;
  remove: <C extends CollectionName>(c: C, id: string, label?: string) => Promise<void>;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  replaceAll: (d: PlannerData) => void;
  openForm: (spec: FormSpec) => void;
  confirm: (opts: { title: string; body: string; confirmLabel: string; danger?: boolean; onConfirm: () => void }) => void;
  toast: (msg: string, action?: { label: string; run: () => void }) => void;
  go: (view: ViewKey) => void;
  /** Who is using this device, for the greeting and the change log. */
  who: Person;
  setWho: (p: Person) => void;
}

export type ViewKey = "home" | "budget" | "guests" | "seating" | "checklist" | "day" | "settings";

export const StoreContext = createContext<Store | null>(null);
export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error("StoreContext missing");
  return s;
}

export const newId = () => crypto.randomUUID();
