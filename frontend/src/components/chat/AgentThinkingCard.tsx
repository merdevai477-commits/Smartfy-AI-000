"use client";

import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";

type Phase = "thinking" | "writing" | "organizing";

const phases: { id: Phase; label: string; labelAr: string; icon: string }[] = [
  { id: "thinking", label: "Analyzing", labelAr: "جاري التحليل", icon: "🧠" },
  { id: "writing", label: "Composing", labelAr: "جاري الكتابة", icon: "✍️" },
  { id: "organizing", label: "Structuring", labelAr: "جاري التنظيم", icon: "📦" },
];

const phaseColors: Record<Phase, { main: string; rgb: string; glow: string; bg: string }> = {
  thinking: { main: "#A78BFA", rgb: "167,139,250", glow: "rgba(167,139,250,0.15)", bg: "rgba(167,139,250,0.06)" },
  writing: { main: "#34D399", rgb: "52,211,153", glow: "rgba(52,211,153,0.15)", bg: "rgba(52,211,153,0.06)" },
  organizing: { main: "#60A5FA", rgb: "96,165,250", glow: "rgba(96,165,250,0.15)", bg: "rgba(96,165,250,0.06)" },
};

/* ─── Animated Robot Face ─── */
function RobotFace({ phase }: { phase: Phase }) {
  const color = phaseColors[phase];
  const eyeY = phase === "thinking" ? 36 : phase === "writing" ? 42 : 39;
  const eyeShiftX = phase === "writing" ? 2 : phase === "thinking" ? -1 : 0;
  const mouthPath =
    phase === "organizing"
      ? "M30,52 Q40,60 50,52" // smile
      : phase === "thinking"
      ? "M33,53 Q40,50 47,53" // thinking
      : "M32,52 Q40,56 48,52"; // neutral-happy

  return (
    <div className="relative flex items-center justify-center w-11 h-11">
      {/* Animated glow ring */}
      <div
        className="absolute inset-[-4px] rounded-full opacity-60"
        style={{
          background: `conic-gradient(from 0deg, transparent, ${color.main}40, transparent, ${color.main}20, transparent)`,
          animation: "agent-orbit 4s linear infinite",
        }}
      />

      {/* Glass circle bg */}
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: `radial-gradient(circle at 35% 35%, rgba(255,255,255,0.08), ${color.bg})`,
          border: `1px solid ${color.main}25`,
          boxShadow: `0 4px 16px ${color.main}15, inset 0 1px 1px rgba(255,255,255,0.08)`,
        }}
      />

      <svg viewBox="0 0 80 80" className="w-8 h-8 relative z-10" fill="none">
        {/* Antenna */}
        <line x1="40" y1="18" x2="40" y2="10" stroke={`${color.main}60`} strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="40" cy="8" r="2.5" fill={color.main}>
          <animate attributeName="opacity" values="1;0.3;1" dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="r" values="2.5;3.5;2.5" dur="1.8s" repeatCount="indefinite" />
        </circle>

        {/* Head */}
        <rect
          x="18" y="20" width="44" height="40" rx="12"
          fill="rgba(255,255,255,0.04)"
          stroke={`${color.main}30`}
          strokeWidth="1.2"
        />

        {/* Eyes */}
        <g>
          <circle cx={32 + eyeShiftX} cy={eyeY} r="4.5" fill={`${color.main}15`} />
          <circle cx={32 + eyeShiftX} cy={eyeY} r="3" fill={color.main}>
            <animate attributeName="r" values="3;2.5;3" dur="2.5s" repeatCount="indefinite" />
          </circle>
          <circle cx={31 + eyeShiftX} cy={eyeY - 1} r="1" fill="rgba(255,255,255,0.6)" />
        </g>
        <g>
          <circle cx={48 + eyeShiftX} cy={eyeY} r="4.5" fill={`${color.main}15`} />
          <circle cx={48 + eyeShiftX} cy={eyeY} r="3" fill={color.main}>
            <animate attributeName="r" values="3;2.5;3" dur="2.5s" repeatCount="indefinite" />
          </circle>
          <circle cx={47 + eyeShiftX} cy={eyeY - 1} r="1" fill="rgba(255,255,255,0.6)" />
        </g>

        {/* Mouth */}
        <path d={mouthPath} stroke={`${color.main}70`} strokeWidth="1.5" fill="none" strokeLinecap="round">
          <animate attributeName="opacity" values="0.7;1;0.7" dur="3s" repeatCount="indefinite" />
        </path>

        {/* Ear accents */}
        <rect x="14" y="33" width="4" height="14" rx="2" fill={`${color.main}10`} stroke={`${color.main}20`} strokeWidth="0.5" />
        <rect x="62" y="33" width="4" height="14" rx="2" fill={`${color.main}10`} stroke={`${color.main}20`} strokeWidth="0.5" />
      </svg>
    </div>
  );
}

/* ─── Thinking Animation (Neural Network) ─── */
function ThinkingAnim() {
  const nodes = useMemo(() =>
    Array.from({ length: 8 }, (_, i) => ({
      x: 15 + (i % 4) * 25 + (Math.random() * 10 - 5),
      y: i < 4 ? 18 + Math.random() * 8 : 50 + Math.random() * 8,
      delay: i * 0.2,
    }))
  , []);

  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 110 76">
        {/* Neural connections */}
        {nodes.slice(0, 4).map((n1, i) =>
          nodes.slice(4).map((n2, j) => (
            <line
              key={`${i}-${j}`}
              x1={n1.x} y1={n1.y} x2={n2.x} y2={n2.y}
              stroke="rgba(167,139,250,0.15)"
              strokeWidth="0.8"
              strokeDasharray="4 3"
              style={{ animation: `agent-neural-pulse ${2 + i * 0.3}s ease-in-out ${j * 0.2}s infinite` }}
            />
          ))
        )}

        {/* Nodes */}
        {nodes.map((n, i) => (
          <g key={i}>
            <circle cx={n.x} cy={n.y} r="6" fill="rgba(167,139,250,0.06)" />
            <circle cx={n.x} cy={n.y} r="3" fill="rgba(167,139,250,0.5)">
              <animate attributeName="r" values="3;4;3" dur={`${1.5 + i * 0.2}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.5;1;0.5" dur={`${1.5 + i * 0.2}s`} repeatCount="indefinite" />
            </circle>
            <circle cx={n.x} cy={n.y} r="1.5" fill="rgba(255,255,255,0.6)" />
          </g>
        ))}
      </svg>

      {/* Center brain glow */}
      <div className="relative z-10" style={{ animation: "agent-brain-pulse 2.5s ease-in-out infinite" }}>
        <svg className="w-5 h-5 text-violet-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M12 2a4 4 0 0 1 4 4c0 .6-.1 1.1-.4 1.6A4 4 0 0 1 18 11a4 4 0 0 1-1.5 3.1A4 4 0 0 1 14 18H12" />
          <path d="M12 2a4 4 0 0 0-4 4c0 .6.1 1.1.4 1.6A4 4 0 0 0 6 11a4 4 0 0 0 1.5 3.1A4 4 0 0 0 10 18h2" />
          <path d="M12 18v4" />
        </svg>
      </div>
    </div>
  );
}

/* ─── Writing Animation ─── */
function WritingAnim() {
  return (
    <div className="flex flex-col gap-[6px] w-full px-3 justify-center h-full">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-1.5 overflow-hidden">
          {/* Line indicator dot */}
          <div
            className="w-[3px] h-[3px] rounded-full flex-shrink-0"
            style={{
              background: `rgba(52,211,153,${0.8 - i * 0.15})`,
              animation: `agent-dot-float ${1.5 + i * 0.2}s ease-in-out ${i * 0.3}s infinite`,
            }}
          />
          <div
            className="h-[3px] rounded-full flex-1"
            style={{
              background: `linear-gradient(90deg, rgba(52,211,153,${0.6 - i * 0.1}), rgba(52,211,153,0.05))`,
              animation: `agent-write-line ${2.2}s ease-out ${i * 0.35}s infinite`,
              maxWidth: i === 3 ? "50%" : i === 1 ? "75%" : i === 2 ? "85%" : "100%",
            }}
          />
          {i === 0 && (
            <div
              className="w-[2px] h-[10px] rounded-full flex-shrink-0"
              style={{
                background: "linear-gradient(180deg, #34D399, transparent)",
                animation: "agent-cursor-blink 0.7s ease-in-out infinite",
              }}
            />
          )}
        </div>
      ))}
    </div>
  );
}

/* ─── Organizing Animation ─── */
function OrganizingAnim() {
  const blocks = [
    { w: "52%", delay: 0 },
    { w: "42%", delay: 0.25 },
    { w: "58%", delay: 0.5 },
  ];

  return (
    <div className="flex flex-col gap-[5px] w-full px-3 justify-center h-full">
      {blocks.map((b, i) => (
        <div
          key={i}
          className="rounded-[6px] flex items-center justify-between px-2 py-[2px]"
          style={{
            width: b.w,
            height: 16,
            background: `linear-gradient(135deg, rgba(96,165,250,${0.12 - i * 0.02}), rgba(96,165,250,0.04))`,
            border: "1px solid rgba(96,165,250,0.12)",
            animation: `agent-block-in 0.5s cubic-bezier(0.34,1.56,0.64,1) ${b.delay}s both`,
          }}
        >
          <div className="flex items-center gap-1.5">
            <div className="w-[6px] h-[6px] rounded-[2px] bg-blue-400/30" />
            <div className="w-6 h-[2px] rounded bg-blue-400/20" />
          </div>
          <div style={{ animation: `agent-check 0.5s cubic-bezier(0.34,1.56,0.64,1) ${b.delay + 0.4}s both` }}>
            <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="rgba(96,165,250,0.8)" strokeWidth="2" strokeLinecap="round">
              <path d="M2 6l3 3 5-5" />
            </svg>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════
   MAIN THINKING CARD
═══════════════════════════════════════════ */
export default function AgentThinkingCard() {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const phase = phases[phaseIdx];
  const color = phaseColors[phase.id];

  useEffect(() => {
    const timer = setInterval(() => setPhaseIdx((p) => (p + 1) % phases.length), 3200);
    return () => clearInterval(timer);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.6, type: "spring", bounce: 0.25 }}
      className="relative w-[270px]"
      style={{ animation: "agent-float 5s ease-in-out infinite" }}
    >
      {/* ── Outer Ambient Glow ── */}
      <div
        className="absolute -inset-3 rounded-[28px] pointer-events-none transition-all duration-1000"
        style={{
          background: `radial-gradient(ellipse at 50% 50%, ${color.main}12, transparent 70%)`,
          filter: "blur(20px)",
        }}
      />

      {/* ── Main Glass Card ── */}
      <div
        className="relative rounded-[20px] overflow-hidden noise-overlay"
        style={{
          background: `linear-gradient(145deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.015) 50%, rgba(0,0,0,0.1) 100%)`,
          backdropFilter: "blur(40px) saturate(1.4)",
          WebkitBackdropFilter: "blur(40px) saturate(1.4)",
          border: `1px solid rgba(255,255,255,0.08)`,
          boxShadow: `0 20px 60px rgba(0,0,0,0.4),
            0 0 0 1px rgba(255,255,255,0.03),
            inset 0 1px 0 rgba(255,255,255,0.08),
            inset 0 -1px 0 rgba(0,0,0,0.15),
            0 0 40px ${color.main}08`,
        }}
      >
        {/* Aurora gradient */}
        <div
          className="absolute inset-0 pointer-events-none transition-all duration-1000"
          style={{
            background: `radial-gradient(ellipse at 25% 15%, ${color.main}10 0%, transparent 50%),
              radial-gradient(ellipse at 75% 85%, ${color.main}08 0%, transparent 50%),
              radial-gradient(ellipse at 50% 50%, ${color.bg} 0%, transparent 60%)`,
            animation: "agent-aurora 8s ease-in-out infinite",
          }}
        />

        {/* Top shine sweep */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none overflow-hidden rounded-[20px]">
          <div
            className="absolute top-0 left-0 w-[40%] h-[200%]"
            style={{
              background: `linear-gradient(90deg, transparent, rgba(255,255,255,0.03), transparent)`,
              animation: "agent-shine-sweep 6s ease-in-out infinite",
            }}
          />
        </div>

        {/* Top edge highlight */}
        <div
          className="absolute top-0 left-[10%] right-[10%] h-[1px] pointer-events-none"
          style={{
            background: `linear-gradient(90deg, transparent, ${color.main}35, rgba(255,255,255,0.12), ${color.main}35, transparent)`,
          }}
        />

        {/* ── Content ── */}
        <div className="relative z-10 p-4">
          {/* Header Row */}
          <div className="flex items-center gap-3 mb-3">
            <RobotFace phase={phase.id} />

            <div className="flex-1 min-w-0">
              {/* Brand + status */}
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-[10px] font-bold tracking-[0.12em] text-white/50 uppercase">Smartfy AI</span>
                <div className="flex items-center gap-1">
                  <div
                    className="w-[5px] h-[5px] rounded-full"
                    style={{
                      background: color.main,
                      boxShadow: `0 0 8px ${color.main}`,
                      animation: "agent-dot-float 2s ease-in-out infinite",
                    }}
                  />
                </div>
              </div>

              {/* Phase Label */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={phase.id}
                  initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
                  transition={{ duration: 0.35 }}
                  className="flex items-center gap-1.5"
                >
                  <span className="text-sm">{phase.icon}</span>
                  <span
                    className="text-[13px] font-semibold"
                    style={{ color: color.main }}
                  >
                    {phase.labelAr}
                  </span>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* ── Animation Box ── */}
          <div
            className="rounded-[12px] overflow-hidden mb-3 relative"
            style={{
              height: 68,
              background: `linear-gradient(135deg, ${color.bg}, rgba(0,0,0,0.15))`,
              border: `1px solid ${color.main}15`,
              boxShadow: `inset 0 2px 8px rgba(0,0,0,0.2), inset 0 -1px 0 rgba(255,255,255,0.03)`,
              transition: "all 0.8s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={phase.id}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
                className="w-full h-full"
              >
                {phase.id === "thinking" ? <ThinkingAnim /> : phase.id === "writing" ? <WritingAnim /> : <OrganizingAnim />}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* ── Progress Bar ── */}
          <div className="h-[2px] rounded-full overflow-hidden" style={{ background: `${color.main}10` }}>
            <motion.div
              key={phase.id}
              initial={{ width: "0%", opacity: 0.5 }}
              animate={{ width: "100%", opacity: 1 }}
              transition={{ duration: 3.2, ease: "linear" }}
              className="h-full rounded-full relative"
              style={{
                background: `linear-gradient(90deg, transparent, ${color.main}80, ${color.main})`,
                boxShadow: `0 0 12px ${color.main}50`,
              }}
            >
              {/* Glow tip */}
              <div
                className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full"
                style={{
                  background: color.main,
                  boxShadow: `0 0 8px ${color.main}, 0 0 16px ${color.main}60`,
                }}
              />
            </motion.div>
          </div>
        </div>

        {/* ── Footer Glass ── */}
        <div
          className="relative z-10 px-4 py-[7px] flex items-center justify-between"
          style={{
            background: "linear-gradient(180deg, rgba(255,255,255,0.02), rgba(0,0,0,0.05))",
            borderTop: "1px solid rgba(255,255,255,0.04)",
          }}
        >
          <div className="flex items-center gap-1.5">
            <div
              className="w-[5px] h-[5px] rounded-full bg-emerald-400"
              style={{ animation: "status-pulse 2s ease-in-out infinite" }}
            />
            <span className="text-[9px] text-white/30 font-semibold tracking-wide uppercase">Processing</span>
          </div>

          <div className="flex gap-[6px] items-center">
            {phases.map((p, i) => (
              <div
                key={p.id}
                className="rounded-full transition-all duration-700"
                style={{
                  width: i === phaseIdx ? 12 : 4,
                  height: 4,
                  background: i === phaseIdx ? color.main : `rgba(255,255,255,0.1)`,
                  boxShadow: i === phaseIdx ? `0 0 8px ${color.main}60` : "none",
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
