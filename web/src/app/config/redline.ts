import { parseRedlineOrigin } from "@/services/auth/origin";

/** Synthetic integration exists only on the Vite dev server (`vite --mode synthetic`), never in a build. */
export const SYNTHETIC = import.meta.env.DEV && import.meta.env.MODE === "synthetic";

/** Null outside synthetic mode, or when the configured origin is missing or invalid: auth then fails closed. */
export const REDLINE_ORIGIN = SYNTHETIC
  ? parseRedlineOrigin(import.meta.env.VITE_REDLINE_API_URL, window.location.origin)
  : null;
