import { Link, Outlet, useMatchRoute } from "@tanstack/react-router";
import { BarChart3, CloudSun, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "../../lib/cn";
import { useSidebarStore } from "../../store/sidebar";
import { IconButton } from "../ui/icon-button";
import { WeatherWidgets } from "../../features/weather/current-weather-panel";
import { Tooltip, TooltipProvider } from "../ui/tooltip";

const itemClass =
  "flex h-10 items-center gap-2 rounded-control px-2 md:gap-3 md:px-3 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-fg";

function Sidebar() {
  const collapsed = useSidebarStore((s) => s.collapsed);
  const toggle = useSidebarStore((s) => s.toggle);
  // Labels stay in the DOM (sr-only) so names remain accessible when collapsed.
  const label = cn(collapsed && "md:sr-only");

  return (
    <nav
      aria-label="Primary"
      className={cn(
        "flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-surface p-2 md:flex-col md:border-b-0 md:border-r md:p-3",
        collapsed ? "md:w-16" : "md:w-60",
      )}
    >
      <div className="flex items-center gap-2 px-1 md:mb-4 md:justify-between">
        <span className="flex items-center gap-2 text-base font-semibold">
          <CloudSun aria-hidden className="size-5 text-accent" />
          <span className={label}>Atmos</span>
        </span>
        <IconButton
          label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          onClick={toggle}
          className="hidden md:inline-flex"
        >
          {collapsed ? <PanelLeftOpen aria-hidden className="size-5" /> : <PanelLeftClose aria-hidden className="size-5" />}
        </IconButton>
      </div>
      <ul className="m-0 flex list-none flex-1 items-center justify-end gap-1 p-0 md:flex-none md:flex-col md:items-stretch md:justify-start">
        <li>
          <Tooltip label="Overview">
            <Link
              to="/"
              className={cn(itemClass, "[&[aria-current=page]]:bg-surface-2 [&[aria-current=page]]:text-fg")}
            >
              <CloudSun aria-hidden className="size-5 shrink-0" />
              <span className={label}>Overview</span>
            </Link>
          </Tooltip>
        </li>
        <li>
          <Tooltip label="Historical Analytics (coming soon)">
            <button
              type="button"
              aria-disabled="true"
              className={cn(itemClass, "w-full cursor-not-allowed opacity-60 hover:bg-transparent hover:text-muted")}
            >
              <BarChart3 aria-hidden className="size-5 shrink-0" />
              <span className={label}>Historical Analytics</span>
              <span className={cn("ml-auto hidden rounded bg-border px-1.5 text-[10px] uppercase md:inline", collapsed && "md:sr-only")}>
                Soon
              </span>
            </button>
          </Tooltip>
        </li>
      </ul>
    </nav>
  );
}

export function AppShell() {
  // Weather widgets belong to Overview only; other routes must not mount (or fetch) them.
  const onOverview = Boolean(useMatchRoute()({ to: "/" }));
  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex min-h-dvh flex-col md:h-dvh md:flex-row">
        <Sidebar />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
          <main className="min-w-0 flex-1 p-4 lg:overflow-y-auto">
            <Outlet />
          </main>
          {onOverview && (
            <aside
              aria-label="Widgets"
              className="min-w-0 border-t border-border p-4 lg:w-80 lg:shrink-0 lg:overflow-y-auto lg:border-l lg:border-t-0"
            >
              <WeatherWidgets />
            </aside>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
