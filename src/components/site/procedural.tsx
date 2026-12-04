"use client";

// Procedural visuals: every tenant logo mark / hero / gallery tile is drawn
// from the school's own brand colours — no external image dependencies and no
// shared placeholder imagery between tenants.

export function LogoMark({ mark, color = "currentColor", className }: { mark?: string | null; color?: string; className?: string }) {
  const common = { fill: color, "aria-hidden": true };
  switch (mark) {
    case "book":
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H11v15H5.5A1.5 1.5 0 0 0 4 19.5v-15Zm9 .5h5.5A1.5 1.5 0 0 1 20 6.5v13a1.5 1.5 0 0 0-1.5-1.5H13V5Z" />
        </svg>
      );
    case "star":
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <path d="M12 2l2.9 6.3 6.8.8-5 4.7 1.3 6.7L12 17.2 6 20.5l1.3-6.7-5-4.7 6.8-.8L12 2z" />
        </svg>
      );
    case "arch":
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <path d="M3 21v-2h18v2H3Zm2-2c0-7 4-12 7-12s7 5 7 12h-2.5c0-5.5-2.2-9.5-4.5-9.5S7.5 13.5 7.5 19H5Zm4.2 0c0-4.4 1.4-7 2.8-7s2.8 2.6 2.8 7h-5.6Z" />
        </svg>
      );
    case "shield":
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <path d="M12 2 4 5v6c0 5.25 3.4 9.74 8 11 4.6-1.26 8-5.75 8-11V5l-8-3Zm0 3.2 5 1.9v4.9c0 3.9-2.2 7.3-5 8.4-2.8-1.1-5-4.5-5-8.4V7.1l5-1.9Z" />
          <path d="M11 8h2v2h-2v-2Zm0 3h2v5h-2v-5Z" opacity=".85" />
        </svg>
      );
  }
}

export const HERO_GRADIENTS: Record<string, (c1: string, c2: string) => string> = {
  "gradient-1": (c1, c2) => `linear-gradient(115deg, ${c2} 0%, ${c1} 48%, ${c2} 100%)`,
  "gradient-2": (c1, c2) => `radial-gradient(1200px 500px at 20% 10%, ${c1} 0%, ${c2} 60%)`,
  "gradient-3": (c1, c2) => `linear-gradient(160deg, ${c1} 0%, ${c2} 70%)`,
};

export function heroStyle(primary: string, secondary: string | null, preset: string | null): React.CSSProperties {
  const fn = HERO_GRADIENTS[preset ?? "gradient-1"] ?? HERO_GRADIENTS["gradient-1"];
  return {
    backgroundImage: `${fn(primary, secondary ?? primary)}, repeating-linear-gradient(45deg, rgba(255,255,255,0.035) 0 24px, transparent 24px 48px)`,
  };
}

export function tileStyle(from: string, to: string): React.CSSProperties {
  return {
    backgroundImage: `linear-gradient(135deg, ${from}, ${to}), repeating-linear-gradient(-45deg, rgba(255,255,255,0.05) 0 18px, transparent 18px 36px)`,
  };
}
