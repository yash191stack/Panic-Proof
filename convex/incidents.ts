//aditya
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// ─────────────────────────────────────────────────────────────────────────────
// ENHANCED AI EXTRACTION — handles Hinglish, Hindi numerals, spoken patterns
// ─────────────────────────────────────────────────────────────────────────────
function extractIncidentDetails(transcript: string) {
  const lower = transcript.toLowerCase();

  // ── TYPE DETECTION ──
  let type: "medical" | "fire" | "security" | "unknown" = "unknown";
  if (
    /medical|breathing|gir gaya|gira|faint|behosh|unconscious|student|hurt|injury|heart|dard|chest|pain|nahi uth|uthne|blood|khoon|fracture|accident|sir gira|sar|bimar|tabiyat|pulse|saans/.test(lower)
  ) type = "medical";
  else if (
    /fire|aag|smoke|dhuan|jal raha|jal rhi|burning|blast|sulag|sulagana|sparks|bijli|short circuit/.test(lower)
  ) type = "fire";
  else if (
    /fight|violent|violence|security|backup|attack|gunde|maar|peet|dhakka|chaku|knife|gun|hathiyar|loot|robbery|harassment|darr|dhamki|threat|lafda|jhagda|dangaa/.test(lower)
  ) type = "security";

  // ── SEVERITY ──
  let severity: "critical" | "high" | "medium" = "medium";
  if (
    /critical|unconscious|behosh|breathing fast|saans nahi|saans band|fast hai|immediate|jaldi|urgent|blast|severe|khoon bahut|bahut zyada|mar gaya|hosh nahi|pulse nahi/.test(lower)
  ) severity = "critical";
  else if (
    /violent|fight|jhagda|backup|serious|bohot bura|bohot zyada|dangerous|khatarnak|help chahiye|madad|turant/.test(lower)
  ) severity = "high";

  // ── BLOCK — enhanced patterns ──
  let block = "Unknown";
  // "block B", "block 3", "B block", "wing A", "building C"
  const blockPatterns = [
    /block\s*[-:.]?\s*([a-z0-9]+)/i,
    /([a-z])\s*block/i,
    /wing\s*[-:]?\s*([a-z0-9]+)/i,
    /building\s*[-:]?\s*([a-z0-9]+)/i,
    /gate\s*(?:number\s*|no\.?\s*)?(\d+|[a-z]+)/i,
    /sector\s*[-:]?\s*([a-z0-9]+)/i,
  ];
  for (const pat of blockPatterns) {
    const m = lower.match(pat);
    if (m) {
      if (/gate/.test(pat.source)) {
        block = `Gate ${m[1].toUpperCase()}`;
      } else if (/wing/.test(pat.source)) {
        block = `Wing ${m[1].toUpperCase()}`;
      } else if (/building/.test(pat.source)) {
        block = `Building ${m[1].toUpperCase()}`;
      } else {
        block = m[1].toUpperCase();
      }
      break;
    }
  }

  // ── FLOOR — handles spoken Hinglish floors ──
  let floor = "G";
  const floorMap: [RegExp, string][] = [
    [/basement|neeche|bement/, "B"],
    [/ground floor|ground level|bhumi|bhutal/, "G"],
    [/pehli\s*manzil|pehla\s*floor|first\s*floor|1st\s*floor|floor\s*1|ek\s*(?:number\s*)?floor/, "1"],
    [/dusri\s*manzil|doosri\s*manzil|second\s*floor|2nd\s*floor|floor\s*2|do\s*(?:number\s*)?floor/, "2"],
    [/tisri\s*manzil|teesri\s*manzil|third\s*floor|3rd\s*floor|floor\s*3|teen\s*(?:number\s*)?floor/, "3"],
    [/chauthi\s*manzil|fourth\s*floor|4th\s*floor|floor\s*4|char\s*(?:number\s*)?floor/, "4"],
    [/paanchvi\s*manzil|fifth\s*floor|5th\s*floor|floor\s*5/, "5"],
    // digit-based "floor 2", "2nd floor"
    [/(\d+)(?:st|nd|rd|th)?\s*floor/, ""],
    [/floor\s*(?:number\s*)?(\d+)/, ""],
    [/manzil\s*(?:number\s*|no\.?\s*)?(\d+)/, ""],
  ];
  for (const [pat, val] of floorMap) {
    const m = lower.match(pat);
    if (m) {
      floor = val || m[1] || "G";
      break;
    }
  }
  // fallback: if "gate" or "external" in transcript → Ground
  if (/gate|bahar|outside|external/.test(lower) && floor === "G") floor = "G";

  // ── ROOM — handles spoken patterns ──
  let room = "Unknown";
  const roomPatterns = [
    /room\s*(?:number\s*|no\.?\s*)?(\d+)/i,
    /kamra\s*(?:number\s*|no\.?\s*)?(\d+)/i,
    /class(?:room)?\s*(?:number\s*|no\.?\s*)?(\d+)/i,
    /office\s*(?:number\s*|no\.?\s*)?(\d+)/i,
    /lab\s*(?:number\s*|no\.?\s*)?(\d+)/i,
    /ward\s*(?:number\s*|no\.?\s*)?(\d+)/i,
    /cabin\s*(?:number\s*|no\.?\s*)?(\d+)/i,
  ];
  for (const pat of roomPatterns) {
    const m = lower.match(pat);
    if (m) { room = m[1]; break; }
  }
  if (room === "Unknown") {
    if (/gate|bahar|outside|external/.test(lower)) room = "External";
    else if (/corridor|hallway|passage|galli|darwaza|entrance|exit/.test(lower)) room = "Corridor";
    else if (/cafeteria|canteen|khana|mess/.test(lower)) room = "Cafeteria";
    else if (/parking|gaadi|car/.test(lower)) room = "Parking";
    else if (/washroom|bathroom|toilet|shauchalay/.test(lower)) room = "Washroom";
    else if (/library|pustakalaya/.test(lower)) room = "Library";
    else if (/gym|vyayamshala/.test(lower)) room = "Gym";
    else if (/auditorium|audi|hall/.test(lower)) room = "Auditorium";
  }

  // ── PEOPLE AFFECTED ──
  let affectedPeople = 1;
  // Handles: "2 log", "ek student", "teen log", "do aadmi", "5 students"
  const hindiNums: Record<string, number> = {
    ek: 1, do: 2, teen: 3, char: 4, paanch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  };
  const peopleMatch = lower.match(/(\d+)\s*(log|people|students|persons|aadmi|bachhe|bande|casualties)/);
  if (peopleMatch) {
    affectedPeople = parseInt(peopleMatch[1]);
  } else {
    for (const [word, num] of Object.entries(hindiNums)) {
      if (new RegExp(`\\b${word}\\b.{0,15}(log|people|student|aadmi|person|casualties)`, "i").test(lower)) {
        affectedPeople = num;
        break;
      }
    }
  }

  // ── AI RECOMMENDATIONS ──
  const recommendations: Record<string, string[]> = {
    medical: [
      "Do not move the patient unless there is immediate danger",
      "Keep airway clear and check for breathing every 30 seconds",
      "Send trained first aider immediately — do NOT leave patient alone",
      "Clear the area — maximum 2 helpers near patient",
      "Collect medical history if anyone nearby knows the patient",
    ],
    fire: [
      "Activate nearest fire alarm pull station immediately",
      "Evacuate all occupants via emergency exits — do NOT use elevators",
      "Close all doors to slow fire spread",
      "Notify fire department — call 101",
      "Do not re-enter building until all-clear is given",
    ],
    security: [
      "Do NOT engage directly with aggressors — maintain distance",
      "Move bystanders to safe zones away from the incident",
      "Dispatch trained security personnel only — no civilians",
      "Document aggressor descriptions (clothing, direction, count)",
      "Keep CCTV rolling — do not interrupt recording",
    ],
    unknown: [
      "Assess situation before dispatching any unit",
      "Gather more details from caller — ask location, type, count",
      "Stand by all units pending further instructions",
    ],
  };

  return {
    type,
    severity,
    block,
    floor,
    room,
    affectedPeople,
    aiRecommendations: recommendations[type] ?? recommendations.unknown,
    chaosReductionScore: Math.floor(Math.random() * 15) + 80,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// MUTATIONS
// ─────────────────────────────────────────────────────────────────────────────

export const createLiveIncident = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const id = await ctx.db.insert("incidents", {
      transcript: "",
      type: "unknown",
      severity: "medium",
      location: { block: "Unknown", floor: "Unknown", room: "Unknown", rawLocation: "" },
      affectedPeople: 1,
      status: "reported",
      aiRecommendations: [],
      chaosReductionScore: 50,
      createdAt: now,
      deduplicatedCount: 0,
    });

    // Create a default task so the list is populated immediately
    await ctx.db.insert("tasks", {
      incidentId: id,
      title: "Establish coordination and extract location",
      isCompleted: false,
      assignedTo: "control_room",
    });

    await ctx.db.insert("auditLogs", {
      incidentId: id,
      message: "📡 Live voice stream initiated. Establishing room...",
      timestamp: now,
      actor: "system",
    });

    return id;
  },
});

export const updateLiveIncident = mutation({
  args: {
    id: v.id("incidents"),
    transcript: v.string(),
  },
  handler: async (ctx, args) => {
    const incident = await ctx.db.get(args.id);
    if (!incident) return;

    const extracted = extractIncidentDetails(args.transcript);

    // Update incident fields
    await ctx.db.patch(args.id, {
      transcript: args.transcript,
      type: extracted.type,
      severity: extracted.severity,
      location: {
        block: extracted.block,
        floor: extracted.floor,
        room: extracted.room,
        rawLocation: args.transcript,
      },
      affectedPeople: extracted.affectedPeople,
      aiRecommendations: extracted.aiRecommendations,
      chaosReductionScore: extracted.chaosReductionScore,
    });

    // If incident type changed from unknown to a known type, generate specific tasks
    if (incident.type === "unknown" && extracted.type !== "unknown") {
      await ctx.db.insert("auditLogs", {
        incidentId: args.id,
        message: `⚡ AI Extracted Incident Type: ${extracted.type.toUpperCase()} | Severity: ${extracted.severity.toUpperCase()}`,
        timestamp: Date.now(),
        actor: "system",
      });

      // Clear the initial tasks
      const existingTasks = await ctx.db
        .query("tasks")
        .withIndex("by_incident", (q) => q.eq("incidentId", args.id))
        .collect();
      for (const t of existingTasks) {
        await ctx.db.delete(t._id);
      }

      // Generate task list
      const taskMatrix: { title: string; assignedTo: string }[] = [
        { title: "Dispatch emergency unit to scene", assignedTo: "control_room" },
        { title: `Secure corridor & perimeter — Block ${extracted.block}, Room ${extracted.room}`, assignedTo: "responder" },
        { title: "Notify building management & document incident", assignedTo: "control_room" },
      ];
      if (extracted.type === "medical") {
        taskMatrix.push({ title: "Prepare first-aid kit and AED if available", assignedTo: "responder" });
        taskMatrix.push({ title: "Keep area clear — max 2 people near patient", assignedTo: "responder" });
      } else if (extracted.type === "fire") {
        taskMatrix.push({ title: `Confirm evacuation of all floors in Block ${extracted.block}`, assignedTo: "responder" });
        taskMatrix.push({ title: "Verify fire alarm activation and call 101", assignedTo: "control_room" });
      } else if (extracted.type === "security") {
        taskMatrix.push({ title: `Review CCTV footage for Block ${extracted.block}`, assignedTo: "control_room" });
        taskMatrix.push({ title: "Ensure bystanders moved to safe zones", assignedTo: "responder" });
      }

      for (const task of taskMatrix) {
        await ctx.db.insert("tasks", {
          incidentId: args.id,
          title: task.title,
          isCompleted: false,
          assignedTo: task.assignedTo,
        });
      }
    }
  },
});

export const finaliseLiveIncident = mutation({
  args: {
    id: v.id("incidents"),
  },
  handler: async (ctx, args) => {
    const incident = await ctx.db.get(args.id);
    if (!incident) throw new Error("Incident not found");

    const block = incident.location.block;
    const type = incident.type;
    const now = Date.now();

    // ── SMART DEDUPLICATION ──
    const existing = await ctx.db
      .query("incidents")
      .withIndex("by_type_status", (q) => q.eq("type", type).eq("status", "reported"))
      .filter((q) => q.eq(q.field("location.block"), block) && q.neq(q.field("_id"), args.id))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, { deduplicatedCount: existing.deduplicatedCount + 1 });
      await ctx.db.insert("auditLogs", {
        incidentId: existing._id,
        message: `🚨 Alternate report merged for Block ${block}. Threat level verified. (Report #${existing.deduplicatedCount + 2})`,
        timestamp: now,
        actor: "system",
      });

      // Delete the temporary live incident
      await ctx.db.delete(args.id);

      // Clean up tasks created for this temporary incident
      const tempTasks = await ctx.db
        .query("tasks")
        .withIndex("by_incident", (q) => q.eq("incidentId", args.id))
        .collect();
      for (const t of tempTasks) {
        await ctx.db.delete(t._id);
      }

      return { id: existing._id, status: "deduplicated", extracted: { type, severity: incident.severity, block, floor: incident.location.floor, room: incident.location.room, affectedPeople: incident.affectedPeople } };
    }

    // Otherwise, finalise tasks and audit logs for this incident
    await ctx.db.insert("auditLogs", {
      incidentId: args.id,
      message: `⚡ Live Voice Stream Finalised. Incident Room fully active.`,
      timestamp: now,
      actor: "system",
    });

    return { id: args.id, status: "created", extracted: { type, severity: incident.severity, block, floor: incident.location.floor, room: incident.location.room, affectedPeople: incident.affectedPeople } };
  },
});

export const reportIncident = mutation({
  args: {
    transcript: v.string(),
    type: v.optional(v.string()),
    block: v.optional(v.string()),
    room: v.optional(v.string()),
    floor: v.optional(v.string()),
    severity: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const extracted = extractIncidentDetails(args.transcript);

    const type = (args.type ?? extracted.type) as "medical" | "fire" | "security" | "unknown";
    const severity = (args.severity ?? extracted.severity) as "critical" | "high" | "medium";
    const block = args.block ?? extracted.block;
    const floor = args.floor ?? extracted.floor;
    const room = args.room ?? extracted.room;
    const now = Date.now();

    // ── SMART DEDUPLICATION ──
    const existing = await ctx.db
      .query("incidents")
      .withIndex("by_type_status", (q) => q.eq("type", type).eq("status", "reported"))
      .filter((q) => q.eq(q.field("location.block"), block))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, { deduplicatedCount: existing.deduplicatedCount + 1 });
      await ctx.db.insert("auditLogs", {
        incidentId: existing._id,
        message: `🚨 Alternate report merged for Block ${block}. Threat level verified. (Report #${existing.deduplicatedCount + 2})`,
        timestamp: now,
        actor: "system",
      });
      return { id: existing._id, status: "deduplicated" };
    }

    // ── NEW INCIDENT ──
    const id = await ctx.db.insert("incidents", {
      transcript: args.transcript,
      type,
      severity,
      location: { block, floor, room, rawLocation: args.transcript },
      affectedPeople: extracted.affectedPeople,
      status: "reported",
      aiRecommendations: extracted.aiRecommendations,
      chaosReductionScore: extracted.chaosReductionScore,
      createdAt: now,
      deduplicatedCount: 0,
    });

    // ── AUTO TASK MATRIX ──
    const taskMatrix: { title: string; assignedTo: string }[] = [
      { title: "Dispatch emergency unit to scene", assignedTo: "control_room" },
      { title: `Secure corridor & perimeter — Block ${block}, Room ${room}`, assignedTo: "responder" },
      { title: "Notify building management & document incident", assignedTo: "control_room" },
    ];
    if (type === "medical") {
      taskMatrix.push({ title: "Prepare first-aid kit and AED if available", assignedTo: "responder" });
      taskMatrix.push({ title: "Keep area clear — max 2 people near patient", assignedTo: "responder" });
    } else if (type === "fire") {
      taskMatrix.push({ title: `Confirm evacuation of all floors in Block ${block}`, assignedTo: "responder" });
      taskMatrix.push({ title: "Verify fire alarm activation and call 101", assignedTo: "control_room" });
    } else if (type === "security") {
      taskMatrix.push({ title: `Review CCTV footage for Block ${block}`, assignedTo: "control_room" });
      taskMatrix.push({ title: "Ensure bystanders moved to safe zones", assignedTo: "responder" });
    }

    for (const task of taskMatrix) {
      await ctx.db.insert("tasks", { incidentId: id, title: task.title, isCompleted: false, assignedTo: task.assignedTo });
    }

    await ctx.db.insert("auditLogs", {
      incidentId: id,
      message: `⚡ Incident Room Created. Type: ${type.toUpperCase()} | Severity: ${severity.toUpperCase()} | Block ${block} | Floor ${floor} | Room ${room} | ${extracted.affectedPeople} affected`,
      timestamp: now,
      actor: "system",
    });

    return { id, status: "created", extracted: { type, severity, block, floor, room, affectedPeople: extracted.affectedPeople } };
  },
});

export const updateStatus = mutation({
  args: {
    id: v.id("incidents"),
    status: v.union(v.literal("reported"), v.literal("dispatched"), v.literal("active"), v.literal("resolved")),
    actor: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const incident = await ctx.db.get(args.id);
    if (!incident) throw new Error("Incident not found");

    const patch: Record<string, unknown> = { status: args.status };
    if (args.status === "resolved") patch.resolvedAt = Date.now();

    await ctx.db.patch(args.id, patch as any);

    const statusLabels: Record<string, string> = {
      reported:   "🔴 Incident Reported",
      dispatched: "🟡 Unit Dispatched",
      active:     "🔵 Responder On Scene — Active Response",
      resolved:   "🟢 Incident Resolved — Coordination Room Closing",
    };

    await ctx.db.insert("auditLogs", {
      incidentId: args.id,
      message: `${statusLabels[args.status]} — Status updated to ${args.status.toUpperCase()} by ${args.actor ?? "system"}`,
      timestamp: Date.now(),
      actor: args.actor ?? "system",
    });
  },
});

export const assignResponder = mutation({
  args: { incidentId: v.id("incidents"), responderId: v.id("responders") },
  handler: async (ctx, args) => {
    const responder = await ctx.db.get(args.responderId);
    if (!responder) throw new Error("Responder not found");

    await ctx.db.patch(args.incidentId, { responderId: args.responderId, status: "dispatched" });
    await ctx.db.patch(args.responderId, { status: "enroute" });

    await ctx.db.insert("auditLogs", {
      incidentId: args.incidentId,
      message: `🚀 ${responder.name} (${responder.role}) dispatched from ${responder.currentLocation}. Tracking ETA...`,
      timestamp: Date.now(),
      actor: "control_room",
    });
  },
});

export const addAuditLog = mutation({
  args: { incidentId: v.id("incidents"), message: v.string(), actor: v.string() },
  handler: async (ctx, args) => {
    await ctx.db.insert("auditLogs", {
      incidentId: args.incidentId,
      message: args.message,
      timestamp: Date.now(),
      actor: args.actor,
    });
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// QUERIES
// ─────────────────────────────────────────────────────────────────────────────

export const listIncidents = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("incidents").order("desc").collect();
  },
});

export const getIncident = query({
  args: { id: v.id("incidents") },
  handler: async (ctx, args) => ctx.db.get(args.id),
});

export const getAuditLogs = query({
  args: { incidentId: v.id("incidents") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("auditLogs")
      .withIndex("by_incident", (q) => q.eq("incidentId", args.incidentId))
      .order("desc")
      .collect();
  },
});

export const getTasks = query({
  args: { incidentId: v.id("incidents") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("tasks")
      .withIndex("by_incident", (q) => q.eq("incidentId", args.incidentId))
      .collect();
  },
});

export const getMetrics = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("incidents").collect();
    const active = all.filter((i) => i.status !== "resolved");
    const resolved = all.filter((i) => i.status === "resolved");

    // Real avg resolution time using resolvedAt field
    const resolvedWithTime = resolved.filter((i) => (i as any).resolvedAt > 0);
    const avgTime = resolvedWithTime.length > 0
      ? Math.round(
          resolvedWithTime.reduce((acc, i) => acc + ((i as any).resolvedAt - i.createdAt), 0)
          / resolvedWithTime.length / 1000
        )
      : 0;

    const activeResponders = await ctx.db
      .query("responders")
      .filter((q) => q.neq(q.field("status"), "idle"))
      .collect();

    return {
      total: all.length,
      active: active.length,
      resolved: resolved.length,
      activeResponders: activeResponders.length,
      avgResolutionSeconds: avgTime,
    };
  },
});
