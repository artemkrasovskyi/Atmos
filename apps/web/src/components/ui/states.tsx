import type { ReactNode } from "react";
import { AlertTriangle, Inbox } from "lucide-react";
import { cn } from "../../lib/cn";

const base = "flex flex-col items-center justify-center gap-2 p-6 text-center text-sm";

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn(base, "text-muted")}>
      <span
        aria-hidden
        className="size-5 animate-spin rounded-full border-2 border-border border-t-accent"
      />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className={cn(base, "text-muted")}>
      <Inbox aria-hidden className="size-6" />
      <p className="font-medium text-fg">{title}</p>
      {description && <p>{description}</p>}
    </div>
  );
}

export function ErrorState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div role="alert" className={cn(base, "text-muted")}>
      <AlertTriangle aria-hidden className="size-6 text-danger" />
      <p className="font-medium text-fg">{title}</p>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
