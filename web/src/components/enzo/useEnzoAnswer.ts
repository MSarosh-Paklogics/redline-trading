import { gearFor } from "@/components/cockpit/model";
import { useLearningEnginesQuery } from "@/queries/learning/useLearningQuery";
import { useEsZonesQuery } from "@/queries/market/useEsZonesQuery";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";

/*
 * ENZO's answers (client 2026-12-09), shared by the landing chat and the in-app ENZO dock. ENZO's AI is not built yet,
 * so this answers from today's real engine readings only: it matches the question to a topic and reads the values the
 * backend already published (Engine 25 X-Ray, ES Master meter, the 65/20/15 permission read, SMZ zones, the learning
 * registry, the live ES quote). Every answer names the reading and its time. Nothing is sent anywhere, nothing is
 * invented, and it never says buy or sell.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const L = (v: unknown) => String(v ?? "").replace(/_/g, " ").toLowerCase();
const p2 = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export interface Msg { from: "me" | "enzo"; text: string; source?: string }

export const SUGGEST = ["How is the market today?", "Why is the market weak?", "Where is ES now?", "Where are the zones?", "Is a trade permitted?", "What are the engines learning?"];

export function useEnzoAnswer(x: Obj | null) {
  const es = useQuotesQuery(["ES"]).data?.[0];
  const zones = useEsZonesQuery(true).data?.zones ?? null;
  const learn = useLearningEnginesQuery().data;
  const at = x?.generatedAt ? new Date(String(x.generatedAt)).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : null;
  const xr = `Engine 25 X-Ray${at ? ` · ${at}` : ""}`;

  return (qRaw: string): Msg => {
    const q = qRaw.toLowerCase();
    const h = o(x?.headline), hr = o(x?.hourly), dist = o(x?.distribution), sec = o(x?.sectors), perm = o(x?.permission);
    const health = n(h.score), breadth = n(hr.buyBreadth), vol = n(hr.buyVolume), d = n(dist.raw), master = n(o(x?.meter).master), gear = gearFor(x);
    const noX: Msg = { from: "enzo", text: "I can't read the market X-Ray right now, so I won't guess. Try again in a minute." };

    if (/\b(buy|sell|long|short|enter|should i)\b/.test(q) && !/permi/.test(q))
      return { from: "enzo", text: `I don't give buy or sell calls. What I can tell you: the 65/20/15 permission read is ${n(perm.score) === null ? "—" : Math.round(n(perm.score) as number)} (${L(perm.label) || "unavailable"}). Engine 6 makes the final decision, and only you place a trade.`, source: xr };
    if (/permi|allowed|trade (now|today)|engine 6|e6/.test(q)) {
      if (!x) return noX;
      return { from: "enzo", text: `The 65/20/15 permission read is ${n(perm.score) === null ? "—" : Math.round(n(perm.score) as number)}: ${L(perm.label) || "no label published"}. That's a read, not an order — Engine 6 stays the final word, and "ready" is never the same as "permitted".`, source: xr };
    }
    if (/zone|level|support|resist/.test(q)) {
      const px = es?.last ?? null;
      if (!zones?.length || px === null) return { from: "enzo", text: "I can't read the ES zones or the live price right now, so I won't guess where they are.", source: "SMZ zones" };
      const inst = zones.filter((z) => z.kind === "institutional" || z.kind === "negotiated");
      const below = inst.filter((z) => z.hi < px).sort((a, b) => b.hi - a.hi)[0];
      const above = inst.filter((z) => z.lo > px).sort((a, b) => a.lo - b.lo)[0];
      const inside = inst.find((z) => z.lo <= px && z.hi >= px);
      const part = (z: typeof below, w: string) => (z ? `the nearest ${z.kind} zone ${w} is ${p2(z.lo)}–${p2(z.hi)} (${p2(Math.abs((w === "below" ? z.hi : z.lo) - px))} pts away)` : `no zone is published ${w}`);
      return { from: "enzo", text: `ES is at ${p2(px)}. ${inside ? `Price is inside the ${inside.kind} zone ${p2(inside.lo)}–${p2(inside.hi)}. ` : ""}Above, ${part(above, "above")}; below, ${part(below, "below")}.`, source: "SMZ institutional + negotiated zones · live ES quote" };
    }
    if (/\bes\b|price|futures|s&p|spx/.test(q) && !/weak|strong|health/.test(q)) {
      if (es?.last == null) return { from: "enzo", text: "I can't read the live ES price right now." };
      return { from: "enzo", text: `ES (E-mini S&P 500) is at ${p2(es.last)}, ${es.changePct == null ? "change unavailable" : `${es.changePct >= 0 ? "+" : ""}${es.changePct.toFixed(2)}% on the day`}. The ES Master meter reads ${master === null ? "—" : master.toFixed(1)}${gear ? ` (gear: ${gear.label.toLowerCase()})` : ""}.`, source: "Live ES quote · ES Master meter" };
    }
    if (/gear|master|meter|momentum/.test(q)) {
      if (master === null) return noX;
      return { from: "enzo", text: `The ES Master meter reads ${master.toFixed(1)} — gear ${gear ? `${gear.label.toLowerCase()} (${gear.short.toLowerCase()})` : "unavailable"}. Below 50 is the bear side, 63 and up the bull side.`, source: xr };
    }
    if (/learn|lesson|engine learning|improv/.test(q)) {
      if (!learn) return { from: "enzo", text: "I can't read the engine learning registry right now." };
      const ok = learn.engines.filter((e) => e.status === "OK").length, rev = learn.engines.reduce((t, e) => t + e.openProposals, 0);
      return { from: "enzo", text: `${learn.engines.length} learning engines are tracked; ${ok} are learning now and ${rev} lessons are waiting for owner review. Nothing changes an engine until the owner approves it.`, source: "Engine learning registry" };
    }
    if (/wave|elliott|structure|count/.test(q))
      return { from: "enzo", text: "Wave structure comes from Engine 22 across seven degrees — the live count, fib levels and invalidation lines are on the Strategy page.", source: "Engine 22" };
    if (/market|weak|strong|health|breadth|today|sector|why/.test(q)) {
      if (!x) return noX;
      const lines = [
        `Market health is ${health === null ? "—" : Math.round(health)}/100${h.label ? ` (${L(h.label)})` : ""}.`,
        `${breadth === null ? "Breadth is unavailable" : `${Math.round(breadth)}% of stocks are advancing`} and ${vol === null ? "buying volume is unavailable" : `buying volume is ${Math.round(vol)}%`} this hour.`,
        d === null ? "" : `Distribution pressure is ${Math.round(d)}%${dist.label ? ` (${L(dist.label)})` : ""}.`,
        sec.strong == null ? "" : `Sectors: ${sec.strong} strong, ${sec.neutral ?? "—"} mixed, ${sec.weak} weak.`,
      ].filter(Boolean).join(" ");
      // "Why": list which published readings are weak and which are supportive; ENZO never invents a cause.
      const weakR: string[] = [], goodR: string[] = [];
      if (health !== null) (health < 45 ? weakR : health > 55 ? goodR : []).push(`market health ${Math.round(health)}`);
      if (breadth !== null) (breadth < 45 ? weakR : breadth > 55 ? goodR : []).push(`breadth ${Math.round(breadth)}%`);
      if (vol !== null) (vol < 45 ? weakR : vol > 55 ? goodR : []).push(`buying volume ${Math.round(vol)}%`);
      if (d !== null) (d >= 50 ? weakR : d < 30 ? goodR : []).push(`distribution ${Math.round(d)}%`);
      if (n(sec.strong) !== null && n(sec.weak) !== null) ((n(sec.weak) as number) > (n(sec.strong) as number) ? weakR : goodR).push(`${sec.strong} of 11 sectors strong`);
      const why = /why/.test(q)
        ? weakR.length
          ? ` Reading weak: ${weakR.join(", ")}.${goodR.length ? ` Supportive: ${goodR.join(", ")} — so the readings disagree; the health score is the overall Engine 25 blend, not just this hour.` : ""}`
          : ` Nothing reads weak right now.`
        : "";
      return { from: "enzo", text: lines + why, source: xr };
    }
    return { from: "enzo", text: "For now I can answer about market health and breadth, the ES price and gear, the zones, the permission read, wave structure and what the engines are learning. Try one of the questions below." };
  };
}

