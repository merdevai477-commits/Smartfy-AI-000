"use client";

export default function MeshBackground() {
  return (
    <>
      {/* Base gradient */}
      <div className="fixed inset-0 bg-[#07060B] z-0" />
      
      {/* Animated mesh gradient orbs */}
      <div className="fixed inset-0 overflow-hidden z-0">
        {/* Orb 1 - Purple */}
        <div
          className="absolute top-[10%] left-[15%] w-[500px] h-[500px] rounded-full opacity-30 blur-[120px]"
          style={{
            background: "radial-gradient(circle, rgba(124,58,237,0.4), transparent 70%)",
            animation: "mesh-float-1 25s ease-in-out infinite",
          }}
        />
        
        {/* Orb 2 - Cyan */}
        <div
          className="absolute top-[60%] right-[10%] w-[600px] h-[600px] rounded-full opacity-25 blur-[130px]"
          style={{
            background: "radial-gradient(circle, rgba(6,182,212,0.35), transparent 70%)",
            animation: "mesh-float-2 30s ease-in-out infinite",
          }}
        />
        
        {/* Orb 3 - Violet */}
        <div
          className="absolute bottom-[5%] left-[40%] w-[450px] h-[450px] rounded-full opacity-20 blur-[110px]"
          style={{
            background: "radial-gradient(circle, rgba(139,92,246,0.3), transparent 70%)",
            animation: "mesh-float-3 20s ease-in-out infinite",
          }}
        />
      </div>
      
      {/* Noise texture overlay */}
      <div
        className="fixed inset-0 opacity-[0.015] z-0 pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
        }}
      />
    </>
  );
}
