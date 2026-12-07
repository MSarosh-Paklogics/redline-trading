/** Synthetic integration only: both origins must be the launcher's printed HTTPS names on the same port. */
export function parseRedlineOrigin(value: unknown, appOrigin: string): string | null {
  const match = typeof value === "string" ? /^https:\/\/api\.redline\.test:([1-9]\d{0,4})$/.exec(value) : null;
  if (!match || Number(match[1]) > 65535) return null;
  return appOrigin === `https://app.redline.test:${match[1]}` ? match[0] : null;
}
