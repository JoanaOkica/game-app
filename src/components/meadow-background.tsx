"use client";

import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { useEffect } from "react";

/**
 * Interactive layered meadow background: clouds drift continuously and the
 * hill layers shift gently with pointer movement (parallax). Pure SVG, so
 * it stays crisp at any size; disabled motion is respected via the
 * animate-drift CSS class (see globals.css).
 */
export function MeadowBackground({ className = "" }: { className?: string }) {
  const mx = useMotionValue(0);
  const smooth = useSpring(mx, { stiffness: 40, damping: 15 });
  const far = useTransform(smooth, [-1, 1], [-8, 8]);
  const near = useTransform(smooth, [-1, 1], [-20, 20]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      mx.set((e.clientX / window.innerWidth) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [mx]);

  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {/* sky */}
      <div className="absolute inset-0 bg-gradient-to-b from-sky-100 via-cream-50 to-meadow-100" />

      {/* sun */}
      <div className="absolute right-[12%] top-[8%] size-24 rounded-full bg-gold-400/70 blur-sm md:size-32" />

      {/* drifting clouds (doubled strip for a seamless loop) */}
      <div className="animate-drift absolute top-[6%] flex w-[200%]">
        {[0, 1].map((i) => (
          <svg key={i} viewBox="0 0 1200 200" className="w-1/2 shrink-0 opacity-80">
            <g fill="#ffffff">
              <ellipse cx="150" cy="90" rx="70" ry="28" />
              <ellipse cx="200" cy="70" rx="50" ry="24" />
              <ellipse cx="520" cy="120" rx="90" ry="30" />
              <ellipse cx="580" cy="100" rx="55" ry="24" />
              <ellipse cx="920" cy="60" rx="65" ry="26" />
              <ellipse cx="970" cy="82" rx="45" ry="20" />
            </g>
          </svg>
        ))}
      </div>

      {/* far hills — subtle parallax */}
      <motion.svg
        style={{ x: far }}
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="absolute bottom-0 h-[45%] w-[110%] -left-[5%]"
      >
        <path
          d="M0 200 Q 180 120 360 170 T 720 150 T 1080 180 T 1440 140 L 1440 320 L 0 320 Z"
          fill="#c2e0ae"
        />
      </motion.svg>

      {/* near hills — stronger parallax, with flowers */}
      <motion.svg
        style={{ x: near }}
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="absolute bottom-0 h-[32%] w-[114%] -left-[7%]"
      >
        <path
          d="M0 240 Q 240 150 480 210 T 960 190 T 1440 220 L 1440 320 L 0 320 Z"
          fill="#a8d98a"
        />
        <g>
          {[120, 340, 610, 820, 1080, 1300].map((x, i) => (
            <g key={x} transform={`translate(${x} ${218 + (i % 3) * 14})`}>
              <circle r="7" fill={["#ffab7d", "#d9a8e8", "#f5c542"][i % 3]} />
              <circle r="3" fill="#fdf9f0" />
            </g>
          ))}
        </g>
      </motion.svg>
    </div>
  );
}
