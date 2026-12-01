import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { History, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/shared/lib/cn";
import { clearKey, frameOf, fromArch, getKey, loadArchive, loadCore, setKey, toArch, type HistoryStatus } from "@/services/market/engine11.service";
import type { Bar, Timeframe } from "@/shared/types/market";

type ArchBar = ReturnType<typeof toArch>;
type Core = Awaited<ReturnType<typeof loadCore>>;
const fmtDay = (t: number | null | undefined) => (t ? new Date(t * 1000).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }) : "—");

/**
 * ES history back to 2020 from the Engine 11 archive, merged under the live candles (archive exactly as served,
 * live only after its last candle). Only ES/MES on 5m/10m/1H/4H/Daily; other charts keep the recent live history.
 */
export function useEngine11(symbol: string, tf: Timeframe, live: Bar[]) {
  const frame = /^(ES|MES)$/.test(symbol.toUpperCase()) ? frameOf(tf) : null;
  const k = `${symbol}:${tf}`;
  const [core, setCore] = useState<Core | null>(null);
  const [arch, setArch] = useState<Record<string, ArchBar[]>>({});
  const [status, setStatus] = useState<Record<string, HistoryStatus>>({});
  const [keyVer, setKeyVer] = useState(0);
  const jobs = useRef<Record<string, { cancelled: boolean }>>({});

  useEffect(() => { void loadCore().then(setCore).catch(() => undefined); }, []);

  const start = useCallback((force = false) => {
    if (!frame) return;
    const key = getKey();
    if (!key) { setStatus((s) => ({ ...s, [k]: { state: "locked", frame, pages: 0, dataset: "2020+", startedAt: Date.now() } })); return; }
    if (jobs.current[k] && !force) return;
    if (jobs.current[k]) jobs.current[k]!.cancelled = true;
    const job = { cancelled: false };
    jobs.current[k] = job;
    setStatus((s) => ({ ...s, [k]: { state: "loading", frame, pages: 0, dataset: "2020+", startedAt: Date.now() } }));
    void loadArchive(frame, key, (bars, st) => {
      if (job.cancelled) return;
      setArch((a) => ({ ...a, [k]: bars }));
      setStatus((s) => ({ ...s, [k]: st }));
    }, () => job.cancelled).then(({ bars, status: st }) => {
      if (job.cancelled) return;
      delete jobs.current[k];
      setArch((a) => ({ ...a, [k]: bars }));
      setStatus((s) => ({ ...s, [k]: st }));
    });
  }, [frame, k]);

  // Start when an archive frame is shown; retry a blocked / failed archive once a minute (not a rejected key).
  useEffect(() => {
    if (!frame) return;
    const tick = () => {
      const st = status[k];
      if (!st) start();
      else if (st.state === "locked") { if (getKey()) start(); }
      else if ((st.state === "blocked" || st.state === "error") && Date.now() - st.startedAt > 60_000) start();
    };
    tick();
    const id = window.setInterval(tick, 10_000);
    return () => window.clearInterval(id);
  }, [frame, k, status, start, keyVer]);

  const merged = useMemo(() => {
    const a = arch[k];
    if (!core || !frame || !a?.length) return { bars: live, info: null };
    const m = core.merge(a, live.map(toArch), core.FRAME_SEC[frame] ?? 600);
    return { bars: m.bars.map(fromArch), info: m };
  }, [arch, k, core, frame, live]);

  const unlock = (key: string, hours: number) => {
    setKey(key, hours);
    Object.values(jobs.current).forEach((j) => { j.cancelled = true; });
    jobs.current = {};
    setArch({});
    setStatus({});
    setKeyVer((v) => v + 1);
  };
  const lock = () => {
    clearKey();
    Object.values(jobs.current).forEach((j) => { j.cancelled = true; });
    jobs.current = {};
    setArch({});
    setStatus({});
  };
  const reload = () => { setArch((a) => ({ ...a, [k]: [] })); start(true); };

  return { frame, status: frame ? status[k] ?? null : null, bars: merged.bars, info: merged.info, unlock, lock, reload, hasKey: !!getKey() };
}

type Hist = ReturnType<typeof useEngine11>;

function label(h: Hist, symbol: string, tf: Timeframe) {
  if (!/^(ES|MES)$/.test(symbol.toUpperCase())) return { text: "History: recent", cls: "muted", title: "The Engine 11 archive covers ES futures only." };
  if (!h.frame) return { text: "History: recent", cls: "muted", title: `The archive has no ${tf} candles (5m, 10m, 1H, 4H and Daily only).` };
  const st = h.status;
  if (!st || st.state === "locked") return { text: "Unlock 2020+ history", cls: "locked" };
  if (st.state === "loading") return { text: `History: loading ${st.pages} page${st.pages === 1 ? "" : "s"}…`, cls: "loading" };
  if (st.state === "ready") return { text: `History: from ${fmtDay(h.bars[0]?.time)}`, cls: "ready" };
  return { text: st.state === "blocked" ? "History: archive not reachable" : st.state === "rejected" ? "History: key rejected" : "History: unavailable", cls: "warn", title: st.text };
}

const DOT: Record<string, string> = { ready: "bg-success", loading: "bg-highlight animate-pulse", locked: "bg-muted-foreground", warn: "bg-primary", muted: "bg-muted-foreground/50" };

export function HistoryButton({ h, symbol, tf }: { h: Hist; symbol: string; tf: Timeframe }) {
  const [open, setOpen] = useState(false);
  const s = label(h, symbol, tf);
  return (
    <>
      <Button size="sm" variant="outline" className="h-8 gap-1.5" title={s.title || "ES history from the Engine 11 archive (owner key required)"} onClick={() => setOpen(true)}>
        <History className="h-3.5 w-3.5" /><i className={cn("h-1.5 w-1.5 rounded-full", DOT[s.cls])} />{s.text}
      </Button>
      {open && <HistoryDialog h={h} onClose={() => setOpen(false)} />}
    </>
  );
}

function HistoryDialog({ h, onClose }: { h: Hist; onClose: () => void }) {
  const [keep, setKeep] = useState("0");
  const st = h.status, info = h.info;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const key = String(new FormData(e.currentTarget).get("key") || "").trim();
    if (!key) return;
    e.currentTarget.reset();
    h.unlock(key, Number(keep) || 0);
    onClose();
  };
  const row = (k: string, v: string) => <div className="rounded-md border border-border p-2"><small className="block text-[10px] uppercase tracking-wider text-muted-foreground">{k}</small><b className="text-xs">{v}</b></div>;
  return (
    <div role="dialog" aria-modal="true" aria-label="ES history · Engine 11 archive" className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-lg border border-border bg-card p-5 text-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <header className="mb-3 flex items-center justify-between"><h2 className="font-bold">ES history · Engine 11 archive</h2><button type="button" aria-label="Close" onClick={onClose} className="rounded p-1 hover:bg-muted"><X className="h-4 w-4" /></button></header>
        <p className="text-xs text-muted-foreground">Redline normally shows the recent ES history the live feed keeps (about 3 months on 1H, 2 weeks on 10m). The <b className="text-foreground">Engine 11 archive</b> goes back to 2020. It is licensed research data and opens only with the <b className="text-foreground">owner key</b>.</p>
        {st?.text && <p className="mt-3 rounded-md border border-primary/40 bg-primary/10 p-2 text-xs">{st.text}</p>}
        {st && (st.state === "ready" || st.pages > 0) && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {row("Archive dataset", `Engine 11 ${st.dataset} · unadjusted`)}
            {row("Pages loaded", `${st.pages}${st.partial ? " (last ~200 days)" : st.complete ? " (complete)" : ""}`)}
            {row("First candle", fmtDay(h.bars[0]?.time))}
            {row("Archive ends", fmtDay(info?.archiveLast))}
            {row("Candles on chart", `${h.bars.length.toLocaleString("en-US")}${st.expected && st.complete ? ` of ${st.expected.toLocaleString("en-US")} expected` : ""}`)}
            {row("Live candles after archive", (info?.liveAdded ?? 0).toLocaleString("en-US"))}
          </div>
        )}
        {info && info.gapSec > 4 * 86400 && <p className="mt-2 text-xs tone-warn">Gap of about {Math.round(info.gapSec / 86400)} days between the archive&apos;s last candle and the live data.</p>}
        {h.hasKey ? (
          <>
            <p className="mt-3 text-xs tone-up">An owner key is unlocked in this browser.</p>
            <div className="mt-3 flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => { h.lock(); onClose(); }}>Lock (forget key)</Button>
              <Button size="sm" onClick={() => { h.reload(); onClose(); }}>Reload history</Button>
            </div>
          </>
        ) : (
          <form className="mt-3 grid gap-3" onSubmit={submit}>
            <label className="grid gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Owner key
              <input name="key" type="password" autoComplete="off" spellCheck={false} required minLength={8} placeholder="Paste the Engine 11 owner key" className="h-9 rounded-md border border-border bg-background px-2.5 text-xs normal-case tracking-normal text-foreground outline-none focus:border-primary" />
            </label>
            <label className="grid gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Keep unlocked
              <select value={keep} onChange={(e) => setKeep(e.target.value)} className="h-9 rounded-md border border-border bg-background px-2 text-xs normal-case tracking-normal text-foreground">
                <option value="0">This tab only (until it closes)</option><option value="12">12 hours on this computer</option><option value="168">7 days on this computer</option>
              </select>
            </label>
            <p className="text-[11px] text-muted-foreground">The key stays in this browser only. It is sent only to the Frye backend&apos;s history route and never stored in Redline&apos;s code.</p>
            <div className="flex justify-end"><Button size="sm" type="submit">Unlock 2020+ history</Button></div>
          </form>
        )}
        <p className="mt-3 text-[11px] text-muted-foreground">Archive candles are shown exactly as served (no price, time or rollover changes). Daily, 4H and 1H load the full archive; 10m and 5m the last ~200 days. Signal-only: nothing here trades.</p>
      </div>
    </div>
  );
}
