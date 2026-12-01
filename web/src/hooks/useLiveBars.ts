import { useEffect, useRef, useState } from "react";
import { env } from "@/app/config/env";
import { getOhlc, isFutures, toBar } from "@/services/market/ohlc.service";
import type { Bar, Timeframe } from "@/shared/types/market";

const STREAM_TF = new Set<Timeframe>(["1m", "5m", "10m", "15m", "1h", "4h"]);
const POLL_MS = 5_000;
const QUIET_MS = 15_000;

export type LiveStatus = "connecting" | "streaming" | "polling" | "off";

/**
 * Real-time candles, mirroring the vanilla app's live-stream.js: Backend 2 SSE bars
 * (/stream/futures/agg for ES/MES with mode=eth, /stream/agg otherwise with mode=rth), and Backend 1
 * polling every 5 s while the stream is quiet. Only `type:"bar"` events count, and bars from a
 * different physical contract than the first one seen are ignored (never blend contracts).
 */
export function useLiveBars(symbol: string, tf: Timeframe, onBar: (bar: Bar) => void) {
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const onBarRef = useRef(onBar);
  onBarRef.current = onBar;

  useEffect(() => {
    let lastBarAt = 0;
    let contract: string | null = null;
    let polling = false;
    let es: EventSource | null = null;
    const fut = isFutures(symbol);

    if (STREAM_TF.has(tf) && typeof EventSource !== "undefined") {
      const path = fut ? "/stream/futures/agg" : "/stream/agg";
      const qs = new URLSearchParams({ symbol, tf, mode: fut ? "eth" : "rth" });
      es = new EventSource(`${env.STREAM_BASE}${path}?${qs}`);
      es.onmessage = (ev) => {
        let msg: unknown;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        if (typeof msg !== "object" || msg === null) return;
        const m = msg as { type?: unknown; bar?: unknown; resolvedSymbol?: unknown };
        if (m.type !== "bar" || !m.bar) return;
        const barContract = typeof m.resolvedSymbol === "string" ? m.resolvedSymbol : (m.bar as { sourceContract?: unknown }).sourceContract;
        const c = typeof barContract === "string" ? barContract : null;
        if (c && contract && c !== contract) return;
        if (c) contract = c;
        const bar = toBar(m.bar);
        if (!bar) return;
        lastBarAt = Date.now();
        setStatus("streaming");
        onBarRef.current(bar);
      };
    } else {
      setStatus("polling");
    }

    const timer = window.setInterval(async () => {
      if (polling || document.hidden || Date.now() - lastBarAt < QUIET_MS) return;
      polling = true;
      try {
        const bars = await getOhlc(symbol, tf, 3);
        if (Date.now() - lastBarAt >= QUIET_MS) {
          setStatus("polling");
          bars.forEach((b) => onBarRef.current(b));
        }
      } catch {
        // keep the candles already drawn
      } finally {
        polling = false;
      }
    }, POLL_MS);

    return () => {
      es?.close();
      window.clearInterval(timer);
    };
  }, [symbol, tf]);

  return status;
}
