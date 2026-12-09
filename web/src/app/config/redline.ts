import { parsePersistentOrigin, parseRedlineOrigin } from "@/services/auth/origin";

/** Synthetic integration exists only on the Vite dev server (`vite --mode synthetic`), never in a build. */
export const SYNTHETIC = import.meta.env.DEV && import.meta.env.MODE === "synthetic";

/**
 * Persistent development: only a build made with the explicit mode `persistent-dev`. A default or deployment build
 * (`vite build`, mode "production") can never have it. The origins are then fixed (see parsePersistentOrigin).
 */
export const PERSISTENT_DEV = import.meta.env.MODE === "persistent-dev";

/** Customer authentication and account pages are wired only in one of the two explicit non-default modes. */
export const AUTH_ENABLED = SYNTHETIC || PERSISTENT_DEV;

/** Null outside those modes, or when the configured origin is missing or invalid: auth then fails closed. */
export const REDLINE_ORIGIN = SYNTHETIC
  ? parseRedlineOrigin(import.meta.env.VITE_REDLINE_API_URL, window.location.origin)
  : PERSISTENT_DEV
    ? parsePersistentOrigin(import.meta.env.VITE_REDLINE_API_URL, window.location.origin)
    : null;
