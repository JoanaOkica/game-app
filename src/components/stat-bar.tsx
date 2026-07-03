"use client";

import { motion } from "framer-motion";

export function StatBar({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: number;
  icon: string;
  tone: "peach" | "berry";
}) {
  const barColor =
    value < 35
      ? "bg-danger-500"
      : tone === "peach"
        ? "bg-peach-400"
        : "bg-berry-300";
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm font-bold text-ink-700">
        <span>
          <span aria-hidden>{icon}</span> {label}
        </span>
        <span aria-label={`${label} ${value} out of 100`}>{value}/100</span>
      </div>
      <div className="h-4 overflow-hidden rounded-full bg-cream-200" role="presentation">
        <motion.div
          className={`h-full rounded-full ${barColor}`}
          initial={false}
          animate={{ width: `${value}%` }}
          transition={{ type: "spring", stiffness: 80, damping: 20 }}
        />
      </div>
    </div>
  );
}
