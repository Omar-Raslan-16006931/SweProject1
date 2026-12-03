/** Types and helpers shared by the flight pages. Shapes match the backend responses. */

export type CabinClass = "Economy" | "Premium Economy" | "Business" | "First";
export const CABIN_CLASSES: CabinClass[] = ["Economy", "Premium Economy", "Business", "First"];

export interface Airport {
  _id: string;
  name: string;
  cityId: string;
  countryCode: string;
  timeZone: string;
}

export interface Cabin {
  id: string;
  class: CabinClass;
  price: number;
  seats: number;
  seatsRemaining: number;
  freeBags: number;
  maxBagWeightKg: number;
  totalFareForPassengers?: number;
}

export interface FlightEnd {
  airport: string;
  name: string;
  cityId: string;
  countryCode: string;
  timeZone: string;
  /** Local wall-clock time at that airport, "yyyy-MM-ddTHH:mm" (no zone). */
  localTime: string;
  utc: string;
}

export interface Flight {
  id: string;
  flightNumber: string;
  status: string;
  airline: { id: string; name: string; code: string; logoUrl: string | null } | null;
  departure: FlightEnd;
  arrival: FlightEnd;
  durationMinutes: number;
  cabins: Cabin[];
  lowestPrice?: number;
}

export interface CancellationTier {
  daysBefore: number;
  refundPercent: number;
}

export interface FlightDetails extends Flight {
  baggagePolicy: { extraBagPrice: number | null; maxExtraBags: number } | null;
  cancellationPolicy: CancellationTier[];
  bookable: boolean;
}

export interface PassengerCounts {
  adults: number;
  children: number;
  infants: number;
}

/** Platform currency: all bookings are priced and paid in USD (PAY-04). */
export const PLATFORM_CURRENCY = "USD";

/** "08:40" from "2026-12-12T08:40" without any timezone conversion (times are already local to the airport). */
export function clock(localIso: string) {
  return localIso.slice(11, 16);
}

/** "Fri 12 Dec" from "2026-12-12T08:40" (local date at the airport). */
export function localDay(localIso: string) {
  const [y, m, d] = localIso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** Days between two local dates, for "+1" next-day arrivals. */
export function dayShift(fromLocal: string, toLocal: string) {
  const a = Date.UTC(...(fromLocal.slice(0, 10).split("-").map(Number) as [number, number, number]));
  const b = Date.UTC(...(toLocal.slice(0, 10).split("-").map(Number) as [number, number, number]));
  return Math.round((b - a) / 86400000);
}

/** "3h 20m" */
export function duration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h${m ? ` ${m}m` : ""}` : `${m}m`;
}

/** Read passenger counts from URL search params with safe defaults. */
export function readCounts(params: URLSearchParams): PassengerCounts {
  const n = (k: string, d: number) => Math.max(0, Math.min(9, Number(params.get(k) ?? d) || 0));
  return { adults: Math.max(1, n("adults", 1)), children: n("children", 0), infants: n("infants", 0) };
}

/**
 * Readable cancellation tier, given the full list sorted by daysBefore descending:
 * "30+ days before: 100% refund", "7 to 29 days before: 50% refund", "Under 7 days: no refund".
 */
export function tierLabel(t: CancellationTier, i: number, list: CancellationTier[]) {
  const refund = t.refundPercent ? `${t.refundPercent}% refund` : "no refund";
  const upper = i > 0 ? list[i - 1].daysBefore - 1 : null;
  if (t.daysBefore === 0) return `${upper !== null ? `Under ${upper + 1} days` : "Any time"} before: ${refund}`;
  if (upper === null) return `${t.daysBefore}+ days before: ${refund}`;
  return `${t.daysBefore} to ${upper} days before: ${refund}`;
}

/** All tiers on one line, or "no refund" when the provider has none. */
export function tiersText(list: CancellationTier[]) {
  return list.length ? list.map(tierLabel).join(" · ") : "no refund";
}
