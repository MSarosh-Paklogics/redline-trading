import { getOhlc, usesFuturesRoute } from "./ohlc.service";

export interface Quote {
  symbol: string;
  last: number | null;
  change: number | null;
  changePct: number | null;
}

const INDEX_READ: Record<string, string> = { SPX: "I:SPX", NDX: "I:NDX", DOW: "I:DJI", VIX: "I:VIX" };
const etDay = (sec: number) => new Date(sec * 1000).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

/**
 * Same rule as the vanilla app's live-quotes.js: last = newest 10m close; previous close = the prior
 * daily bar (futures daily bars are stamped at the Globex open, so the current session is always the
 * last bar; equities may not have today's bar yet). A failed read is null (shown as —), never zero.
 */
async function quoteOf(symbol: string): Promise<Quote> {
  const read = INDEX_READ[symbol] ?? symbol;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const [intraday, daily] = await Promise.all([getOhlc(read, "10m", 1), getOhlc(read, "1D", 3)]);
      const bar = intraday[intraday.length - 1];
      if (!bar) return { symbol, last: null, change: null, changePct: null };
      const today = etDay(bar.time);
      const prior = usesFuturesRoute(read) ? daily[daily.length - 2] : daily.filter((d) => etDay(d.time) < today).at(-1);
      if (!prior || !prior.close) return { symbol, last: bar.close, change: null, changePct: null };
      const change = bar.close - prior.close;
      return { symbol, last: bar.close, change, changePct: (change / prior.close) * 100 };
    } catch {
      // retry once
    }
  }
  return { symbol, last: null, change: null, changePct: null };
}

/** Three at a time: the backend answers bursts with 502s. */
export async function getQuotes(symbols: readonly string[]): Promise<Quote[]> {
  const out: Quote[] = [];
  for (let i = 0; i < symbols.length; i += 3) {
    out.push(...(await Promise.all(symbols.slice(i, i + 3).map(quoteOf))));
  }
  return out;
}
