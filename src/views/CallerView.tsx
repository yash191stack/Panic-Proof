import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import clsx from "clsx";

type CallerStatus = "IDLE" | "LISTENING" | "EXTRACTING" | "COORD_ROOM_LIVE";

interface CallerViewProps {
  lagMode: boolean;
}

// ── Strict Indoor Micro-Location Engine ─────────────────────────────────────────
function getIndoorMicroLocation(transcript: string): string {
  const text = transcript.trim();
  if (!text) {
    return "Awaiting voice input or demo scenario...";
  }

  const lower = text.toLowerCase();

  // ── BLOCK ──
  let block = "";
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
      if (/gate/.test(pat.source)) block = `Gate ${m[1].toUpperCase()}`;
      else if (/wing/.test(pat.source)) block = `Wing ${m[1].toUpperCase()}`;
      else if (/building/.test(pat.source)) block = `Building ${m[1].toUpperCase()}`;
      else block = `Block ${m[1].toUpperCase()}`;
      break;
    }
  }

  // ── FLOOR ──
  let floor = "";
  const floorMap: [RegExp, string][] = [
    [/basement|neeche|bement/, "Basement"],
    [/ground floor|ground level|bhumi|bhutal/, "Ground Floor"],
    [/pehli\s*manzil|pehla\s*floor|first\s*floor|1st\s*floor|floor\s*1|ek\s*(?:number\s*)?floor/, "Floor 1"],
    [/dusri\s*manzil|doosri\s*manzil|second\s*floor|2nd\s*floor|floor\s*2|do\s*(?:number\s*)?floor/, "Floor 2"],
    [/tisri\s*manzil|teesri\s*manzil|third\s*floor|3rd\s*floor|floor\s*3|teen\s*(?:number\s*)?floor/, "Floor 3"],
    [/chauthi\s*manzil|fourth\s*floor|4th\s*floor|floor\s*4|char\s*(?:number\s*)?floor/, "Floor 4"],
    [/paanchvi\s*manzil|fifth\s*floor|5th\s*floor|floor\s*5/, "Floor 5"],
    [/(\d+)(?:st|nd|rd|th)?\s*floor/, "Floor $1"],
    [/floor\s*(?:number\s*)?(\d+)/, "Floor $1"],
    [/manzil\s*(?:number\s*|no\.?\s*)?(\d+)/, "Floor $1"],
  ];
  for (const [pat, val] of floorMap) {
    const m = lower.match(pat);
    if (m) {
      if (val.includes("$1")) {
        floor = val.replace("$1", m[1]);
      } else {
        floor = val;
      }
      break;
    }
  }

  // ── ROOM ──
  let room = "";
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
    if (m) { room = `Room ${m[1]}`; break; }
  }
  if (!room) {
    if (/gate|bahar|outside|external/.test(lower)) room = "Room External";
    else if (/corridor|hallway|passage|galli|darwaza|entrance|exit/.test(lower)) room = "Room Corridor";
    else if (/cafeteria|canteen|khana|mess/.test(lower)) room = "Room Cafeteria";
    else if (/parking|gaadi|car/.test(lower)) room = "Room Parking";
    else if (/washroom|bathroom|toilet|shauchalay/.test(lower)) room = "Room Washroom";
    else if (/library|pustakalaya/.test(lower)) room = "Room Library";
    else if (/gym|vyayamshala/.test(lower)) room = "Room Gym";
    else if (/auditorium|audi|hall/.test(lower)) room = "Room Auditorium";
  }

  const parts = [];
  if (block) parts.push(block);
  if (floor) parts.push(floor);
  if (room) parts.push(room);

  return parts.length > 0 ? parts.join(", ") : "Block Unknown, Floor Unknown, Room Unknown";
}

export default function CallerView({ lagMode }: CallerViewProps) {
  const [status, setStatus]           = useState<CallerStatus>("IDLE");
  const [micLive, setMicLive]         = useState(false);
  const [transcript, setTranscript]   = useState("");
  const [extracted, setExtracted]     = useState<Record<string, string> | null>(null);
  const [logs, setLogs]               = useState<string[]>([
    `[${new Date().toLocaleTimeString()}] PanicProof ONLINE`,
    `[${new Date().toLocaleTimeString()}] Waiting for emergency trigger...`,
  ]);

  const finalRef       = useRef("");        // accumulates all confirmed speech
  const interimRef     = useRef("");        // current in-progress word
  const recognitionRef = useRef<any>(null);
  const statusRef      = useRef<CallerStatus>("IDLE");
  const logEndRef      = useRef<HTMLDivElement>(null);
  const activeIncidentIdRef = useRef<string | null>(null);

  const incidents = useQuery(api.incidents.listIncidents) ?? [];
  const latestIncident = incidents[0] ?? null;

  const createLiveIncident = useMutation(api.incidents.createLiveIncident);
  const updateLiveIncident = useMutation(api.incidents.updateLiveIncident);
  const finaliseLiveIncident = useMutation(api.incidents.finaliseLiveIncident);
  const reportIncident = useMutation(api.incidents.reportIncident);

  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { logEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [logs]);

  const addLog = useCallback((msg: string) => {
    setLogs(p => [...p.slice(-50), `[${new Date().toLocaleTimeString()}] ${msg}`]);
    console.log("[PanicProof]", msg);
  }, []);

  // ── Check SpeechRecognition on mount ────────────────────────────────────
  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      addLog("❌ SpeechRecognition NOT available in this browser!");
      addLog("👉 Please open in Chrome or Edge");
    } else {
      addLog("✅ Speech engine ready — Chrome detected");
    }
  }, [addLog]);

  // ── Sync with latest incident reactively ───────────────────────────────
  useEffect(() => {
    if (latestIncident) {
      const isRecent = Date.now() - latestIncident.createdAt < 6000;
      if (isRecent && statusRef.current === "IDLE" && latestIncident.status === "reported") {
        setTranscript(latestIncident.transcript);
        setStatus("COORD_ROOM_LIVE");
        setExtracted({
          "TYPE":     (latestIncident.type ?? "unknown").toUpperCase(),
          "SEVERITY": (latestIncident.severity ?? "—").toUpperCase(),
          "BLOCK":    latestIncident.location.block ?? "—",
          "FLOOR":    latestIncident.location.floor ?? "—",
          "ROOM":     latestIncident.location.room ?? "—",
          "PEOPLE":   String(latestIncident.affectedPeople ?? 1),
          "LOCATION": `${latestIncident.location.block}, Floor ${latestIncident.location.floor}, Room ${latestIncident.location.room}`,
        });
        addLog(`⚡ Auto-synced with active incident: ...${latestIncident._id.slice(-8)}`);
      }
    }
  }, [latestIncident, addLog]);

  // ── Submit to Convex ─────────────────────────────────────────────────────
  const submit = useCallback(async (text: string) => {
    const t = text.trim();
    if (!t) {
      addLog("❌ Nothing to submit — transcript is empty");
      setStatus("IDLE"); statusRef.current = "IDLE";
      return;
    }

    setStatus("EXTRACTING"); statusRef.current = "EXTRACTING";
    addLog(`⏳ Submitting: "${t.slice(0, 60)}..."`);

    if (lagMode) {
      addLog("⚠ Lag simulation: +2.5s delay");
      await new Promise(r => setTimeout(r, 2500));
    }

    try {
      let result;
      if (activeIncidentIdRef.current) {
        // We already have a live incident! Let's update it one last time and finalise it.
        await updateLiveIncident({ id: activeIncidentIdRef.current as any, transcript: t });
        result = await finaliseLiveIncident({ id: activeIncidentIdRef.current as any }) as any;
      } else {
        // Fallback or demo scenarios clicked: create a new incident directly
        result = await reportIncident({ transcript: t }) as any;
      }

      if (result.status === "deduplicated") {
        addLog("⚠ Duplicate detected — merged into existing incident");
      } else {
        addLog(`✅ INCIDENT CREATED — ID: ${String(result.id).slice(-8)}`);
      }

      if (result.extracted) {
        const e = result.extracted;
        setExtracted({
          "TYPE":     (e.type ?? "unknown").toUpperCase(),
          "SEVERITY": (e.severity ?? "—").toUpperCase(),
          "BLOCK":    e.block ?? "—",
          "FLOOR":    e.floor ?? "—",
          "ROOM":     e.room ?? "—",
          "PEOPLE":   String(e.affectedPeople ?? 1),
          "LOCATION": `${e.block}, Floor ${e.floor}, Room ${e.room}`,
        });
        addLog(`⚡ Extracted: ${e.type?.toUpperCase()} | Block ${e.block} | Floor ${e.floor} | Room ${e.room}`);
      }

      setStatus("COORD_ROOM_LIVE"); statusRef.current = "COORD_ROOM_LIVE";
      addLog("🚨 COORD ROOM LIVE — check CONTROL ROOM tab now!");
      activeIncidentIdRef.current = null;
    } catch (err) {
      addLog(`❌ Submit error: ${String(err).slice(0, 100)}`);
      setStatus("IDLE"); statusRef.current = "IDLE";
    }
  }, [lagMode, updateLiveIncident, finaliseLiveIncident, reportIncident, addLog]);

  // ── Start voice recognition ──────────────────────────────────────────────
  const startListening = useCallback(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      addLog("❌ No SpeechRecognition — type your emergency below");
      return;
    }

    // Stop any previous instance
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch {}
      recognitionRef.current = null;
    }

    const r = new SR();
    recognitionRef.current = r;
    r.lang           = "hi-IN";   // Hindi-first → handles Hinglish best
    r.continuous     = true;
    r.interimResults = true;

    r.onstart = () => {
      setMicLive(true);
      addLog("🎙 MIC IS LIVE — boliye abhi!");
    };

    r.onresult = (ev: any) => {
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const chunk = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) {
          finalRef.current += chunk + " ";
        } else {
          interim = chunk;
        }
      }
      interimRef.current = interim;
      const display = (finalRef.current + interim).trim();
      setTranscript(display);

      // Stream to Convex in real time!
      if (activeIncidentIdRef.current) {
        updateLiveIncident({ id: activeIncidentIdRef.current as any, transcript: display })
          .catch(console.error);
      }
    };

    r.onerror = (ev: any) => {
      if (ev.error === "not-allowed" || ev.error === "permission-denied") {
        addLog("🚫 MIC BLOCKED — address bar mein lock icon pe click karke Allow karo");
        setMicLive(false);
        setStatus("IDLE"); statusRef.current = "IDLE";
      } else if (ev.error === "network") {
        addLog("🌐 Network error — internet connection check karo");
      }
    };

    r.onend = () => {
      setMicLive(false);
      if (statusRef.current === "LISTENING") {
        try {
          r.start();
          setMicLive(true);
        } catch {
          addLog("⚠ Mic paused — restart karne ke liye STOP dabao phir dobara START");
        }
      }
    };

    try {
      r.start();
    } catch (e) {
      addLog(`❌ Could not start mic: ${e}`);
    }
  }, [addLog, updateLiveIncident]);

  // ── Button toggle ────────────────────────────────────────────────────────
  const handleToggle = useCallback(() => {
    if (statusRef.current === "IDLE") {
      finalRef.current = "";
      interimRef.current = "";
      setTranscript("");
      setExtracted(null);
      setStatus("LISTENING"); statusRef.current = "LISTENING";
      addLog("🔴 Starting live session...");

      // Force Convex mutation on trigger that instantly updates status to reported
      createLiveIncident().then((id) => {
        activeIncidentIdRef.current = id;
        addLog(`📡 Live Incident Registered: ...${id.slice(-8)}`);
        startListening();
      }).catch((e) => {
        addLog(`❌ Failed to register incident: ${e}`);
        setStatus("IDLE"); statusRef.current = "IDLE";
      });

    } else if (statusRef.current === "LISTENING") {
      addLog("⏹ Recording stopped — submitting...");
      if (recognitionRef.current) {
        recognitionRef.current.onend = () => {
          setMicLive(false);
          const text = finalRef.current.trim() || transcript.trim();
          submit(text);
        };
        try { recognitionRef.current.stop(); } catch { submit(transcript.trim()); }
      } else {
        submit(transcript.trim());
      }
    }
  }, [createLiveIncident, startListening, submit, addLog, transcript]);

  const reset = useCallback(() => {
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch {}
      recognitionRef.current = null;
    }
    finalRef.current = "";
    interimRef.current = "";
    setTranscript("");
    setExtracted(null);
    setMicLive(false);
    setStatus("IDLE"); statusRef.current = "IDLE";
    activeIncidentIdRef.current = null;
    setLogs([`[${new Date().toLocaleTimeString()}] Reset — ready.`]);
  }, []);

  const isRecording = status === "LISTENING";
  const isDisabled  = status === "EXTRACTING" || status === "COORD_ROOM_LIVE";
  const displayLocation = getIndoorMicroLocation(transcript);

  return (
    <div className="h-full overflow-y-auto" style={{ background: "#0B0F12" }}>
      <div className="flex justify-center p-6">
        <div className="w-full max-w-2xl flex flex-col gap-4">

          {/* ── LOCATION BAR ─────────────────────────────────────────── */}
          <div
            className="border border-slate-700 px-4 py-3 flex items-start gap-3"
            style={{ background: "#0D1117" }}
          >
            <span className="text-lg shrink-0">📍</span>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-mono text-slate-500 mb-0.5 tracking-widest">YOUR INDOOR MICRO-LOCATION</div>
              <div className={clsx(
                "text-sm font-mono font-bold leading-snug",
                transcript ? "text-emerald-300" : "text-amber-400"
              )}>
                {displayLocation}
              </div>
            </div>
          </div>

          {/* ── BIG TRIGGER BUTTON ───────────────────────────────────── */}
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="relative flex items-center justify-center">
              {isRecording && (
                <>
                  <span className="absolute rounded-full bg-red-500 opacity-10 animate-ping"
                        style={{ width: 280, height: 280, animationDuration: "1s" }} />
                  <span className="absolute rounded-full bg-red-500 opacity-10 animate-ping"
                        style={{ width: 220, height: 220, animationDuration: "1.6s" }} />
                </>
              )}
              <button
                onClick={handleToggle}
                disabled={isDisabled}
                style={{ width: 180, height: 180 }}
                className={clsx(
                  "relative flex flex-col items-center justify-center gap-2 select-none transition-all duration-200 border-2 font-mono",
                  isRecording   && "border-red-500 bg-red-500/10 scale-105",
                  !isRecording && !isDisabled && "border-red-500/50 hover:border-red-500 hover:bg-red-500/5 cursor-pointer",
                  status === "EXTRACTING"      && "border-amber-500/50 bg-amber-500/5 cursor-wait",
                  status === "COORD_ROOM_LIVE" && "border-emerald-500/50 bg-emerald-500/5",
                )}
              >
                <span className="text-5xl">
                  {status === "IDLE"            && "🎙️"}
                  {status === "LISTENING"       && "🔴"}
                  {status === "EXTRACTING"      && "⚡"}
                  {status === "COORD_ROOM_LIVE" && "✅"}
                </span>
                <span className={clsx("text-xs font-bold tracking-widest",
                  status === "IDLE"            && "text-red-400",
                  status === "LISTENING"       && "text-red-300",
                  status === "EXTRACTING"      && "text-amber-400",
                  status === "COORD_ROOM_LIVE" && "text-emerald-400",
                )}>
                  {status === "IDLE"            && "START"}
                  {status === "LISTENING"       && "STOP & SEND"}
                  {status === "EXTRACTING"      && "PROCESSING..."}
                  {status === "COORD_ROOM_LIVE" && "ROOM LIVE"}
                </span>
                {isRecording && (
                  <span className={clsx("text-xs font-mono",
                    micLive ? "text-red-400" : "text-amber-400"
                  )}>
                    {micLive ? "● recording" : "● starting..."}
                  </span>
                )}
              </button>
            </div>

            {/* Status pills */}
            <div className="flex items-center gap-1 text-xs font-mono">
              {(["IDLE","LISTENING","EXTRACTING","COORD_ROOM_LIVE"] as CallerStatus[]).map((s, i, arr) => (
                <span key={s} className="flex items-center gap-1">
                  <span className={clsx(
                    status === s ? "font-bold" : "text-slate-800",
                    status === s && s === "IDLE"            && "text-slate-500",
                    status === s && s === "LISTENING"       && "text-red-400",
                    status === s && s === "EXTRACTING"      && "text-amber-400",
                    status === s && s === "COORD_ROOM_LIVE" && "text-emerald-400",
                  )}>[{s}]</span>
                  {i < arr.length - 1 && <span className="text-slate-800">→</span>}
                </span>
              ))}
            </div>
          </div>

          {/* ── LIVE TRANSCRIPT ──────────────────────────────────────── */}
          <div className="border border-slate-700" style={{ background: "#0D1117" }}>
            <div className="px-3 py-2 border-b border-slate-700 flex items-center justify-between">
              <span className="text-xs font-mono text-slate-400 tracking-widest"># LIVE TRANSCRIPT</span>
              <div className="flex items-center gap-3">
                {isRecording && (
                  <span className={clsx("text-xs font-mono font-bold",
                    micLive ? "text-red-400 animate-pulse" : "text-amber-400"
                  )}>
                    {micLive ? "● MIC LIVE" : "● STARTING..."}
                  </span>
                )}
                {transcript && !isDisabled && (
                  <button
                    onClick={() => { finalRef.current = ""; setTranscript(""); }}
                    className="text-xs font-mono text-slate-600 hover:text-slate-400"
                  >
                    [CLEAR]
                  </button>
                )}
              </div>
            </div>
            <div className="p-4 min-h-24">
              {transcript ? (
                <p className="text-base font-mono text-white leading-relaxed whitespace-pre-wrap">
                  {transcript}
                  {micLive && <span className="text-red-400 ml-1">█</span>}
                </p>
              ) : (
                <p className="text-sm font-mono italic" style={{ color: "#2D3748" }}>
                  {isRecording
                    ? "🎙 Boliye... yahan words aayenge..."
                    : "Transcript yahan dikhega jab aap bolenge."}
                </p>
              )}
            </div>
            {transcript && (
              <div className="px-3 py-1.5 border-t border-slate-800 text-xs font-mono text-slate-600">
                {transcript.trim().split(/\s+/).filter(Boolean).length} words
              </div>
            )}
          </div>

          {/* ── DEMO SCENARIOS ───────────────────────────────────────── */}
          {!isDisabled && (
            <div className="border border-amber-500/30" style={{ background: "#0D0B00" }}>
              <div className="px-3 py-2 border-b border-amber-500/20 flex items-center gap-2">
                <span className="text-xs font-mono text-amber-400 font-bold tracking-widest">⚡ DEMO SCENARIOS</span>
                <span className="text-xs font-mono text-amber-400/40">— Instantly submit preset emergencies</span>
              </div>
              <div className="p-3 grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    const s = "Help, Block B second floor pe ek student gir gaya hai, breathing fast hai, room 214, jaldi koi bhejo.";
                    finalRef.current = s;
                    setTranscript(s);
                    addLog("🎬 Scenario A triggered");
                    submit(s);
                  }}
                  className="px-3 py-2.5 border border-amber-500/50 text-amber-300 text-xs font-mono font-bold hover:bg-amber-500/10 transition-colors text-left"
                >
                  🏥 SCENARIO A<br />
                  <span className="font-normal text-amber-400/60">Medical · Block B · Floor 2 · Room 214</span>
                </button>
                <button
                  onClick={() => {
                    const s = "Suniyye, Gate number 1 ke paas do log bohot violent ho rhe hain, fight ho rhi h yahan pe immediate backup chahiye!";
                    finalRef.current = s;
                    setTranscript(s);
                    addLog("🎬 Scenario B triggered");
                    submit(s);
                  }}
                  className="px-3 py-2.5 border border-red-500/50 text-red-300 text-xs font-mono font-bold hover:bg-red-500/10 transition-colors text-left"
                >
                  🛡️ SCENARIO B<br />
                  <span className="font-normal text-red-400/60">Security · Gate 1 · External</span>
                </button>
              </div>
            </div>
          )}

          {/* ── TEXT INPUT (fallback) ─────────────────────────────────── */}
          {!isDisabled && (
            <form
              onSubmit={e => { e.preventDefault(); submit(finalRef.current.trim() || transcript.trim()); }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={transcript}
                onChange={async (e) => {
                  const val = e.target.value;
                  setTranscript(val);
                  finalRef.current = val;

                  // Stream typing to Convex
                  if (statusRef.current === "IDLE" && val.trim().length > 0) {
                    setStatus("LISTENING"); statusRef.current = "LISTENING";
                    addLog("✍ Typing started...");
                    try {
                      const id = await createLiveIncident();
                      activeIncidentIdRef.current = id;
                      addLog(`📡 Live Incident Registered: ...${id.slice(-8)}`);
                      await updateLiveIncident({ id: id as any, transcript: val });
                    } catch (err) {
                      addLog(`❌ Failed to register incident: ${err}`);
                      setStatus("IDLE"); statusRef.current = "IDLE";
                    }
                  } else if (activeIncidentIdRef.current) {
                    updateLiveIncident({ id: activeIncidentIdRef.current as any, transcript: val })
                      .catch(console.error);
                  }
                }}
                placeholder="Ya type karo emergency yahan..."
                className="flex-1 px-3 py-2 text-sm font-mono text-slate-200 border border-slate-700 focus:outline-none focus:border-red-500/50 placeholder-slate-700"
                style={{ background: "#0D1117" }}
              />
              <button
                type="submit"
                disabled={!transcript.trim()}
                className="px-5 py-2 border border-red-500/60 text-red-400 text-xs font-mono font-bold hover:bg-red-500/10 disabled:opacity-30 disabled:cursor-not-allowed shrink-0 transition-colors"
              >
                SUBMIT
              </button>
            </form>
          )}

          {/* ── AI EXTRACTED CHIPS ───────────────────────────────────── */}
          {extracted && (
            <div className="border border-emerald-500/40" style={{ background: "#060F0A" }}>
              <div className="px-3 py-2 border-b border-emerald-500/20">
                <span className="text-xs font-mono text-emerald-400 font-bold tracking-widest">
                  ⚡ AI EXTRACTED DATA
                </span>
              </div>
              <div className="p-3 grid grid-cols-2 gap-2">
                {Object.entries(extracted).map(([k, v]) => (
                  <div key={k} className="border border-slate-700 px-3 py-2" style={{ background: "#131A20" }}>
                    <div className="text-xs font-mono text-slate-500 mb-0.5">{k}</div>
                    <div className={clsx(
                      "text-sm font-mono font-bold tracking-wide",
                      k === "LOCATION" ? "text-slate-200 text-xs" : "text-white"
                    )}>{v}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── SYSTEM LOG ───────────────────────────────────────────── */}
          <div className="border border-slate-800" style={{ background: "#06080A" }}>
            <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-mono text-slate-600 tracking-widest"># SYSTEM LOG</span>
              {!isDisabled && (
                <button onClick={reset} className="text-xs font-mono text-slate-700 hover:text-red-400 transition-colors">
                  [RESET]
                </button>
              )}
            </div>
            <div className="p-3 h-40 overflow-y-auto flex flex-col gap-0.5">
              {logs.map((l, i) => (
                <div key={i} className={clsx(
                  "text-xs font-mono leading-relaxed",
                  l.includes("✅") || l.includes("LIVE") ? "text-emerald-400/80"
                  : l.includes("❌") || l.includes("🚫") ? "text-red-400/80"
                  : l.includes("⚠") ? "text-amber-400/80"
                  : l.includes("🎙") || l.includes("🔴") || l.includes("MIC") ? "text-red-300/80"
                  : l.includes("") ? "text-cyan-400/70"
                  : l.includes("⚡") ? "text-emerald-300/70"
                  : "text-slate-600"
                )}>{l}</div>
              ))}
              <div ref={logEndRef} />
            </div>
          </div>

          {/* ── POST-SUBMIT GUIDANCE ─────────────────────────────────── */}
          {status === "COORD_ROOM_LIVE" && (
            <div className="grid grid-cols-3 gap-2">
              {[
                ["🧍", "Saath raho patient ke. Calm rakho."],
                ["🚫", "Bheed mat karo. Area clear rakho."],
                ["✅", "Responder assign ho gaya, aa raha hai."],
              ].map(([icon, text]) => (
                <div key={text as string} className="border border-emerald-500/20 px-3 py-2 flex items-start gap-2"
                     style={{ background: "#060F0A" }}>
                  <span className="text-lg shrink-0">{icon}</span>
                  <span className="text-xs font-mono text-emerald-300/70 leading-relaxed">{text}</span>
                </div>
              ))}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
