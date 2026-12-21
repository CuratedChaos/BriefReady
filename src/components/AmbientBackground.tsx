export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* ==================== LIGHT MODE: CRISP ARCHITECTURAL STUDIO ==================== */}
      <div className="block dark:hidden absolute inset-0">
        <div className="absolute inset-0 bg-[#F8FAFC]" />
        {/* Soft sky / teal / indigo atmospheric washes */}
        <div className="absolute -top-32 right-[-6%] h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(14,165,233,0.14)_0%,rgba(56,189,248,0.04)_50%,transparent_72%)] blur-2xl" />
        <div className="absolute bottom-[-120px] left-[-6%] h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle,rgba(20,184,166,0.12)_0%,transparent_70%)] blur-3xl" />
        <div className="absolute top-[28%] left-[35%] h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.07)_0%,transparent_70%)] blur-3xl" />

        {/* Subtle daylight blueprint dot grid */}
        <div className="absolute inset-0 bg-[radial-gradient(#0F172A_0.75px,transparent_0.75px)] [background-size:24px_24px] opacity-[0.045]" />

        {/* Clean frosted architectural geometric planes */}
        <svg
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-90"
        >
          <defs>
            <linearGradient id="lightTop" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id="lightLeft" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.28" />
            </linearGradient>
            <linearGradient id="lightRight" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#CCFBF1" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#E2E8F0" stopOpacity="0.3" />
            </linearGradient>
          </defs>

          <g transform="translate(80, 140) rotate(-14)" opacity="0.65">
            <polygon points="140,0 270,68 140,136 10,68" fill="url(#lightTop)" stroke="#CBD5E1" strokeWidth="1" />
            <polygon points="10,68 140,136 140,280 10,210" fill="url(#lightLeft)" stroke="#CBD5E1" strokeWidth="0.7" />
            <polygon points="270,68 140,136 140,280 270,210" fill="url(#lightRight)" stroke="#CBD5E1" strokeWidth="0.7" />
          </g>

          <g transform="translate(920, 160) rotate(10)" opacity="0.8">
            <polygon points="190,0 370,96 190,192 10,96" fill="url(#lightTop)" stroke="#BAE6FD" strokeWidth="1.2" />
            <polygon points="10,96 190,192 190,390 10,295" fill="url(#lightLeft)" stroke="#CBD5E1" strokeWidth="0.8" />
            <polygon points="370,96 190,192 190,390 370,295" fill="url(#lightRight)" stroke="#99F6E4" strokeWidth="0.8" />
          </g>
        </svg>
      </div>

      {/* ==================== DARK MODE: MATTE CUBES + GLOWING ORB ==================== */}
      <div className="hidden dark:block absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_68%_18%,#162A38_0%,#0E1721_52%,#090F15_100%)]" />
        <div className="absolute right-[12%] top-[6%] h-[380px] w-[380px] rounded-full bg-[radial-gradient(circle,rgba(255,166,77,0.34)_0%,rgba(255,106,0,0.12)_42%,transparent_72%)] blur-2xl" />
        <div className="absolute -left-24 bottom-[10%] h-[320px] w-[320px] rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.12)_0%,transparent_68%)] blur-3xl" />

        <div className="animate-float-slow absolute right-[17%] top-[13%] h-16 w-16 rounded-full bg-[radial-gradient(circle_at_35%_35%,#FFF7DC_0%,#FFC971_45%,#FF844B_100%)] shadow-[0_0_75px_22px_rgba(255,152,67,0.48)] sm:right-[23%] sm:top-[11%]" />

        <svg
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-95"
        >
          <defs>
            <linearGradient id="cubeTopDark" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1B2735" />
              <stop offset="68%" stopColor="#7C4321" />
              <stop offset="100%" stopColor="#FF9E3D" />
            </linearGradient>
            <linearGradient id="cubeLeftDark" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#262533" />
              <stop offset="100%" stopColor="#0D141C" />
            </linearGradient>
            <linearGradient id="cubeRightDark" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#E97D2E" stopOpacity="0.92" />
              <stop offset="35%" stopColor="#432826" />
              <stop offset="100%" stopColor="#0C1219" />
            </linearGradient>
            <linearGradient id="cubeSoftTop" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#243547" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#111A24" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id="cubeSoftSide" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#4B2B1B" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#0B1117" stopOpacity="0.55" />
            </linearGradient>
          </defs>

          <g transform="translate(80, 140) rotate(-14)">
            <polygon points="150,0 290,72 150,145 10,72" fill="url(#cubeSoftTop)" />
            <polygon points="10,72 150,145 150,310 10,235" fill="url(#cubeLeftDark)" opacity="0.65" />
            <polygon points="290,72 150,145 150,310 290,235" fill="url(#cubeSoftSide)" />
          </g>

          <g transform="translate(810, 195) rotate(8)">
            <polygon points="210,0 410,108 210,218 10,108" fill="url(#cubeTopDark)" />
            <polygon points="10,108 210,218 210,440 10,330" fill="url(#cubeLeftDark)" />
            <polygon points="410,108 210,218 210,440 410,330" fill="url(#cubeRightDark)" />
          </g>

          <g transform="translate(1080, 620) rotate(-22)">
            <polygon points="130,0 260,70 130,140 0,70" fill="#172432" opacity="0.75" />
            <polygon points="0,70 130,140 130,280 0,210" fill="#0B1118" opacity="0.88" />
            <polygon points="260,70 130,140 130,280 260,210" fill="#131E2A" opacity="0.82" />
          </g>

          <circle cx="1290" cy="290" r="34" fill="#080D12" opacity="0.65" />
        </svg>

        <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.035)_1px,transparent_1px)] [background-size:18px_18px] opacity-55" />
      </div>
    </div>
  );
}