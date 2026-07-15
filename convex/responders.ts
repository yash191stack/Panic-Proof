import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const listResponders = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("responders").collect();
  },
});

export const updateResponderStatus = mutation({
  args: {
    id: v.id("responders"),
    status: v.union(
      v.literal("idle"),
      v.literal("enroute"),
      v.literal("on_scene")
    ),
    currentLocation: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      status: args.status,
      ...(args.currentLocation ? { currentLocation: args.currentLocation } : {}),
    });
  },
});

export const seedResponders = mutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("responders").collect();
    if (existing.length > 0) return { status: "already_seeded" };

    const responders = [
      { name: "Rajan Mehta", role: "Security Chief", status: "idle" as const, currentLocation: "Gate 1" },
      { name: "Dr. Priya Sharma", role: "Medical Officer", status: "idle" as const, currentLocation: "Medical Room, Block A" },
      { name: "Arjun Singh", role: "Security Guard", status: "idle" as const, currentLocation: "Block B Entrance" },
      { name: "Nurse Kavita", role: "First Responder", status: "idle" as const, currentLocation: "Block C, Floor 1" },
    ];

    for (const r of responders) {
      await ctx.db.insert("responders", r);
    }

    return { status: "seeded", count: responders.length };
  },
});
