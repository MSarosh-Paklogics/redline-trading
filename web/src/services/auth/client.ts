/*
 * Redline account transport. Separate from the Frye apiClient on purpose: this one carries credentials, so it
 * takes only a validated origin plus the fixed paths below, and refuses every redirect.
 */
export type AuthPath =
  | "/api/v1/auth/login"
  | "/api/v1/auth/mfa/verify"
  | "/api/v1/auth/refresh"
  | "/api/v1/auth/logout"
  | "/api/v1/auth/logout-all"
  | "/api/v1/auth/me"
  | "/api/v1/auth/sessions"
  | `/api/v1/auth/sessions/${string}`
  | "/api/v1/auth/mfa/recover"
  | "/api/v1/auth/mfa/enroll/start"
  | "/api/v1/auth/mfa/enroll/confirm"
  | "/api/v1/auth/mfa/enroll/cancel"
  | "/api/v1/auth/password/change"
  | "/api/v1/auth/password/forgot"
  | "/api/v1/auth/password/reset"
  | "/api/v1/auth/invitations/accept"
  | "/api/v1/users/me"
  | "/api/v1/users/me/profile"
  | "/api/v1/users/me/preferences";

export class RedlineError extends Error {
  status: number;
  code: string;
  requestId: string | undefined;
  retryAfter: number | undefined;
  /** status 0: no usable response, so the server may or may not have acted. */
  constructor(status: number, code: string, requestId?: string, retryAfter?: number) {
    super(code);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.retryAfter = retryAfter;
  }
}

export interface CallOptions { method: "GET" | "POST" | "PATCH" | "DELETE"; token?: string | undefined; body?: object }
export type Call = (path: AuthPath, options: CallOptions) => Promise<unknown>;

export function createCall(origin: string, fetchImpl: typeof fetch = (i, o) => fetch(i, o)): Call {
  return async (path, { method, token, body }) => {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (method !== "GET") {
      headers["Content-Type"] = "application/json";
      headers["X-Redline-CSRF"] = "1";
    }
    let response: Response;
    let payload: { success?: unknown; data?: unknown; requestId?: string; error?: { code?: string } } | null = null;
    try {
      response = await fetchImpl(`${origin}${path}`, {
        method,
        headers,
        ...(method === "GET" ? {} : { body: JSON.stringify(body ?? {}) }),
        credentials: "include",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(20_000), // a stalled backend answers 503 after about 15 s
      });
      if (response.status === 204) return undefined;
      payload = await response.json();
    } catch {
      throw new RedlineError(0, "NETWORK");
    }
    if (response.ok && payload?.success === true) return payload.data;
    const retryAfter = Number(response.headers.get("Retry-After")) || undefined;
    // an unreadable 2xx is as unknown as no answer
    throw new RedlineError(response.ok ? 0 : response.status, payload?.error?.code ?? "UNKNOWN", payload?.requestId, retryAfter);
  };
}
