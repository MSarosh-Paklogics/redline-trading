import { RedlineError } from "./client";
import { StaleSessionError, type Notice } from "./session";

export function errorMessage(error: unknown): string {
  if (error instanceof StaleSessionError) return "Your account changed in another tab. Nothing was sent; review and try again.";
  if (!(error instanceof RedlineError)) return "Something went wrong. Please try again.";
  const wait = error.retryAfter ? ` Wait ${error.retryAfter} seconds.` : "";
  const ref = error.requestId ? ` (request ${error.requestId})` : "";
  const text =
    error.code === "INVALID_OR_EXPIRED_TOKEN" ? "That token or code expired or was refused. Start again."
    : error.code === "REAUTHENTICATION_FAILED" ? "The current password or code was not accepted."
    : error.status === 400 ? "Check what you entered and try again."
    : error.status === 401 ? "Sign-in refused. Check your details."
    : error.status === 403 ? "Request not allowed."
    : error.status === 404 ? "That item no longer exists."
    : error.status === 409 ? "This account has reached its session limit. Sign out on another device first."
    : error.status === 429 ? `Too many attempts.${wait}`
    : error.status === 503 ? `The service is unavailable.${wait}`
    : "No confirmed answer from the account service. Check the connection, then try again.";
  return text + ref;
}

export const NOTICE_TEXT: Record<Exclude<Notice, null>, string> = {
  "session-ended": "Your session ended. Sign in again.",
  "outcome-unknown": "A session request had no confirmed result. Sign in again.",
  reauthenticate: "For your security every session was ended. Sign in again.",
  "logout-unconfirmed": "Signed out in this browser, but the server did not confirm it. Sign in and use sign out everywhere if this matters.",
};
