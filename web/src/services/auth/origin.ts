/** Synthetic integration only: both origins must be the launcher's printed HTTPS names on the same port. */
export function parseRedlineOrigin(value: unknown, appOrigin: string): string | null {
  const match = typeof value === "string" ? /^https:\/\/api\.redline\.test:([1-9]\d{0,4})$/.exec(value) : null;
  if (!match || Number(match[1]) > 65535) return null;
  return appOrigin === `https://app.redline.test:${match[1]}` ? match[0] : null;
}

/** Persistent development only: exactly this API origin next to exactly this app origin, no other host or port. */
export const PERSISTENT_API_ORIGIN = "https://api.redline.test:8443";
export const PERSISTENT_APP_ORIGIN = "https://app.redline.test:8443";
export function parsePersistentOrigin(value: unknown, appOrigin: string): string | null {
  return value === PERSISTENT_API_ORIGIN && appOrigin === PERSISTENT_APP_ORIGIN ? PERSISTENT_API_ORIGIN : null;
}
