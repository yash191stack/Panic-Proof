import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 font-mono tracking-wide uppercase",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-slate-800 text-slate-50 shadow hover:bg-slate-700",
        secondary:
          "border-transparent bg-slate-700 text-slate-50 hover:bg-slate-600",
        destructive:
          "border-transparent bg-red-500 text-slate-50 shadow hover:bg-red-600",
        outline: "text-slate-300 border-slate-700",
        critical:
          "border-red-500 bg-red-500/10 text-red-300 shadow animate-pulse",
        high:
          "border-amber-500 bg-amber-500/10 text-amber-300",
        medium:
          "border-teal-500 bg-teal-500/10 text-teal-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
