import { z } from "zod";
import { PHASE_KEYS } from "./constants";

const text = (max = 2000) => z.string().max(max).transform((s) => s.trim());
const dateOrNull = z
  .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal(""), z.null()])
  .transform((v) => (v ? v : null));
const moneyOrNull = z
  .union([z.number(), z.string(), z.null()])
  .transform((v, ctx) => {
    if (v === null || v === "") return null;
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 100_000_000) {
      ctx.addIssue({ code: "custom", message: "Enter an amount of 0 or more" });
      return z.NEVER;
    }
    return Math.round(n * 100) / 100;
  });
const id = z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);

export const settingsSchema = z.object({
  title: text(120),
  bride: text(80),
  groom: text(80),
  weddingDate: dateOrNull,
  venue: text(200),
  currency: text(8),
  budget: z.coerce.number().min(0).max(100_000_000),
  categories: z.array(text(80)).max(60).transform((a) => a.filter(Boolean)),
  meals: z.array(text(60)).max(30).transform((a) => a.filter(Boolean)),
  diets: z.array(text(60)).max(30).transform((a) => a.filter(Boolean)),
});

export const expenseSchema = z.object({
  id: id.optional(),
  description: text(300),
  category: text(80).default(""),
  due: dateOrNull.default(null),
  planned: moneyOrNull.default(null),
  actual: moneyOrNull.default(null),
  paid: moneyOrNull.default(null),
  vendor: text(200).default(""),
  phone: text(60).default(""),
  address: text(300).default(""),
  notes: text(2000).default(""),
});

export const guestSchema = z.object({
  id: id.optional(),
  name: text(200),
  group: text(120).default(""),
  side: z.enum(["", "Bride", "Groom", "Both"]).default(""),
  children: z.coerce.number().int().min(0).max(20).default(0),
  tableId: z.union([id, z.literal(""), z.null()]).transform((v) => v || null).default(null),
  rsvp: z.enum(["", "Yes", "No"]).default(""),
  meal: text(60).default(""),
  diet: text(60).default(""),
  email: text(200).default(""),
  phone: text(60).default(""),
  address: text(300).default(""),
  state: text(80).default(""),
  country: text(80).default("Australia"),
  zip: text(20).default(""),
  saveTheDate: z.boolean().default(false),
  inviteSent: z.boolean().default(false),
  notes: text(2000).default(""),
});

export const tableSchema = z.object({
  id: id.optional(),
  name: text(80),
  capacity: z
    .union([z.number(), z.string(), z.null()])
    .transform((v, ctx) => {
      if (v === null || v === "") return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0 || n > 500) {
        ctx.addIssue({ code: "custom", message: "Capacity must be a whole number" });
        return z.NEVER;
      }
      return n;
    })
    .default(null),
  sortOrder: z.coerce.number().int().default(0),
  notes: text(1000).default(""),
});

export const taskSchema = z.object({
  id: id.optional(),
  text: text(300),
  phase: z.enum(PHASE_KEYS as [string, ...string[]]).default("p24"),
  due: dateOrNull.default(null),
  done: z.boolean().default(false),
  owner: z.enum(["", "Bride", "Groom", "Both"]).default(""),
});

export const activitySchema = z.object({
  who: z.enum(["", "Bride", "Groom"]).default(""),
  text: z.string().trim().min(1).max(300),
});

export const eventSchema = z.object({
  id: id.optional(),
  section: z.enum(["pre", "cer", "rec"]).default("pre"),
  time: z.union([z.string().regex(/^\d{2}:\d{2}$/), z.literal("")]).default(""),
  event: text(300),
  notes: text(2000).default(""),
});

export const collectionSchemas = {
  expenses: expenseSchema,
  guests: guestSchema,
  tables: tableSchema,
  tasks: taskSchema,
  events: eventSchema,
} as const;

export type CollectionKey = keyof typeof collectionSchemas;
export const isCollection = (c: string): c is CollectionKey => c in collectionSchemas;
