import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-12 w-full rounded-2xl border-2 border-cream-200 bg-white px-4 text-base text-ink-900",
        "placeholder:text-ink-300",
        "focus-visible:border-peach-400 focus-visible:outline-none",
        "disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("mb-1.5 block text-sm font-bold text-ink-700", className)}
      {...props}
    />
  );
}
