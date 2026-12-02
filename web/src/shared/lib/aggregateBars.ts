import type { Bar, Timeframe } from "@/shared/types/market";

/*
 * 2h / 3h / Weekly / Monthly candles for the chart, built from real backend candles (the backend serves only
 * 1m-4h and daily). Same rule as TradingView: first open, highest high, lowest low, last close, summed volume;
 * the candle is stamped with its first bar's time. Display of price only — no engine value is involved.
 * Intraday buckets start at the session open: 18:00 New York for futures (CME Globex), 09:30 for other symbols.
 */
const NY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function ny(sec: number) {
  const p = Object.fromEntries(NY.formatToParts(new Date(sec * 1000)).map((x) => [x.type, x.value]));
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), min: Number(p.hour) * 60 + Number(p.minute) };
}
const dayKey = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / 86_400_000; // days since epoch for a calendar date

function bucketOf(sec: number, tf: Timeframe, futures: boolean): string {
  if (tf === "2h" || tf === "3h") {
    const period = tf === "2h" ? 120 : 180, open = futures ? 18 * 60 : 9 * 60 + 30;
    const t = ny(sec);
    // minutes since the session open; a futures session that opened yesterday at 18:00 belongs to today's date
    let day = dayKey(t.y, t.m, t.d), mins = t.min - open;
    if (mins < 0) { if (futures) { day -= 1; mins += 1440; } else mins = 0; }
    return `${day}:${Math.floor(mins / period)}`;
  }
  // Daily bars: futures are stamped at the Globex open (previous evening), so +12 h lands on the session date.
  const t = ny(sec + (futures ? 12 * 3600 : 0));
  if (tf === "1M") return `${t.y}-${t.m}`;
  const day = dayKey(t.y, t.m, t.d), weekday = (new Date(day * 86_400_000).getUTCDay() + 6) % 7; // Monday = 0
  return `w${day - weekday}`;
}

/** Builds candles of `tf` from ascending base candles; returns the base candles unchanged for served timeframes. */
export function aggregateBars(bars: Bar[], tf: Timeframe, futures: boolean): Bar[] {
  if (!(tf === "2h" || tf === "3h" || tf === "1W" || tf === "1M")) return bars;
  const out: Bar[] = [];
  let key = "";
  for (const b of bars) {
    const k = bucketOf(b.time, tf, futures), last = out[out.length - 1];
    if (last && k === key) {
      last.high = Math.max(last.high, b.high);
      last.low = Math.min(last.low, b.low);
      last.close = b.close;
      last.volume += b.volume;
    } else {
      out.push({ ...b });
      key = k;
    }
  }
  return out;
}

/** The built candle that a (live) base candle falls into, from the full base series. */
export function lastBucket(bars: Bar[], tf: Timeframe, futures: boolean): Bar | null {
  const built = aggregateBars(bars, tf, futures);
  return built[built.length - 1] ?? null;
}

/**
 * A live stream candle only covers the ticks since the stream connected, so it is merged into the stored candle
 * with the same time instead of replacing it (same rule as live-stream.js): keep the open, widen high / low, take
 * the latest close and the larger volume. A candle with a new time is returned as it is.
 */
export function mergeLive(stored: Bar | undefined, live: Bar): Bar {
  if (!stored || stored.time !== live.time) return live;
  return { time: stored.time, open: stored.open, high: Math.max(stored.high, live.high), low: Math.min(stored.low, live.low), close: live.close, volume: Math.max(stored.volume, live.volume) };
}

/** Upserts a live candle into an ascending series (merging when the time already exists). */
export function upsertLive(series: Bar[], live: Bar): Bar[] {
  const i = series.findIndex((b) => b.time === live.time);
  if (i >= 0) { const out = series.slice(); out[i] = mergeLive(series[i], live); return out; }
  return series.concat(live).sort((a, b) => a.time - b.time);
}
