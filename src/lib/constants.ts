import type { PhaseKey, SectionKey, Settings } from "./types";

export const DEFAULT_CATEGORIES = [
  "Planner/Coordinator", "Entertainment", "Beauty and Health", "Cake", "Catering",
  "Ceremony Music", "Dress and Attire - Bride", "Suit - Groom", "Favors and Gifts",
  "Flowers & Decoration", "Invitations", "Jewelry", "Officiant", "Photography",
  "Videography", "Transportation", "Host", "Hair and Makeup", "Venue",
  "Food and Beverage", "Others",
];
export const DEFAULT_MEALS = ["Fish", "Chicken", "Beef", "Pork", "Vegetarian"];
export const DEFAULT_DIETS = ["None", "Gluten Free", "Nuts Free", "Vegetarian", "No Dairy"];
export const SIDES = ["Bride", "Groom", "Both"] as const;
export const CURRENCIES = ["A$", "$", "£", "€", "¥", "₹", "Rs", "NZ$", "S$", "RM", "Rp", "₱"];

/** Checklist phases and how many days before the wedding each one starts (for suggested due dates). */
export const PHASES: { key: PhaseKey; label: string; daysBefore: number }[] = [
  { key: "p24", label: "24 months before", daysBefore: 730 },
  { key: "p10", label: "10-11 months before", daysBefore: 320 },
  { key: "p8", label: "8-9 months before", daysBefore: 255 },
  { key: "p6", label: "6-7 months before", daysBefore: 195 },
  { key: "p3", label: "3-5 months before", daysBefore: 120 },
  { key: "p1", label: "1-2 months before", daysBefore: 45 },
  { key: "w3", label: "3-4 weeks before", daysBefore: 25 },
  { key: "w1", label: "1-2 weeks before", daysBefore: 10 },
];
export const PHASE_KEYS = PHASES.map((p) => p.key);
export const phaseLabel = (k: string) => PHASES.find((p) => p.key === k)?.label ?? "";

export const SECTIONS: { key: SectionKey; label: string }[] = [
  { key: "pre", label: "Pre-ceremony" },
  { key: "cer", label: "Ceremony" },
  { key: "rec", label: "Reception" },
];

export const DEFAULT_SETTINGS: Settings = {
  title: "Malithi & Timal",
  bride: "Malithi",
  groom: "Timal",
  weddingDate: null,
  venue: "",
  currency: "A$",
  budget: 0,
  categories: DEFAULT_CATEGORIES,
  meals: DEFAULT_MEALS,
  diets: DEFAULT_DIETS,
};

export const SUGGESTED_TASKS: Record<PhaseKey, string[]> = {
  p24: ["Agree on an overall budget", "Draft the first guest list", "Choose a wedding date", "Research and visit venues", "Book the venue", "Decide whether to hire a planner"],
  p10: ["Book the photographer", "Book the videographer", "Book the caterer", "Choose the wedding party", "Book the celebrant or officiant", "Set up a wedding website"],
  p8: ["Shop for the wedding dress", "Book entertainment (band or DJ)", "Book the florist", "Send save-the-dates", "Book hair and makeup"],
  p6: ["Book a cake tasting", "Book transport", "Plan the honeymoon", "Set up a gift registry", "Order the groom's suit"],
  p3: ["Order invitations", "Finalise the menu", "Buy wedding rings", "Book rehearsal dinner venue", "Schedule dress fittings"],
  p1: ["Send invitations", "Lodge the Notice of Intended Marriage (at least one month before)", "Write vows", "Final venue walkthrough", "Buy favours and gifts"],
  w3: ["Follow up on missing RSVPs", "Finalise the seating chart", "Confirm every vendor booking", "Final dress fitting", "Give final numbers to the caterer"],
  w1: ["Send the day-of schedule to vendors", "Pay final vendor balances", "Pack for the honeymoon", "Prepare envelopes and tips", "Break in wedding shoes"],
};

export const SAMPLE_DAY: Record<SectionKey, [string, string][]> = {
  pre: [["08:00", "Hair and makeup begins"], ["11:00", "Photographer arrives"], ["13:00", "Getting dressed"], ["14:00", "Travel to the ceremony"]],
  cer: [["14:30", "Guests arrive and are seated"], ["15:00", "Ceremony begins"], ["15:30", "Signing and confetti"], ["15:45", "Family photos"]],
  rec: [["17:30", "Drinks and canapés"], ["18:30", "Grand entrance"], ["19:00", "Dinner is served"], ["20:00", "Speeches"], ["20:30", "Cake cutting"], ["20:45", "First dance"], ["23:00", "Farewell"]],
};
