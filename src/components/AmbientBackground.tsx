export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-colors duration-500"
    >
      {/* Base directional gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,#E4ECF5_0%,#F1F5F9_55%,#E9EEF5_100%)] dark:bg-[radial-gradient(ellipse_at_68%_18%,#162A38_0%,#0E1721_52%,#090F15_100%)]" />

      {/* Warm amber atmospheric glow */}
      <div className="absolute right-[12%] top-[6%] h-[380px] w-[380px] rounded-full bg-[radial-gradient(circle,rgba(255,168,92,0.28)_0%,rgba(255,138,76,0.08)_45%,transparent_72%)] blur-2xl dark:bg-[radial-gradient(circle,rgba(255,166,77,0.34)_0%,rgba(255,106,0,0.12)_42%,transparent_72%)]" />

      {/* Subtle cool cyan accent glow on opposite edge */}
      <div className="absolute -left-24 bottom-[10%] h-[320px] w-[320px] rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.12)_0%,transparent_70%)] blur-3xl dark:bg-[radial-gradient(circle,rgba(34,211,238,0.11)_0%,transparent_68%)]" />

      {/* Glowing coral-peach sun orb */}
      <div className="animate-float-slow absolute right-[17%] top-[13%] h-14 w-14 rounded-full bg-[radial-gradient(circle_at_35%_35%,#FFF7DC_0%,#FFC971_45%,#FF844B_100%)] shadow-[0_0_55px_14px_rgba(255,164,77,0.45)] dark:h-16 dark:w-16 dark:shadow-[0_0_75px_22px_rgba(255,152,67,0.48)] sm:right-[23%] sm:top-[11%]" />

      {/* Isometric matte 3D cubes rendered crisply via SVG */}
      <svg
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full opacity-95"
      >
        <defs>
          {/* Dark Mode lit cube gradients */}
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

          {/* Soft secondary cube gradients */}
          <linearGradient id="cubeSoftTop" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#243547" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#111A24" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id="cubeSoftSide" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4B2B1B" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#0B1117" stopOpacity="0.55" />
          </linearGradient>

          {/* Light Mode architectural cube gradients */}
          <linearGradient id="cubeTopLight" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#FFE1C1" />
          </linearGradient>
          <linearGradient id="cubeLeftLight" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
          <linearGradient id="cubeRightLight" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FCD0A1" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
        </defs>

        {/* DARK MODE CUBES */}
        <g className="hidden dark:block">
          {/* Far-left background rotated cube */}
          <g transform="translate(80, 140) rotate(-14)">
            <polygon points="150,0 290,72 150,145 10,72" fill="url(#cubeSoftTop)" />
            <polygon points="10,72 150,145 150,310 10,235" fill="url(#cubeLeftDark)" opacity="0.65" />
            <polygon points="290,72 150,145 150,310 290,235" fill="url(#cubeSoftSide)" />
          </g>

          {/* Hero central-right cube catching warm orb light */}
          <g transform="translate(810, 195) rotate(8)">
            <polygon points="210,0 410,108 210,218 10,108" fill="url(#cubeTopDark)" />
            <polygon points="10,108 210,218 210,440 10,330" fill="url(#cubeLeftDark)" />
            <polygon points="410,108 210,218 210,440 410,330" fill="url(#cubeRightDark)" />
          </g>

          {/* Lower-right dark anchoring cube */}
          <g transform="translate(1080, 620) rotate(-22)">
            <polygon points="130,0 260,70 130,140 0,70" fill="#172432" opacity="0.75" />
            <polygon points="0,70 130,140 130,280 0,210" fill="#0B1118" opacity="0.88" />
            <polygon points="260,70 130,140 130,280 260,210" fill="#131E2A" opacity="0.82" />
          </g>

          {/* Small subtle floating dark cylinder/block accent */}
          <circle cx="1290" cy="290" r="34" fill="#080D12" opacity="0.65" />
        </g>

        {/* LIGHT MODE CUBES */}
        <g className="block dark:hidden opacity-70">
          <g transform="translate(90, 150) rotate(-14)">
            <polygon points="150,0 290,72 150,145 10,72" fill="#FFFFFF" />
            <polygon points="10,72 150,145 150,310 10,235" fill="#DCE4EE" />
            <polygon points="290,72 150,145 150,310 290,235" fill="#E8EEF5" />
          </g>

          <g transform="translate(820, 195) rotate(8)">
            <polygon points="210,0 410,108 210,218 10,108" fill="url(#cubeTopLight)" />
            <polygon points="10,108 210,218 210,440 10,330" fill="url(#cubeLeftLight)" />
            <polygon points="410,108 210,218 210,440 410,330" fill="url(#cubeRightLight)" />
          </g>

          <g transform="translate(1100, 630) rotate(-22)">
            <polygon points="130,0 260,70 130,140 0,70" fill="#F8FAFC" />
            <polygon points="0,70 130,140 130,280 0,210" fill="#CBD5E1" opacity="0.6" />
            <polygon points="260,70 130,140 130,280 260,210" fill="#E2E8F0" opacity="0.8" />
          </g>
        </g>
      </svg>

      {/* Ultra-fine film grain for matte finish */}
      <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.03)_1px,transparent_1px)] [background-size:18px_18px] opacity-40 dark:opacity-55" />
    </div>
  );
}