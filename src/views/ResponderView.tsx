import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Incident } from "../types";
import { TYPE_CONFIG, SEVERITY_CONFIG } from "../types";
import type { Id } from "../../convex/_generated/dataModel";
import clsx from "clsx";

export default function ResponderView() {
  const [selectedResponderId, setSelectedResponderId] = useState<Id<"responders"> | null>(null);
  const [notes, setNotes] = useState("");

  const incidents   = useQuery(api.incidents.listIncidents) ?? [];
  const responders  = useQuery(api.responders.listResponders) ?? [];
  
  const accepted = selectedResponderId 
    ? (incidents.find((i) => i.responderId === selectedResponderId && i.status !== "resolved") ?? null)
    : null;

  const tasks       = useQuery(api.incidents.getTasks, accepted ? { incidentId: accepted._id } : "skip") ?? [];
  const auditLogs   = useQuery(api.incidents.getAuditLogs, accepted ? { incidentId: accepted._id } : "skip") ?? [];

  const updateStatus        = useMutation(api.incidents.updateStatus);
  const updateResponderStatus = useMutation(api.responders.updateResponderStatus);
  const toggleTask          = useMutation(api.tasks.toggleTask);
  const assignResponder     = useMutation(api.incidents.assignResponder);

  const activeIncidents = incidents.filter((i) => i.status !== "resolved");
  const myResponder = responders.find((r) => r._id === selectedResponderId);

  const handleAccept = async (incident: Incident) => {
    if (selectedResponderId) {
      await assignResponder({ incidentId: incident._id, responderId: selectedResponderId });
    }
  };

  const macros = [
    { label: "DISPATCHED",  status: "dispatched" as const, respStatus: "enroute" as const,   color: "#F59E0B", icon: "🟡" },
    { label: "EN ROUTE",    status: "dispatched" as const, respStatus: "enroute" as const,   color: "#F59E0B", icon: "🚗" },
    { label: "ON SCENE",    status: "active" as const,     respStatus: "on_scene" as const,  color: "#06B6D4", icon: "🔵" },
    { label: "RESOLVED",    status: "resolved" as const,   respStatus: "idle" as const,      color: "#10B981", icon: "✅" },
  ];

  return (
    <div className="h-full flex" style={{ background: "#0B0F12" }}>

      {/* ── LEFT: Responder Selector + Incoming Incidents ── */}
      <div className="w-80 border-r border-slate-800 flex flex-col overflow-hidden">

        {/* Responder Selection */}
        <div className="border-b border-slate-800 p-3" style={{ background: "#0D1117" }}>
          <div className="text-xs font-mono text-slate-500 tracking-wider mb-2"># SELECT RESPONDER</div>
          <div className="flex flex-col gap-1">
            {responders.map((r: any) => (
              <button
                key={r._id}
                onClick={() => setSelectedResponderId(r._id)}
                className={clsx(
                  "text-left px-3 py-2 border text-xs font-mono transition-all",
                  selectedResponderId === r._id
                    ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-300"
                    : "border-slate-700 text-slate-500 hover:border-slate-500 hover:text-slate-300"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold">{r.name}</span>
                  <span className={clsx(
                    "text-xs tracking-wider",
                    r.status === "idle" ? "text-slate-600" :
                    r.status === "enroute" ? "text-amber-400" : "text-cyan-400"
                  )}>
                    {r.status.toUpperCase().replace("_", " ")}
                  </span>
                </div>
                <div className="text-slate-600">{r.role} · {r.currentLocation}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Incoming Incident Alerts */}
        <div className="flex-1 overflow-y-auto">
          <div className="px-3 py-2 border-b border-slate-800 sticky top-0 z-10" style={{ background: "#0D1117" }}>
            <span className="text-xs font-mono text-slate-500 tracking-wider"># INCOMING INCIDENTS</span>
            {activeIncidents.length > 0 && (
              <span className="ml-2 text-xs font-mono font-bold text-red-400 blink">{activeIncidents.length} ACTIVE</span>
            )}
          </div>

          {activeIncidents.length === 0 ? (
            <div className="p-4 text-center text-xs font-mono text-slate-700 mt-4">
              No active incidents.<br />Standing by...
            </div>
          ) : (
            activeIncidents.map((incident) => (
              <div
                key={incident._id}
                className={clsx(
                  "border-b border-slate-800 p-3",
                  accepted?._id === incident._id && "bg-cyan-500/5 border-l-2 border-l-cyan-500/50"
                )}
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span>{TYPE_CONFIG[incident.type].icon}</span>
                      <span className="text-xs font-mono font-bold text-white">{TYPE_CONFIG[incident.type].label}</span>
                    </div>
                    <div className="text-xs font-mono text-slate-500">
                      Block {incident.location.block} · Room {incident.location.room}
                    </div>
                    <div className="text-xs font-mono text-slate-600 mt-0.5">
                      {new Date(incident.createdAt).toLocaleTimeString()}
                    </div>
                  </div>
                  <span className={clsx(
                    "text-xs font-mono font-bold px-1.5 py-0.5",
                    incident.severity === "critical" ? "text-red-400 bg-red-500/10" :
                    incident.severity === "high" ? "text-amber-400 bg-amber-500/10" :
                    "text-cyan-400 bg-cyan-500/10"
                  )}>
                    {SEVERITY_CONFIG[incident.severity].label}
                  </span>
                </div>

                {(!accepted || accepted._id !== incident._id) ? (
                  <button
                    onClick={() => handleAccept(incident)}
                    disabled={!selectedResponderId}
                    className={clsx(
                      "w-full py-1.5 text-xs font-mono font-bold border tracking-wider transition-all",
                      selectedResponderId
                        ? "border-red-500/50 text-red-400 hover:bg-red-500/10"
                        : "border-slate-700 text-slate-700 cursor-not-allowed"
                    )}
                  >
                    {selectedResponderId ? "⚡ ACCEPT INCIDENT" : "Select responder first"}
                  </button>
                ) : (
                  <div className="text-xs font-mono text-cyan-400 font-bold text-center py-1">
                    ✓ ACCEPTED
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── RIGHT: Accepted Incident Terminal ── */}
      <div className="flex-1 overflow-y-auto">
        {!accepted ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <div className="text-4xl mb-3">🚨</div>
              <div className="text-xs font-mono text-slate-700">Accept an incident to view operational terminal.</div>
            </div>
          </div>
        ) : (
          <div className="p-4 flex flex-col gap-4 max-w-2xl">

            {/* Incident Card */}
            <div className="border border-slate-700" style={{ background: "#131A20" }}>
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{TYPE_CONFIG[accepted.type].icon}</span>
                  <div>
                    <div className="text-sm font-mono font-bold text-white tracking-wider">
                      {TYPE_CONFIG[accepted.type].label} — BLOCK {accepted.location.block}
                    </div>
                    <div className="text-xs font-mono text-slate-500">
                      Floor {accepted.location.floor} · Room {accepted.location.room} · {accepted.affectedPeople} person(s)
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-xs font-mono font-bold text-white"
                    style={{ color: SEVERITY_CONFIG[accepted.severity].color }}>
                    {SEVERITY_CONFIG[accepted.severity].label}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    {new Date(accepted.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              </div>
              <div className="px-4 py-3">
                <div className="text-xs font-mono text-slate-500 mb-1"># CALLER TRANSCRIPT</div>
                <p className="text-xs font-mono text-slate-400 italic leading-relaxed">"{accepted.transcript}"</p>
              </div>
            </div>

            {/* AI Recommendations */}
            <div className="border border-amber-500/20 bg-amber-500/5">
              <div className="px-3 py-2 border-b border-amber-500/20">
                <span className="text-xs font-mono text-amber-400 tracking-wider"># AI FIELD RECOMMENDATIONS</span>
              </div>
              <div className="p-3 flex flex-col gap-1">
                {accepted.aiRecommendations.map((rec, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="text-xs font-mono text-amber-400 mt-0.5">{String(i + 1).padStart(2, "0")}.</span>
                    <span className="text-xs font-mono text-amber-200/70">{rec}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Status Macro Buttons */}
            <div className="border border-slate-800" style={{ background: "#0D1117" }}>
              <div className="px-3 py-2 border-b border-slate-800">
                <span className="text-xs font-mono text-slate-500 tracking-wider"># STATUS MACROS</span>
              </div>
              <div className="p-3 grid grid-cols-2 gap-2">
                {macros.map(({ label, status, respStatus, color, icon }) => (
                  <button
                    key={label}
                    disabled={accepted.status === status && label !== "ON SCENE"}
                    onClick={async () => {
                      await updateStatus({ id: accepted._id, status, actor: myResponder?.name ?? "responder" });
                      if (selectedResponderId) {
                        await updateResponderStatus({ id: selectedResponderId, status: respStatus });
                      }
                    }}
                    className={clsx(
                      "py-3 text-xs font-mono font-bold border tracking-wider transition-all flex items-center justify-center gap-2",
                      accepted.status === status
                        ? "opacity-40 cursor-not-allowed border-slate-700"
                        : "border-slate-700 text-slate-400 hover:border-current hover:bg-current/5 cursor-pointer"
                    )}
                    style={{ color: accepted.status !== status ? color : undefined }}
                  >
                    <span>{icon}</span>
                    <span>[{label}]</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Task Checklist */}
            <div className="border border-slate-800" style={{ background: "#0D1117" }}>
              <div className="px-3 py-2 border-b border-slate-800">
                <span className="text-xs font-mono text-slate-500 tracking-wider"># FIELD TASKS</span>
              </div>
              <div className="p-3 flex flex-col gap-1">
                {tasks.map((task: any) => (
                  <button
                    key={task._id}
                    onClick={() => toggleTask({ id: task._id, incidentId: accepted._id, actor: myResponder?.name })}
                    className={clsx(
                      "flex items-center gap-3 py-2 px-2 border border-slate-800/50 text-left transition-all hover:border-slate-700",
                      task.isCompleted && "opacity-50"
                    )}
                  >
                    <span className={clsx(
                      "w-4 h-4 border flex items-center justify-center text-xs shrink-0",
                      task.isCompleted ? "border-emerald-500 bg-emerald-500/20 text-emerald-400" : "border-slate-600"
                    )}>
                      {task.isCompleted && "✓"}
                    </span>
                    <span className={clsx(
                      "text-xs font-mono flex-1",
                      task.isCompleted ? "line-through text-slate-600" : "text-slate-300"
                    )}>
                      {task.title}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Notes */}
            <div className="border border-slate-800" style={{ background: "#0D1117" }}>
              <div className="px-3 py-2 border-b border-slate-800">
                <span className="text-xs font-mono text-slate-500 tracking-wider"># FIELD NOTES</span>
              </div>
              <div className="p-3 flex gap-2">
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Enter field observation..."
                  className="flex-1 bg-transparent border border-slate-700 px-3 py-2 text-xs font-mono text-slate-300 placeholder-slate-600 focus:outline-none focus:border-slate-500"
                />
                <button
                  onClick={() => { if (notes.trim()) setNotes(""); }}
                  className="px-3 py-2 border border-slate-700 text-xs font-mono text-slate-400 hover:border-slate-500"
                >
                  LOG
                </button>
              </div>
            </div>

            {/* Recent Audit */}
            <div className="border border-slate-800" style={{ background: "#0D1117" }}>
              <div className="px-3 py-2 border-b border-slate-800">
                <span className="text-xs font-mono text-slate-500 tracking-wider"># AUDIT LOG (LIVE)</span>
              </div>
              <div className="p-2 max-h-40 overflow-y-auto flex flex-col gap-0.5">
                {auditLogs.slice(0, 8).map((log: any) => (
                  <div key={log._id} className="text-xs font-mono text-slate-500 leading-relaxed">
                    <span className="text-slate-700">[{new Date(log.timestamp).toLocaleTimeString()}]</span> {log.message}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
