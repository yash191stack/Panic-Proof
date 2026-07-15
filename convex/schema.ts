import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  incidents: defineTable({
    transcript: v.string(),
    type: v.union(
      v.literal("medical"),
      v.literal("fire"),
      v.literal("security"),
      v.literal("unknown")
    ),
    severity: v.union(
      v.literal("critical"),
      v.literal("high"),
      v.literal("medium")
    ),
    location: v.object({
      block: v.string(),
      floor: v.string(),
      room: v.string(),
      rawLocation: v.string(),
    }),
    affectedPeople: v.number(),
    status: v.union(
      v.literal("reported"),
      v.literal("dispatched"),
      v.literal("active"),
      v.literal("resolved")
    ),
    responderId: v.optional(v.id("responders")),
    aiRecommendations: v.array(v.string()),
    chaosReductionScore: v.number(),
    createdAt: v.number(),
    resolvedAt: v.optional(v.number()),
    deduplicatedCount: v.number(),
  })
    .index("by_status", ["status"])
    .index("by_type_status", ["type", "status"]),

  tasks: defineTable({
    incidentId: v.id("incidents"),
    title: v.string(),
    isCompleted: v.boolean(),
    assignedTo: v.string(),
  }).index("by_incident", ["incidentId"]),

  responders: defineTable({
    name: v.string(),
    role: v.string(),
    status: v.union(
      v.literal("idle"),
      v.literal("enroute"),
      v.literal("on_scene")
    ),
    currentLocation: v.string(),
  }).index("by_status", ["status"]),

  auditLogs: defineTable({
    incidentId: v.id("incidents"),
    message: v.string(),
    timestamp: v.number(),
    actor: v.string(),
  }).index("by_incident", ["incidentId"]),
});
