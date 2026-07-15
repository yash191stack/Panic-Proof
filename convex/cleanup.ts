import { mutation } from "./_generated/server";

// Dev-only cleanup — clears all incidents, tasks, auditLogs
export const clearAll = mutation({
  args: {},
  handler: async (ctx) => {
    const incidents = await ctx.db.query("incidents").collect();
    for (const i of incidents) await ctx.db.delete(i._id);

    const tasks = await ctx.db.query("tasks").collect();
    for (const t of tasks) await ctx.db.delete(t._id);

    const logs = await ctx.db.query("auditLogs").collect();
    for (const l of logs) await ctx.db.delete(l._id);

    return { cleared: { incidents: incidents.length, tasks: tasks.length, logs: logs.length } };
  },
});
