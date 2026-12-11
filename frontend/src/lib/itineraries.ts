/** Shapes returned by the itinerary endpoints (see backend itineraries.service serialize). */

export interface ActivityImage {
  id: string;
  url: string;
}

export interface Activity {
  id: string;
  name: string;
  description?: string;
  time: string | null;
  cost: number | null;
  currency: string | null;
  images: ActivityImage[];
}

export interface Budget {
  id: string;
  category: BudgetCategory;
  amount: number;
  currency: string;
  description?: string;
}

export interface Day {
  id: string;
  dayNumber: number;
  date: string;
  cityId: string;
  cityName: string;
  notes?: string;
  activities: Activity[];
  budgets: Budget[];
  /** ITN-27 (bonus): owner view only */
  bookings?: LinkedBooking[];
}

export interface LinkedBooking {
  id: string;
  type: "flight" | "hotel";
  bookingId: string;
  label: string;
  reference?: string | null;
  status: string;
  amount: number;
  currency: string;
  counts: boolean;
}

export interface TransportCost {
  id: string;
  mode: string;
  fromCityId: string;
  toCityId: string;
  amount: number;
  currency: string;
  dayId: string;
  dayNumber: number | null;
}

export interface CityGroup {
  cityId: string;
  cityName: string;
  startDayNumber: number;
  endDayNumber: number;
  startDayId: string;
  dayCount: number;
  startDate: string;
  endDate: string;
}

export interface Itinerary {
  id: string;
  title: string;
  countries: string[];
  startDate: string;
  endDate: string | null;
  dayCount: number;
  visibility: "Public" | "Private";
  hidden?: boolean;
  author: { id: string; name: string };
  clonedFrom: { itineraryId: string; authorId: string; authorName: string; title: string } | null;
  days: Day[];
  transportCosts: TransportCost[];
  cityGroups: CityGroup[];
}

export interface BudgetSummary {
  currency: string;
  rateDate: string;
  byCategory: Record<string, number>;
  byDay: { dayId: string; total: number }[];
  total: number;
}

export type BudgetCategory = "food" | "accommodation" | "in_city_transport" | "activities";

export const BUDGET_CATEGORIES: { value: BudgetCategory; label: string }[] = [
  { value: "food", label: "Food" },
  { value: "accommodation", label: "Accommodation" },
  { value: "in_city_transport", label: "In-city transport" },
  { value: "activities", label: "Activities" },
];

const LABELS: Record<string, string> = {
  ...Object.fromEntries(BUDGET_CATEGORIES.map((c) => [c.value, c.label])),
  intercity_transport: "Intercity transport",
};

export const categoryLabel = (key: string) => LABELS[key] ?? key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/** Adds whole days to a YYYY-MM-DD date. */
export function addDaysIso(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "12.5" -> 12.5, "" -> null, invalid -> NaN. Money inputs allow at most 2 decimals. */
export function parseAmount(v: string): number | null {
  if (v.trim() === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(v.trim())) return NaN;
  return Number(v);
}
