export type Side = "" | "Bride" | "Groom" | "Both";
export type Rsvp = "" | "Yes" | "No";
/** Who is using the app on this device, and who looks after a task. Names come from settings. */
export type Person = "" | "Bride" | "Groom";
export type Owner = "" | "Bride" | "Groom" | "Both";
export type PhaseKey = "p24" | "p10" | "p8" | "p6" | "p3" | "p1" | "w3" | "w1";
export type SectionKey = "pre" | "cer" | "rec";

export interface Settings {
  title: string;
  bride: string;
  groom: string;
  weddingDate: string | null; // YYYY-MM-DD
  venue: string;
  currency: string;
  budget: number;
  categories: string[];
  meals: string[];
  diets: string[];
}

export interface Expense {
  id: string;
  description: string;
  category: string;
  due: string | null;
  planned: number | null;
  actual: number | null;
  paid: number | null;
  vendor: string;
  phone: string;
  address: string;
  notes: string;
  createdAt?: string;
}

export interface Guest {
  id: string;
  name: string;
  group: string; // family or friend group, e.g. "Perera family"
  side: Side;
  children: number;
  tableId: string | null;
  rsvp: Rsvp;
  meal: string;
  diet: string;
  email: string;
  phone: string;
  address: string;
  state: string;
  country: string;
  zip: string;
  saveTheDate: boolean;
  inviteSent: boolean;
  notes: string;
  createdAt?: string;
}

export interface SeatingTable {
  id: string;
  name: string;
  capacity: number | null;
  sortOrder: number;
  notes: string;
}

export interface Task {
  id: string;
  text: string;
  phase: PhaseKey;
  due: string | null;
  done: boolean;
  owner: Owner;
  createdAt?: string;
}

export interface Activity {
  id: string;
  who: Person;
  text: string;
  createdAt: string;
}

export interface DayEvent {
  id: string;
  section: SectionKey;
  time: string; // HH:MM
  event: string;
  notes: string;
}

export interface PlannerData {
  settings: Settings;
  expenses: Expense[];
  guests: Guest[];
  tables: SeatingTable[];
  tasks: Task[];
  events: DayEvent[];
  activity: Activity[];
}

export type CollectionName = "expenses" | "guests" | "tables" | "tasks" | "events";
export type RowOf<C extends CollectionName> = C extends "expenses"
  ? Expense
  : C extends "guests"
    ? Guest
    : C extends "tables"
      ? SeatingTable
      : C extends "tasks"
        ? Task
        : DayEvent;
