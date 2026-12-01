/** US market state by the New York clock. Exchange holidays and early closes are not checked. */
export interface MarketSession {
  /** NYSE cash session 9:30–16:00 ET, Mon–Fri. */
  open: boolean;
  label: string;
  /** CME ES futures: Sun 18:00 → Fri 17:00 ET, with the daily 17:00–18:00 break. */
  futuresOpen: boolean;
}

export function marketSession(now = new Date()): MarketSession {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const day = String(parts.weekday);
  const mins = (Number(parts.hour) % 24) * 60 + Number(parts.minute);
  const weekday = !["Sat", "Sun"].includes(day);
  const open = weekday && mins >= 570 && mins < 960;
  const inBreak = mins >= 1020 && mins < 1080;
  const futuresOpen = day === "Sat" ? false : day === "Sun" ? mins >= 1080 : day === "Fri" ? mins < 1020 : !inBreak;
  const label = open ? "Market open" : weekday && mins >= 240 && mins < 570 ? "Pre-market" : weekday && mins >= 960 && mins < 1200 ? "After-hours" : "Market closed";
  return { open, label, futuresOpen };
}
