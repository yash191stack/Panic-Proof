import { mutation } from "./_generated/server";
import { v } from "convex/values";

export const toggleTask = mutation({
  args: {
    id: v.id("tasks"),
    incidentId: v.id("incidents"),
    actor: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const task = await ctx.db.get(args.id);
    if (!task) throw new Error("Task not found");

    const newState = !task.isCompleted;
    await ctx.db.patch(args.id, { isCompleted: newState });

    await ctx.db.insert("auditLogs", {
      incidentId: args.incidentId,
      message: newState
        ? `✅ Task completed: "${task.title}"`
        : `↩️ Task reopened: "${task.title}"`,
      timestamp: Date.now(),
      actor: args.actor ?? "responder",
    });
  },
});

export const addTask = mutation({
  args: {
    incidentId: v.id("incidents"),
    title: v.string(),
    assignedTo: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("tasks", {
      incidentId: args.incidentId,
      title: args.title,
      isCompleted: false,
      assignedTo: args.assignedTo,
    });
  },
});
