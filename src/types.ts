import type { Id } from "../convex/_generated/dataModel";

export type IncidentType = "medical" | "fire" | "security" | "unknown";
export type IncidentSeverity = "critical" | "high" | "medium";
export type IncidentStatus = "reported" | "dispatched" | "active" | "resolved";
export type ResponderStatus = "idle" | "enroute" | "on_scene";

export interface Incident {
  _id: Id<"incidents">;
  _creationTime: number;
  transcript: string;
  type: IncidentType;
  severity: IncidentSeverity;
  location: { block: string; floor: string; room: string; rawLocation: string };
  affectedPeople: number;
  status: IncidentStatus;
  responderId?: Id<"responders">;
  aiRecommendations: string[];
  chaosReductionScore: number;
  createdAt: number;
  deduplicatedCount: number;
}

export interface Task {
  _id: Id<"tasks">;
  _creationTime: number;
  incidentId: Id<"incidents">;
  title: string;
  isCompleted: boolean;
  assignedTo: string;
}

export interface Responder {
  _id: Id<"responders">;
  _creationTime: number;
  name: string;
  role: string;
  status: ResponderStatus;
  currentLocation: string;
}

export interface AuditLog {
  _id: Id<"auditLogs">;
  _creationTime: number;
  incidentId: Id<"incidents">;
  message: string;
  timestamp: number;
  actor: string;
}

export type AppView = "caller" | "control" | "responder";

export const STATUS_CONFIG: Record<IncidentStatus, { color: string; bg: string; label: string; pulse: boolean }> = {
  reported:   { color: "#EF4444", bg: "bg-red-500/10",    label: "REPORTED",   pulse: true },
  dispatched: { color: "#F59E0B", bg: "bg-amber-500/10",  label: "DISPATCHED", pulse: false },
  active:     { color: "#06B6D4", bg: "bg-cyan-500/10",   label: "ACTIVE",     pulse: true },
  resolved:   { color: "#10B981", bg: "bg-emerald-500/10",label: "RESOLVED",   pulse: false },
};

export const TYPE_CONFIG: Record<IncidentType, { icon: string; label: string; color: string }> = {
  medical:  { icon: "🏥", label: "MEDICAL",  color: "#EF4444" },
  fire:     { icon: "🔥", label: "FIRE",     color: "#F97316" },
  security: { icon: "🛡️", label: "SECURITY", color: "#F59E0B" },
  unknown:  { icon: "❓", label: "UNKNOWN",  color: "#6B7280" },
};

export const SEVERITY_CONFIG: Record<IncidentSeverity, { label: string; color: string }> = {
  critical: { label: "CRITICAL", color: "#EF4444" },
  high:     { label: "HIGH",     color: "#F59E0B" },
  medium:   { label: "MEDIUM",   color: "#06B6D4" },
};
