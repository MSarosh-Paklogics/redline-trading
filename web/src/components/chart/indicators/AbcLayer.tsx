import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";
import { OUR_ABC_COLORS, latestPerSize, ourAbcBadges, ourAbcLines, ourAbcStatusText, ourAbcTf, type AbcBadge, type AbcSetup } from "@/services/market/mirror/ourAbcModel";

/*
 * The ABC Detector on the ES chart (Brian's OurAbcOverlay.jsx, live on his chart since 12/17): letter tags 0 / A / B / C on
 * the candles (a finished C shows its price, a forming one "C?"), the big (18-pt) ABCs since 12/16 and the newest small
 * (5-pt) one, plus "50% of C" and "Inv of C" lines from C to the right while the setup is open. Reads
 * GET /api/v1/strategies/abc-detector (read only, evidence only) once a minute. Never a trade signal or permission.
 */
async function readAbc(tf: string): Promise<AbcSetup[]> {
  const r = await apiClient.get("/api/v1/strategies/abc-detector", { params: { tf, hours: 48, per: 20, rules: "v1" }, timeout: 25_000 });
  const s = (r.data as { setups?: unknown } | null)?.setups;
  return Array.isArray(s) ? (s as AbcSetup[]) : [];
}

export function useAbcSetups(enabled: boolean, chartTf: string) {
  const tf = ourAbcTf(chartTf);
  const q = useQuery({ queryKey: ["market", "abc-detector", tf], queryFn: () => readAbc(tf), enabled, refetchInterval: 60_000, staleTime: 50_000, retry: 1 });
  return { tf, setups: q.data ?? null, failed: q.isError && !q.data, loading: q.isLoading };
}

const rgba = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

function Tag({ b, x, y }: { b: AbcBadge; x: number; y: number }) {
  const size = b.big ? 24 : 19, gap = b.big ? 12 : 10, fs = b.big ? 15 : 12.5;
  const w = Math.max(size, b.letter.length * fs * 0.62 + 10);
  const top = b.above ? y - gap - size : y + gap;
  const fill = rgba(b.color, b.done ? 0.6 : b.big ? 0.9 : 0.65);
  const tip = b.above ? `${x - 4},${top + size} ${x + 4},${top + size} ${x},${top + size + 4}` : `${x - 4},${top} ${x + 4},${top} ${x},${top - 4}`;
  return (
    <g className="ci-abc-tag">
      <title>{b.hint}</title>
      <rect x={(x - w / 2).toFixed(1)} y={top.toFixed(1)} width={w.toFixed(1)} height={size} rx={4} fill={fill} />
      <polygon points={tip} fill={fill} />
      <text x={x.toFixed(1)} y={(top + size / 2 + fs * 0.36).toFixed(1)} textAnchor="middle" fontSize={fs} fontWeight={800} fill="#fff">{b.letter}</text>
    </g>
  );
}

interface Props { setups: AbcSetup[]; bars: { t: number }[]; kToX: (k: number) => number; Y: (p: number) => number; x0: number; x1: number }
export function AbcLayer({ setups, bars, kToX, Y, x0, x1 }: Props) {
  const times = useMemo(() => bars.map((b) => ({ time: b.t })), [bars]);
  const index = useMemo(() => new Map(bars.map((b, i) => [b.t, i])), [bars]);
  const badges = useMemo(() => ourAbcBadges(setups, times), [setups, times]);
  const lines = useMemo(() => ourAbcLines(setups, times), [setups, times]);
  const xOf = (t: number) => { const k = index.get(t); return k === undefined ? NaN : kToX(k); };
  return (
    <g className="ci-abc">
      {lines.map((l) => {
        const xa = Math.max(x0, Number.isFinite(xOf(l.from)) ? xOf(l.from) : x0), y = Y(l.price);
        if (!Number.isFinite(y) || xa >= x1) return null;
        const col = rgba(l.color, l.big ? 0.9 : 0.6), lw = l.label.length * 6.6 + 14, lx = Math.max(xa, x1 - lw - 4);
        return (
          <g key={l.key}>
            <line x1={xa.toFixed(1)} x2={x1.toFixed(1)} y1={y.toFixed(1)} y2={y.toFixed(1)} stroke={col} strokeWidth={1} strokeDasharray={l.dash ? "5 4" : "1.5 3"} />
            <rect x={lx.toFixed(1)} y={(y - 10).toFixed(1)} width={lw.toFixed(1)} height={17} rx={3} fill={rgba(l.color, l.big ? 0.85 : 0.6)} />
            <text x={(lx + lw / 2).toFixed(1)} y={(y + 2.5).toFixed(1)} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">{l.label}</text>
          </g>
        );
      })}
      {badges.map((b) => {
        const x = xOf(b.time), y = Y(b.price);
        return Number.isFinite(x) && Number.isFinite(y) && x >= x0 && x <= x1 ? <Tag key={b.key} b={b} x={x} y={y} /> : null;
      })}
    </g>
  );
}

/** Legend, bottom right of the chart (Brian's "ABC Detector · evidence only" box). */
export function AbcLegend({ setups, tf, failed }: { setups: AbcSetup[] | null; tf: string; failed: boolean }) {
  const current = setups ? latestPerSize(setups) : [];
  const status = failed ? "backend unreachable" : setups === null ? "loading…" : `${tf} candles`;
  return (
    <div className="ci-abc-legend">
      <div><b>ABC Detector</b> <span>· evidence only · {status}</span></div>
      {current.map((s) => <div key={s.id}><span style={{ color: OUR_ABC_COLORS[s.side] }}>■</span> {ourAbcStatusText(s)}</div>)}
    </div>
  );
}
