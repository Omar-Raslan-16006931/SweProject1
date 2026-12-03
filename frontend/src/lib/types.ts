export type Role = "user" | "admin" | "airline_moderator" | "hotel_moderator";

/** Shape returned by GET /api/auth/me, POST /api/auth/login and GET /api/users/me. */
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: string;
  phone: string | null;
  preferredCurrency: string;
  mustChangePassword: boolean;
  airlineId: string | null;
  hotelId: string | null;
  createdAt: string;
  homePath: string;
}

/** Every paginated list endpoint returns this (page size is fixed by the backend). */
export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
