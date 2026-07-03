import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * shadcn-style button adapted to the game's design system: chunky, rounded,
 * with a "pressable" hard shadow. Min 44px tap targets on default size.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-display font-semibold transition-all cursor-pointer select-none " +
    "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-peach-500 " +
    "disabled:pointer-events-none disabled:opacity-50 " +
    "active:translate-y-0.5 active:shadow-none",
  {
    variants: {
      variant: {
        primary:
          "bg-peach-500 text-white shadow-[0_4px_0_var(--color-peach-600)] hover:bg-peach-400",
        secondary:
          "bg-meadow-500 text-white shadow-[0_4px_0_var(--color-meadow-700)] hover:bg-meadow-300 hover:text-ink-900",
        outline:
          "border-2 border-ink-300 bg-white/70 text-ink-700 hover:border-peach-400 hover:text-peach-600",
        ghost: "text-ink-700 hover:bg-cream-200",
      },
      size: {
        default: "h-11 px-6 text-base",
        lg: "h-14 px-9 text-lg",
        sm: "h-9 px-4 text-sm",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };
