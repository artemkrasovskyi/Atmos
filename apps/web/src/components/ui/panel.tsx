import type { HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export function Panel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-panel border border-border bg-surface p-4", className)}
      {...props}
    />
  );
}
