import { EngineReadPanel } from "./EngineParts";
import { useEngineRead } from "@/services/market/engineRead";

/**
 * The live ES engine read on the chart: strategy / E6 permission, Engine 22 degree tabs, market context, E3 / E4
 * evidence and zones (React port of chart-engines.js). Display only.
 */
export default function EnginePanel() {
  const { model } = useEngineRead();
  return (
    <aside className="w-[360px] shrink-0 overflow-y-auto border-l bg-card px-3 py-3" aria-label="Engine read">
      <div className="rl-eyebrow mb-2">Engine read · ES</div>
      <EngineReadPanel m={model} />
    </aside>
  );
}
