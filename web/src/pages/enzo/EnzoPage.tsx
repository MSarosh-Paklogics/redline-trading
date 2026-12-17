import EnzoHud from "@/components/enzo/EnzoHud";
import { useXrayQuery } from "@/services/market/xray.service";

/* ENZO command screen inside the platform: voice and chat over the live engine readings. */
export default function EnzoPage() {
  const x = (useXrayQuery().data ?? null) as Record<string, unknown> | null;
  return (
    <div className="rl-page h-full overflow-y-auto p-4 md:p-6">
      <EnzoHud x={x} />
    </div>
  );
}
