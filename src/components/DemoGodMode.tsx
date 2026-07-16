import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import clsx from "clsx";

const SCENARIO_A = {
  transcript: "Help, Block B second floor pe ek student gir gaya hai, breathing fast hai, room 214, jaldi koi bhejo.",
  type: "medical",
  block: "B",
  floor: "2",
  room: "214",
  severity: "critical",
};

const SCENARIO_B = {
  transcript: "Suniyye, Gate number 1 ke paas do log bohot violent ho rhe hain, fight ho rhi h yahan pe immediate backup chahiye!",
  type: "security",
  block: "Gate 1",
  floor: "G",
  room: "External",
  severity: "high",
};

const HIGH_PANIC_SPEECH =
  "HELP KARO JALDI PLEASE block B mein koi behosh pad gaya hai room 214 saans nahi aa rahi usse PLEASE JALDI KARO aur gate 1 pe bhi fight ho rhi hai EK SAATH DO JAGAH emergency hai!!";

interface DemoGodModeProps {
  lagMode: boolean;
}

export default function DemoGodMode({ lagMode }: DemoGodModeProps) {
  const [firing, setFiring] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<string | null>(null);
  const reportIncident = useMutation(api.incidents.reportIncident);

  const fire = async (scenario: typeof SCENARIO_A, label: string) => {
    setFiring(label);
    setLastResult(null);
    try {
      if (lagMode) await new Promise((r) => setTimeout(r, 2500));
      const result = await reportIncident(scenario);
      const status = (result as any).status;
      setLastResult(
        status === "deduplicated"
          ? `⚠ DEDUPLICATED — merged into existing incident`
          : `✅ INCIDENT ROOM CREATED — ID: ...${(result as any).id?.slice(-8)}`
      );
    } catch (e) {
      setLastResult(`❌ Error: ${e}`);
    } finally {
      setFiring(null);
    }
  };

  const firePanic = async () => {
    setFiring("panic");
    try {
      if (lagMode) await new Promise((r) => setTimeout(r, 2500));
      await reportIncident({ transcript: HIGH_PANIC_SPEECH });
      setLastResult("✅ High-panic speech processed — AI extracted incident data");
    } catch (e) {
      setLastResult(`❌ Error: ${e}`);
    } finally {
      setFiring(null);
    }
  };

  return (
    <div
      className="shrink-0 border-t border-slate-800 px-4 py-2 flex items-center gap-3 flex-wrap"
      style={{ background: "#060A0D" }}
    >
      {/* Label */}
      <span className="text-xs font-mono text-slate-600 tracking-widest shrink-0">
        ⚙ DEMO GOD MODE
      </span>
      <div className="w-px h-4 bg-slate-800" />

      {/* Scenario A */}
      <button
        onClick={() => fire(SCENARIO_A, "A")}
        disabled={!!firing}
        className={clsx(
          "px-3 py-1 text-xs font-mono font-bold border tracking-wider transition-all shrink-0",
          firing === "A"
            ? "border-red-500/50 text-red-400 bg-red-500/10 animate-pulse"
            : "border-red-500/30 text-red-400/70 hover:border-red-500/60 hover:text-red-400"
        )}
      >
        {firing === "A" ? "⚡ FIRING..." : "🏥 DEMO SCENARIO A"}
        {firing !== "A" && <span className="ml-1 text-slate-600 font-normal">(Medical)</span>}
      </button>

      {/* Scenario B */}
      <button
        onClick={() => fire(SCENARIO_B, "B")}
        disabled={!!firing}
        className={clsx(
          "px-3 py-1 text-xs font-mono font-bold border tracking-wider transition-all shrink-0",
          firing === "B"
            ? "border-amber-500/50 text-amber-400 bg-amber-500/10 animate-pulse"
            : "border-amber-500/30 text-amber-400/70 hover:border-amber-500/60 hover:text-amber-400"
        )}
      >
        {firing === "B" ? "⚡ FIRING..." : "🛡️ DEMO SCENARIO B"}
        {firing !== "B" && <span className="ml-1 text-slate-600 font-normal">(Security)</span>}
      </button>

      {/* High Panic Speech */}
      <button
        onClick={firePanic}
        disabled={!!firing}
        className={clsx(
          "px-3 py-1 text-xs font-mono font-bold border tracking-wider transition-all shrink-0",
          firing === "panic"
            ? "border-purple-500/50 text-purple-400 bg-purple-500/10 animate-pulse"
            : "border-purple-500/20 text-purple-400/50 hover:border-purple-500/40 hover:text-purple-400"
        )}
      >
        {firing === "panic" ? "⚡ PROCESSING..." : "🌀 HIGH-PANIC SPEECH"}
      </button>

      <div className="w-px h-4 bg-slate-800" />

      {/* Lag indicator */}
      {lagMode && (
        <div className="flex items-center gap-1.5 px-2 py-1 border border-amber-500/30 bg-amber-500/5">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 blink" />
          <span className="text-xs font-mono text-amber-400 tracking-wider">LAG SIM ACTIVE (+2.5s)</span>
        </div>
      )}

      {/* Last result */}
      {lastResult && (
        <span className={clsx(
          "text-xs font-mono tracking-wide ml-auto",
          lastResult.startsWith("✅") ? "text-emerald-400" :
          lastResult.startsWith("⚠") ? "text-amber-400" : "text-red-400"
        )}>
          {lastResult}
        </span>
      )}
    </div>
  );
}
