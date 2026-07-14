import { useState, useEffect } from "react";
import { useMutation } from "convex/react";
import { api } from "../convex/_generated/api";
import type { AppView } from "./types";
import CallerView from "./views/CallerView";
import ControlRoomView from "./views/ControlRoomView";
import ResponderView from "./views/ResponderView";
import DemoGodMode from "./components/DemoGodMode";

export default function App() {
  const [activeView, setActiveView] = useState<AppView>("caller");
  const [lagMode, setLagMode] = useState(false);
  const seedResponders = useMutation(api.responders.seedResponders);

  // Seed responders on first load
  useEffect(() => {
    seedResponders().catch(console.error);
  }, []);

  const navItems: { view: AppView; label: string; icon: string }[] = [
    { view: "caller",    label: "CALLER PANEL",   icon: "📡" },
    { view: "control",   label: "CONTROL ROOM",   icon: "🖥️" },
    { view: "responder", label: "RESPONDER",       icon: "🚨" },
  ];

  return (
    <div className="h-screen w-full overflow-hidden flex flex-col" style={{ background: "#0B0F12" }}>

      {/* ── TOP NAVIGATION BAR ── */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-slate-800 shrink-0" style={{ background: "#0D1117" }}>
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-8 h-8">
            <span className="absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-20 animate-ping" />
            <span className="relative text-red-500 font-mono font-bold text-sm">⚡</span>
          </div>
          <span className="font-mono font-bold tracking-widest text-white text-sm uppercase">PanicProof</span>
          <span className="text-slate-600 text-xs font-mono">// AI EMERGENCY COORDINATION ROOM</span>
        </div>

        {/* Nav Tabs */}
        <nav className="flex items-center gap-1">
          {navItems.map(({ view, label, icon }) => (
            <button
              key={view}
              onClick={() => setActiveView(view)}
              className={`
                px-4 py-1.5 text-xs font-mono font-bold tracking-wider transition-all duration-150 border
                ${activeView === view
                  ? "bg-red-500/10 border-red-500/50 text-red-400"
                  : "bg-transparent border-slate-700 text-slate-500 hover:border-slate-500 hover:text-slate-300"
                }
              `}
            >
              {icon} {label}
            </button>
          ))}
        </nav>

        {/* System Status */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 blink" />
            <span className="text-xs font-mono text-slate-500">CONVEX LIVE</span>
          </div>
          <button
            onClick={() => setLagMode(!lagMode)}
            className={`px-2 py-1 text-xs font-mono border transition-all ${lagMode ? "border-amber-500/50 text-amber-400 bg-amber-500/10" : "border-slate-700 text-slate-600 hover:text-slate-400"}`}
          >
            {lagMode ? "⚠ LAG ON" : "LAG SIM"}
          </button>
        </div>
      </header>

      {/* ── MAIN VIEW ── */}
      <main className="flex-1 overflow-hidden">
        {activeView === "caller"    && <CallerView lagMode={lagMode} />}
        {activeView === "control"   && <ControlRoomView />}
        {activeView === "responder" && <ResponderView />}
      </main>

      {/* ── DEMO GOD MODE STRIP ── */}
      <DemoGodMode lagMode={lagMode} />
    </div>
  );
}
