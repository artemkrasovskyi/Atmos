import type { ReactNode, Ref } from "react";
import { cn } from "../../lib/cn";
import { LocationSearch, type LocationSearchHandle } from "../../features/location-search/location-search";

/**
 * Shared workspace header. All searchable routes use the same title/search anchor:
 * the search field keeps the same viewport-relative position and size across routes and
 * both desktop sidebar states, with a wider trailing inset at the desktop reference width.
 */
export function PageHeader({
  title,
  subtitle,
  searchRef,
  context,
  className,
}: {
  title: string;
  subtitle: string;
  searchRef?: Ref<LocationSearchHandle>;
  context?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("relative z-20 flex min-w-0 flex-col gap-2 xl:pr-[50px] xl:pt-2", className)}>
      <div className="flex min-w-0 flex-wrap items-start gap-x-4 gap-y-2">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="break-words text-xs text-muted">{subtitle}</p>
        </div>
        <div className="w-full min-w-0 sm:ml-auto sm:w-72 lg:w-80 xl:w-[23rem]">
          <LocationSearch ref={searchRef} />
        </div>
      </div>
      {context && (
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">{context}</div>
      )}
    </header>
  );
}
