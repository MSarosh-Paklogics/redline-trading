import { useState } from "react";
import { BarChart3, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { LivePill, Notice, PageHead, Panel, Segmented, StatCard, type Tone } from "@/components/redline/PageParts";
import { Skeleton } from "@/components/ui/skeleton";
import { useSectorsQuery } from "@/queries/market/useSectorsQuery";
import { SECTOR_FRAMES, type Outlook, type SectorFrame } from "@/services/market/sectors.service";
import { cn } from "@/shared/lib/cn";

const TONE: Record<Outlook, Tone> = { bullish: "up", bearish: "down", neutral: "warn", unavailable: "muted" };
const fx = (v: number | null, d = 1) => (v === null ? "—" : v.toFixed(d));

export default function SectorsPage() {
  const { data, isLoading, isError } = useSectorsQuery();
  const [frame, setFrame] = useState<SectorFrame>("1H");
  const active = data?.frames[frame] ? frame : (SECTOR_FRAMES.find((f) => data?.frames[f]) ?? frame);
  const fd = data?.frames[active];
  const rows = fd?.rows ?? [];
  const count = (o: Outlook) => rows.filter((r) => r.outlook === o).length;
  const netNh = rows.reduce((a, r) => a + ((r.nh ?? 0) - (r.nl ?? 0)), 0);
  const updated = fd?.updatedAt ? `${fd.updatedAt.replace("T", " ").slice(0, 16)} UTC` : "—";

  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead
        eyebrow="Redline / Index sectors"
        title="SECTOR ROTATION"
        subtitle={`Participation across all 11 sectors · ${active} · updated ${updated}`}
        actions={isError && !data ? <LivePill tone="warn">UNAVAILABLE</LivePill> : <LivePill />}
      />

      <div className="mb-4">
        <Segmented label="Timeframe" options={SECTOR_FRAMES} value={active} onChange={setFrame} isDisabled={(f) => !!data && !data.frames[f]} />
      </div>

      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[124px]" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Bullish" value={fd ? count("bullish") : "—"} change="of 11" note="breadth & momentum ≥55" tone="up" icon={<TrendingUp className="h-3.5 w-3.5" />} />
          <StatCard label="Neutral" value={fd ? count("neutral") : "—"} change="of 11" note="mixed" tone="warn" icon={<Minus className="h-3.5 w-3.5" />} />
          <StatCard label="Bearish" value={fd ? count("bearish") : "—"} change="of 11" note="breadth & momentum ≤45" tone="down" icon={<TrendingDown className="h-3.5 w-3.5" />} />
          <StatCard label="Net new highs" value={fd ? netNh : "—"} change={`${active} total`} note="NH − NL" tone={netNh < 0 ? "down" : "up"} icon={<BarChart3 className="h-3.5 w-3.5" />} />
        </div>
      )}

      <div className="mt-4">
        <Panel
          title={`11 sectors · ${active}`}
          sub={`Fixed Frye sector order · deltas from /live/pills (5m ${data?.stamp5 ?? "—"} · 10m ${data?.stamp10 ?? "—"})`}
        >
          <div className="overflow-x-auto">
            <table className="rl-table">
              <thead>
                <tr>
                  <th>Sector</th>
                  <th>Outlook</th>
                  <th>Breadth %</th>
                  <th>Momentum %</th>
                  <th>Net NH</th>
                  <th>Up / Down</th>
                  <th>Δ 5m</th>
                  <th>Δ 10m</th>
                </tr>
              </thead>
              <tbody>
                {isLoading &&
                  Array.from({ length: 11 }, (_, i) => (
                    <tr key={i}>
                      <td colSpan={8}>
                        <Skeleton className="h-4 w-full" />
                      </td>
                    </tr>
                  ))}
                {!isLoading && !fd && (
                  <tr>
                    <td colSpan={8} className="tone-muted">
                      Sector data UNAVAILABLE right now. Retrying every minute.
                    </td>
                  </tr>
                )}
                {rows.map((r) => {
                  const net = r.nh === null || r.nl === null ? null : r.nh - r.nl;
                  return r.outlook === "unavailable" && r.breadth === null ? (
                    <tr key={r.name}>
                      <td>{r.name}</td>
                      <td colSpan={7} className="tone-muted">
                        UNAVAILABLE
                      </td>
                    </tr>
                  ) : (
                    <tr key={r.name}>
                      <td className="font-semibold">{r.name}</td>
                      <td className={cn("font-semibold", `tone-${TONE[r.outlook]}`)}>{r.outlook.toUpperCase()}</td>
                      <td className="rl-num">{fx(r.breadth)}</td>
                      <td className="rl-num">{fx(r.momentum)}</td>
                      <td className={cn("rl-num", net === null ? "tone-muted" : net < 0 ? "tone-down" : "tone-up")}>{net ?? "—"}</td>
                      <td className="rl-num">
                        {r.up ?? "—"} / {r.down ?? "—"}
                      </td>
                      <td className={cn("rl-num", r.d5m === null ? "tone-muted" : r.d5m < 0 ? "tone-down" : "tone-up")}>{fx(r.d5m, 2)}</td>
                      <td className={cn("rl-num", r.d10m === null ? "tone-muted" : r.d10m < 0 ? "tone-down" : "tone-up")}>{fx(r.d10m, 2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Notice>
        Outlook uses the backend&apos;s published value when present; otherwise breadth and momentum both ≥55 = bullish, both ≤45 = bearish, else neutral.
        Evidence only, never a trade signal.
      </Notice>
    </div>
  );
}
