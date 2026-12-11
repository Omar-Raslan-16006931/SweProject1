/** Types and helpers shared by the hotel pages. Shapes match the backend responses. */

export interface City {
  _id: string;
  name: string;
  countryCode: string;
}

export interface HotelResult {
  id: string;
  name: string;
  address: string;
  cityId: string;
  countryCode: string;
  starClass: number | null;
  amenities: string[];
  photo: string | null;
  averageRating: number | null;
  ratingsCount: number;
  /** Cheapest qualifying room, per night, in the platform currency. */
  pricePerNight: number;
  freeRooms: number;
  nights: number;
}

export interface Hotel {
  id: string;
  name: string;
  address: string;
  cityId: string;
  countryCode: string;
  description?: string;
  photos: { id: string; url: string }[];
  starClass: number | null;
  amenities: string[];
  checkInTime: string;
  checkOutTime: string;
  cancellationPolicy: { daysBefore: number; refundPercent: number }[];
  active: boolean;
  averageRating: number | null;
  ratingsCount: number;
}

export interface FreeRoom {
  id: string;
  number: string;
  type: string;
  beds: number;
  maxOccupancy: number;
  pricePerNight: number;
  nights: number;
  totalStayPrice: number;
}

/** yyyy-mm-dd for today + n days (local). */
export function isoDay(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function utc(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Nights between two yyyy-mm-dd dates (0 if invalid). */
export function nightsBetween(checkIn: string, checkOut: string) {
  if (!checkIn || !checkOut) return 0;
  return Math.max(0, Math.round((utc(checkOut) - utc(checkIn)) / 86400000));
}
