import { useEffect, useState } from "react";
import type { Incident, Task } from "../types";

interface AnalyticsStripProps {
  incident: Incident;
  tasks: Task[];
}

export default function AnalyticsStrip({ incident, tasks }: AnalyticsStripProps) {
  const [now, setNow] = useState(Date.now());

  // Tick every second while showing, so "time since resolved" stays live
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Use real resolvedAt if available, else fallback to now (shouldn't happen)
  const resolvedAt = (incident as any).resolvedAt > 0 ? (incident as any).resolvedAt : now;
  const totalSeconds = ((resolvedAt - incident.createdAt) / 1000);
  const timeToStructure = totalSeconds.toFixed(1);

  // Human-readable elapsed
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  const elapsed = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;

  const completedTasks = tasks.filter((t) => t.isCompleted).length;
  const totalTasks = tasks.length;
  const taskCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const chaosReduction = incident.chaosReductionScore;

  // Actions per minute — based on real elapsed time
  const actionsPerMin = totalTasks > 0 && totalSeconds > 0
    ? (completedTasks / (totalSeconds / 60)).toFixed(1)
    : "0.0";

  // Efficiency score based on task completion + chaos reduction
  const efficiencyScore = Math.round((taskCompletionRate * 0.6) + (chaosReduction * 0.4));

  const metrics = [
    { label: "TIME TO STRUCTURE",    value: `${timeToStructure}s`,          color: "#06B6D4", icon: "⚡" },
    { label: "TOTAL RESPONSE TIME",  value: elapsed,                         color: "#06B6D4", icon: "⏱" },
    { label: "CHAOS REDUCTION",      value: `${chaosReduction}%`,            color: "#10B981", icon: "📉" },
    { label: "TASKS COMPLETED",      value: `${completedTasks}/${totalTasks}`, color: "#F59E0B", icon: "✅" },
    { label: "TASK COMPLETION",      value: `${taskCompletionRate}%`,        color: "#10B981", icon: "📋" },
    { label: "ACTIONS / MIN",        value: actionsPerMin,                   color: "#06B6D4", icon: "⚙️" },
    { label: "EFFICIENCY SCORE",     value: `${efficiencyScore}/100`,        color: "#8B5CF6", icon: "🏆" },
    { label: "DEDUP REPORTS MERGED", value: `×${incident.deduplicatedCount}`, color: "#8B5CF6", icon: "🔀" },
    { label: "PEOPLE AFFECTED",      value: `${incident.affectedPeople}`,   color: "#EF4444", icon: "👥" },
  ];

  return (
    <div className="border border-emerald-500/30 bg-emerald-500/5">
      {/* Header */}
      <div className="px-4 py-2 border-b border-emerald-500/20 flex items-center justify-between">
        <span className="text-emerald-400 font-mono font-bold text-xs tracking-widest">
          ✅ INCIDENT RESOLVED — OPERATION EVALUATION REPORT
        </span>
        <span className="text-xs font-mono text-emerald-600">
          {new Date(resolvedAt).toLocaleTimeString()}
        </span>
      </div>

      {/* Metrics Grid — 3 columns, real data */}
      <div className="p-4 grid grid-cols-3 gap-2">
        {metrics.map(({ label, value, color, icon }) => (
          <div key={label} className="border border-slate-800 px-3 py-2" style={{ background: "#0D1117" }}>
            <div className="text-xs font-mono text-slate-600 tracking-wider mb-1">{icon} {label}</div>
            <div className="text-xl font-mono font-bold tracking-wider" style={{ color }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Summary */}
      <div className="px-4 pb-3">
        <div className="border border-emerald-500/20 px-3 py-2 text-xs font-mono text-emerald-400/70 leading-relaxed">
          ▸ <span className="text-emerald-300 font-bold">{incident.type.toUpperCase()}</span> incident
          at Block <span className="text-white font-bold">{incident.location.block}</span>,
          Room <span className="text-white font-bold">{incident.location.room}</span>
          (Floor {incident.location.floor}) resolved in{" "}
          <span className="text-white font-bold">{elapsed}</span>.
          {" "}{completedTasks} of {totalTasks} tasks completed.
          Chaos reduction: <span className="text-emerald-300 font-bold">{chaosReduction}%</span>.
          Overall efficiency: <span className="text-white font-bold">{efficiencyScore}/100</span>.
        </div>
      </div>
    </div>
  );
}
