import { ROUTES } from "@/shared/constants/routes";

/** Only known in-app routes; anything else (including absolute or protocol-relative URLs) goes to the overview. */
export function returnPath(from: unknown): string {
  const known: string[] = Object.values(ROUTES).filter((r) => r !== ROUTES.ROOT);
  return typeof from === "string" && (known.includes(from) || from === "/account") ? from : ROUTES.OVERVIEW;
}
