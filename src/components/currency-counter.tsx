"use client";

import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useRef } from "react";

/** Coin balance that ticks between values instead of jumping. */
export function CurrencyCounter({ value }: { value: number }) {
  const mv = useMotionValue(value);
  const rounded = useTransform(mv, (v) => Math.round(v).toLocaleString());
  const prev = useRef(value);

  useEffect(() => {
    if (prev.current !== value) {
      const controls = animate(mv, value, { duration: 0.8, ease: "easeOut" });
      prev.current = value;
      return controls.stop;
    }
  }, [value, mv]);

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-400/20 px-3 py-1 font-display font-bold text-ink-900">
      <span aria-hidden>🪙</span>
      <motion.span aria-label={`${value} coins`}>{rounded}</motion.span>
    </span>
  );
}
