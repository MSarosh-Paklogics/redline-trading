/** Synthetic integration only: both origins must be the launcher's printed HTTPS names on the same port. */
export function parseRedlineOrigin(value: unknown, appOrigin: string): string | null {
  const match = typeof value === "string" ? /^https:\/\/api\.redline\.test:([1-9]\d{0,4})$/.exec(value) : null;
  if (!match || Number(match[1]) > 65535) return null;
  return appOrigin === `https://app.redline.test:${match[1]}` ? match[0] : null;
}

/**
 * Persistent development only: exactly one of these API/app pairs, no other host, port or scheme, and never a mix
 * (an API origin from one pair next to the app origin of the other is refused).
 */
export const PERSISTENT_PAIRS: readonly (readonly [api: string, app: string])[] = [
  ["https://api.redline.test:8443", "https://app.redline.test:8443"],
  ["http://localhost:5000", "http://localhost:5173"],
];
export function parsePersistentOrigin(value: unknown, appOrigin: string): string | null {
  return PERSISTENT_PAIRS.find(([api, app]) => value === api && appOrigin === app)?.[0] ?? null;
}
