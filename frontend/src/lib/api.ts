/**
 * The ONLY way to call the backend from the frontend.
 *
 *   const posts = await api.get<Paginated<Post>>("/posts", { page: 1, tag: "egypt" });
 *   await api.post("/posts/123/like");
 *   await api.patch("/users/me", { name: "Sara" });
 *
 * - Paths start after /api (so "/posts", not "/api/posts").
 * - Cookies are sent automatically (credentials: "include").
 * - On 401 it silently refreshes the session once and retries.
 * - Errors are thrown as ApiError with the backend's message and field errors.
 */

export interface FieldError {
  field: string;
  messages: string[];
}

export class ApiError extends Error {
  status: number;
  code?: string;
  errors?: FieldError[];

  constructor(status: number, message: string, code?: string, errors?: FieldError[]) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors;
  }

  /** First error message for one form field, or undefined. */
  fieldError(field: string) {
    return this.errors?.find((e) => e.field === field)?.messages?.[0];
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

function buildUrl(path: string, query?: Query) {
  const url = `/api${path.startsWith("/") ? path : `/${path}`}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

let refreshing: Promise<boolean> | null = null;

/** Called when the session is gone for good (refresh failed). The AuthProvider listens to it. */
export const SESSION_EXPIRED_EVENT = "travel:session-expired";

async function refreshSession(): Promise<boolean> {
  if (!refreshing) {
    refreshing = fetch("/api/auth/refresh", { method: "POST", credentials: "include" })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        setTimeout(() => (refreshing = null), 0);
      });
  }
  return refreshing;
}

async function toApiError(res: Response): Promise<ApiError> {
  let body: { message?: string; code?: string; errors?: unknown } = {};
  try {
    body = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  const errors = Array.isArray(body.errors)
    ? (body.errors as unknown[]).map((e) =>
        typeof e === "string" ? { field: "", messages: [e] } : (e as FieldError),
      )
    : undefined;
  return new ApiError(res.status, body.message || res.statusText || "Something went wrong", body.code, errors);
}

async function request<T>(method: string, path: string, body?: unknown, query?: Query, retried = false): Promise<T> {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const res = await fetch(buildUrl(path, query), {
    method,
    credentials: "include",
    headers: body !== undefined && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
  });

  const isAuthCall = path.startsWith("/auth/login") || path.startsWith("/auth/refresh") || path.startsWith("/auth/register");
  if (res.status === 401 && !retried && !isAuthCall) {
    if (await refreshSession()) return request<T>(method, path, body, query, true);
    if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }

  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;

  const type = res.headers.get("content-type") ?? "";
  if (type.includes("application/json")) return (await res.json()) as T;
  return (await res.blob()) as T;
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>("GET", path, undefined, query),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  del: <T>(path: string) => request<T>("DELETE", path),
};

/** Human-readable message for any thrown error. */
export function errorMessage(err: unknown) {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Something went wrong";
}
