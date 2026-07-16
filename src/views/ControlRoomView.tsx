import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Incident } from "../types";
import { STATUS_CONFIG, TYPE_CONFIG, SEVERITY_CONFIG } from "../types";
import type { Id } from "../../convex/_generated/dataModel";
import clsx from "clsx";
import AnalyticsStrip from "./AnalyticsStrip";

export default function ControlRoomView() {
  const [selectedId, setSelectedId] = useState<Id<"incidents"> | null>(null);
  const [ticker, setTicker] = useState(0);
  const auditBottomRef = useRef<HTMLDivElement>(null);

  const incidents  = useQuery(api.incidents.listIncidents) ?? [];
  const metrics    = useQuery(api.incidents.getMetrics) ?? { total: 0, active: 0, resolved: 0, activeResponders: 0, avgResolutionSeconds: 0 };
  const responders = useQuery(api.responders.listResponders) ?? [];
  const auditLogs  = useQuery(api.incidents.getAuditLogs, selectedId ? { incidentId: selectedId } : "skip") ?? [];
  const tasks      = useQuery(api.incidents.getTasks, selectedId ? { incidentId: selectedId } : "skip") ?? [];

  const updateStatus    = useMutation(api.incidents.updateStatus);
  const assignResponder = useMutation(api.incidents.assignResponder);
  const toggleTask      = useMutation(api.tasks.toggleTask);

  const selected = incidents.find((i) => i._id === selectedId) ?? null;

  // Live uptime ticker
  useEffect(() => {
    const t = setInterval(() => setTicker((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  // Auto-select newest incident
  useEffect(() => {
    if (!selectedId && incidents.length > 0) setSelectedId(incidents[0]._id);
  }, [incidents.length]);

  // Auto-scroll audit log to latest
  useEffect(() => {
    auditBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [auditLogs.length]);

  const resolvedSelected = selected?.status === "resolved";

  return (
    // Use flex column — metrics bar is fixed height, rest fills remaining
    <div className="flex flex-col" style={{ height: "100%", background: "#0B0F12" }}>

      {/* ═══ METRICS BAR — fixed height, never scrolls ═══ */}
      <div
        className="shrink-0 border-b border-slate-800 px-4 py-2 flex items-center gap-4 flex-wrap"
        style={{ background: "#0D1117" }}
      >
        <MetricPill
          label="ACTIVE INCIDENTS"
          value={metrics.active}
          color="#EF4444"
          className={clsx(metrics.active > 0 && "animate-pulse border border-red-500/30 bg-red-500/5 px-2 py-0.5")}
        />
        <div className="w-px h-6 bg-slate-800" />
        <MetricPill label="TOTAL"             value={metrics.total}           color="#F59E0B" />
        <div className="w-px h-6 bg-slate-800" />
        <MetricPill label="RESPONDERS ACTIVE" value={metrics.activeResponders} color="#06B6D4" />
        <div className="w-px h-6 bg-slate-800" />
        <MetricPill label="RESOLVED"          value={metrics.resolved}        color="#10B981" />
        <div className="w-px h-6 bg-slate-800" />
        <MetricPill label="AVG RESOLUTION"    value={metrics.avgResolutionSeconds} color="#8B5CF6" unit="s" />
        <div className="w-px h-6 bg-slate-800" />
        {/* Chaos→Coordination live ticker */}
        <div className="flex flex-col">
          <span className="text-xs font-mono text-slate-600 tracking-widest">CHAOS → COORDINATION</span>
          <span className="text-lg font-mono font-bold tracking-wider" style={{ color: "#06B6D4" }}>
            {String(Math.floor(ticker / 60)).padStart(2, "0")}:{String(ticker % 60).padStart(2, "0")}
            <span className="text-xs text-slate-600 ml-1">UPTIME</span>
          </span>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 blink" />
          <span className="text-xs font-mono text-slate-500">CONVEX REALTIME</span>
        </div>
      </div>

      {/* ═══ MAIN 3-COLUMN GRID — fills rest of height ═══ */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── LEFT RAIL: Incident Feed ── col ~3/12 */}
        <div className="w-64 shrink-0 border-r border-slate-800 flex flex-col overflow-hidden">
          <div
            className="shrink-0 px-3 py-2 border-b border-slate-800 flex items-center gap-2"
            style={{ background: "#0D1117" }}
          >
            <span className="text-xs font-mono text-slate-500 tracking-wider"># INCIDENT FEED</span>
            {metrics.active > 0 && (
              <span className="text-xs font-mono font-bold blink" style={{ color: "#EF4444" }}>
                {metrics.active} ACTIVE
              </span>
            )}
          </div>
          <div className="flex-1 overflow-y-auto">
            {incidents.length === 0 ? (
              <div className="p-4 text-xs font-mono text-slate-700 text-center mt-8">
                No incidents.<br />Waiting for emergency trigger...
              </div>
            ) : (
              incidents.map((incident) => (
                <IncidentCard
                  key={incident._id}
                  incident={incident}
                  isSelected={selectedId === incident._id}
                  onClick={() => setSelectedId(incident._id)}
                />
              ))
            )}
          </div>
        </div>

        {/* ── CENTER: Incident Detail ── col ~6/12 */}
        <div className="flex-1 flex flex-col overflow-hidden border-r border-slate-800">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center">
              <span className="text-xs font-mono text-slate-700">← Select an incident from the feed</span>
            </div>
          ) : (
            <>
              {/* Sticky header */}
              <div
                className="shrink-0 px-4 py-3 border-b border-slate-800 flex items-center justify-between"
                style={{ background: "#0D1117" }}
              >
                <div className="flex items-center gap-2">
                  <span className="text-lg">{(TYPE_CONFIG[selected.type] ?? TYPE_CONFIG.unknown).icon}</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-white tracking-wider">
                        {(TYPE_CONFIG[selected.type] ?? TYPE_CONFIG.unknown).label} INCIDENT
                      </span>
                      <span className={clsx("text-xs font-mono font-bold px-2 py-0.5 border",
                        selected.severity === "critical" ? "border-red-500/50 text-red-400 bg-red-500/10" :
                        selected.severity === "high"     ? "border-amber-500/50 text-amber-400 bg-amber-500/10" :
                        "border-cyan-500/50 text-cyan-400 bg-cyan-500/10"
                      )}>
                        {(SEVERITY_CONFIG[selected.severity] ?? SEVERITY_CONFIG.medium).label}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-500">
                      Block {selected.location.block} · Floor {selected.location.floor} · Room {selected.location.room}
                      {" "}· {selected.affectedPeople} affected
                    </div>
                  </div>
                </div>
                <StatusBadge status={selected.status} />
              </div>

              {/* Scrollable detail body */}
              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">

                {/* Analytics — only when resolved */}
                {resolvedSelected && <AnalyticsStrip incident={selected} tasks={tasks as any} />}

                {/* Raw Transcript */}
                <Section title="RAW CALLER TRANSCRIPT">
                  <p className="text-xs font-mono text-slate-400 leading-relaxed italic">
                    "{selected.transcript}"
                  </p>
                </Section>

                {/* Extracted Data */}
                <Section title="AI EXTRACTED INCIDENT DATA">
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      ["TYPE",          (TYPE_CONFIG[selected.type] ?? TYPE_CONFIG.unknown).label],
                      ["SEVERITY",      (SEVERITY_CONFIG[selected.severity] ?? SEVERITY_CONFIG.medium).label],
                      ["BLOCK",         selected.location.block],
                      ["FLOOR",         selected.location.floor],
                      ["ROOM",          selected.location.room],
                      ["AFFECTED",      `${selected.affectedPeople} person(s)`],
                      ["CHAOS RED.",    `${selected.chaosReductionScore}%`],
                      ["DEDUP COUNT",   `×${selected.deduplicatedCount}`],
                      ["CREATED",       new Date(selected.createdAt).toLocaleTimeString()],
                    ].map(([k, v]) => (
                      <div key={k} className="border border-slate-800 px-2 py-1.5" style={{ background: "#131A20" }}>
                        <div className="text-xs font-mono text-slate-600">{k}</div>
                        <div className="text-xs font-mono font-bold text-white tracking-wider">{v}</div>
                      </div>
                    ))}
                  </div>
                </Section>

                {/* AI Recommendations */}
                <Section title="AI RECOMMENDATIONS">
                  {selected.aiRecommendations.map((rec, i) => (
                    <div key={i} className="flex items-start gap-2 py-1 border-b border-slate-800/40 last:border-0">
                      <span className="text-xs font-mono text-amber-400 mt-0.5 shrink-0">
                        {String(i + 1).padStart(2, "0")}.
                      </span>
                      <span className="text-xs font-mono text-slate-300 leading-relaxed">{rec}</span>
                    </div>
                  ))}
                </Section>

                {/* Task Checklist */}
                <Section title="TASK CHECKLIST">
                  {tasks.length === 0 ? (
                    <span className="text-xs font-mono text-slate-700">No tasks generated.</span>
                  ) : (
                    tasks.map((task: any) => (
                      <div key={task._id} className="flex items-center gap-3 py-2 border-b border-slate-800/40 last:border-0">
                        <button
                          onClick={() => toggleTask({ id: task._id, incidentId: selected._id })}
                          className={clsx(
                            "w-4 h-4 border flex items-center justify-center text-xs shrink-0 transition-colors",
                            task.isCompleted
                              ? "border-emerald-500 bg-emerald-500/20 text-emerald-400"
                              : "border-slate-600 hover:border-slate-400"
                          )}
                        >
                          {task.isCompleted && "✓"}
                        </button>
                        <span className={clsx(
                          "text-xs font-mono flex-1",
                          task.isCompleted ? "line-through text-slate-600" : "text-slate-300"
                        )}>
                          {task.title}
                        </span>
                        <span className="text-xs font-mono text-slate-600 shrink-0">{task.assignedTo}</span>
                      </div>
                    ))
                  )}
                </Section>

                {/* Status Control */}
                {!resolvedSelected && (
                  <Section title="STATUS CONTROL">
                    <div className="flex flex-wrap gap-2">
                      {(["reported", "dispatched", "active", "resolved"] as const).map((s) => (
                        <button
                          key={s}
                          disabled={selected.status === s}
                          onClick={() => updateStatus({ id: selected._id, status: s, actor: "control_room" })}
                          className={clsx(
                            "px-3 py-1.5 text-xs font-mono font-bold border transition-all",
                            selected.status === s
                              ? "border-slate-700 text-slate-700 cursor-not-allowed"
                              : "border-slate-600 text-slate-400 hover:border-slate-300 hover:text-white cursor-pointer"
                          )}
                        >
                          → {s.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </Section>
                )}

                {/* Assign Responder */}
                {!resolvedSelected && (
                  <Section title="ASSIGN RESPONDER">
                    <div className="flex flex-wrap gap-2">
                      {responders.filter((r: any) => r.status === "idle").map((r: any) => (
                        <button
                          key={r._id}
                          onClick={() => assignResponder({ incidentId: selected._id, responderId: r._id })}
                          className="px-3 py-1.5 text-xs font-mono border border-slate-700 text-slate-400 hover:border-cyan-500/50 hover:text-cyan-400 transition-all"
                        >
                          🚀 {r.name} · {r.role}
                        </button>
                      ))}
                      {responders.filter((r: any) => r.status === "idle").length === 0 && (
                        <span className="text-xs font-mono text-slate-600">All responders currently deployed.</span>
                      )}
                    </div>
                  </Section>
                )}
              </div>
            </>
          )}
        </div>

        {/* ── RIGHT RAIL: Responders + Audit Log ── col ~3/12 */}
        <div className="w-72 shrink-0 flex flex-col overflow-hidden">

          {/* Responders block — fixed height */}
          <div className="shrink-0 border-b border-slate-800">
            <div className="px-3 py-2 border-b border-slate-800" style={{ background: "#0D1117" }}>
              <span className="text-xs font-mono text-slate-500 tracking-wider"># FIELD RESPONDERS</span>
            </div>
            {responders.map((r: any) => (
              <div key={r._id} className="px-3 py-2 border-b border-slate-800/40 flex items-center gap-2">
                <div
                  className={clsx("w-2 h-2 rounded-full shrink-0", r.status !== "idle" && "blink")}
                  style={{
                    background: r.status === "idle" ? "#374151"
                      : r.status === "enroute" ? "#F59E0B"
                      : "#06B6D4"
                  }}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-mono text-slate-300 truncate">{r.name}</div>
                  <div className="text-xs font-mono text-slate-600 truncate">{r.role} · {r.currentLocation}</div>
                </div>
                <span className={clsx(
                  "text-xs font-mono font-bold tracking-wider shrink-0",
                  r.status === "idle"     ? "text-slate-600"
                  : r.status === "enroute" ? "text-amber-400"
                  : "text-cyan-400"
                )}>
                  {r.status === "idle" ? "IDLE" : r.status === "enroute" ? "EN ROUTE" : "ON SCENE"}
                </span>
              </div>
            ))}
          </div>

          {/* Audit Log — scrollable */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="shrink-0 px-3 py-2 border-b border-slate-800" style={{ background: "#0D1117" }}>
              <span className="text-xs font-mono text-slate-500 tracking-wider"># MASTER AUDIT LOG</span>
              {auditLogs.length > 0 && (
                <span className="ml-2 text-xs font-mono text-slate-700">{auditLogs.length} entries</span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
              {auditLogs.length === 0 ? (
                <span className="text-xs font-mono text-slate-700 p-2">
                  {selectedId ? "No logs yet." : "Select an incident to view audit log."}
                </span>
              ) : (
                // Show oldest first (audit order) — reverse since query is desc
                [...auditLogs].reverse().map((log: any) => (
                  <div key={log._id} className="border-b border-slate-800/30 pb-1 last:border-0">
                    <div className="text-xs font-mono text-slate-600">
                      [{new Date(log.timestamp).toLocaleTimeString()}]{" "}
                      <span className="text-slate-500">{log.actor}</span>
                    </div>
                    <div className="text-xs font-mono text-slate-400 leading-relaxed">{log.message}</div>
                  </div>
                ))
              )}
              <div ref={auditBottomRef} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Sub-components ──────────────────────────────────────────────────────────

function MetricPill({ label, value, color, unit = "", className }: { label: string; value: number; color: string; unit?: string; className?: string }) {
  return (
    <div className={clsx("flex flex-col shrink-0", className)}>
      <span className="text-xs font-mono text-slate-600 tracking-widest">{label}</span>
      <span className="text-2xl font-mono font-bold tracking-wider" style={{ color }}>
        {String(value).padStart(2, "0")}{unit && <span className="text-sm ml-0.5">{unit}</span>}
      </span>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG];
  if (!cfg) return null;
  return (
    <div className={clsx(
      "flex items-center gap-1.5 px-3 py-1.5 border shrink-0",
      cfg.bg,
      status === "reported"   ? "border-red-500/30"
      : status === "dispatched" ? "border-amber-500/30"
      : status === "active"     ? "border-cyan-500/30"
      : "border-emerald-500/30"
    )}>
      {cfg.pulse && <span className="w-1.5 h-1.5 rounded-full blink" style={{ background: cfg.color }} />}
      <span className="text-xs font-mono font-bold tracking-wider" style={{ color: cfg.color }}>{cfg.label}</span>
    </div>
  );
}

function IncidentCard({ incident, isSelected, onClick }: { incident: Incident; isSelected: boolean; onClick: () => void }) {
  const cfg = STATUS_CONFIG[incident.status] ?? STATUS_CONFIG["reported"];
  const typeCfg = TYPE_CONFIG[incident.type] ?? TYPE_CONFIG["unknown"];
  const isReported = incident.status === "reported";
  return (
    <button
      onClick={onClick}
      className={clsx(
        "w-full text-left px-3 py-2.5 border-b border-slate-800 transition-all",
        isSelected ? "bg-slate-800/60 border-l-2 border-l-red-500/50" : "hover:bg-slate-800/20",
        isReported && "bg-red-950/20 border-l-2 border-l-red-500 animate-pulse"
      )}
    >
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1.5">
          <span className="text-sm">{typeCfg.icon}</span>
          <span className="text-xs font-mono font-bold text-white">{typeCfg.label}</span>
        </div>
        <div className="flex items-center gap-1">
          {cfg.pulse && <span className="w-1.5 h-1.5 rounded-full blink" style={{ background: cfg.color }} />}
          <span className="text-xs font-mono font-bold" style={{ color: cfg.color }}>{cfg.label}</span>
        </div>
      </div>
      <div className="text-xs font-mono text-slate-500">
        Block {incident.location.block} · Room {incident.location.room}
      </div>
      <div className="flex items-center justify-between mt-0.5">
        <span className="text-xs font-mono text-slate-600">
          {new Date(incident.createdAt).toLocaleTimeString()}
        </span>
        {incident.deduplicatedCount > 0 && (
          <span className="text-xs font-mono text-amber-400/70">+{incident.deduplicatedCount} merged</span>
        )}
      </div>
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-slate-800" style={{ background: "#0D1117" }}>
      <div className="px-3 py-1.5 border-b border-slate-800">
        <span className="text-xs font-mono text-slate-500 tracking-wider"># {title}</span>
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}
