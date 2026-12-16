import { Link, Outlet } from "@tanstack/react-router";
import { BarChart3, CloudSun, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "../../lib/cn";
import { useSidebarStore } from "../../store/sidebar";
import { IconButton } from "../ui/icon-button";
import { Tooltip, TooltipProvider } from "../ui/tooltip";
import { AccountProvider } from "../../features/auth/account-context";
import { AccountArea } from "../../features/auth/account-area";
import { AuthDialog } from "../../features/auth/auth-dialog";
import { WeatherConfirmationProvider } from "../../features/weather/weather-confirmation";

const itemClass =
  "flex h-10 items-center gap-2 rounded-control px-2 md:gap-3 md:px-3 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-fg";
// Collapsed (80px rail): every icon sits on one centered axis inside a 40px square.
const collapsedItem = "md:size-10 md:justify-center md:gap-0 md:px-0";

function Sidebar() {
  const collapsed = useSidebarStore((s) => s.collapsed);
  const toggle = useSidebarStore((s) => s.toggle);
  // Labels stay in the DOM (sr-only) so names remain accessible when collapsed.
  const label = cn(collapsed && "md:sr-only");

  return (
    <nav
      aria-label="Primary"
      className={cn(
        "relative flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-surface p-2 md:flex-col md:border-b-0 md:border-r md:p-3",
        collapsed ? "md:w-20 md:items-center" : "md:w-60",
      )}
    >
      <div
        className={cn("flex items-center gap-2 px-1 md:mb-4", collapsed ? "md:flex-col md:px-0" : "md:justify-between")}
      >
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
          {collapsed ? (
            <PanelLeftOpen aria-hidden className="size-5" />
          ) : (
            <PanelLeftClose aria-hidden className="size-5" />
          )}
        </IconButton>
      </div>
      <ul
        className={cn(
          "m-0 flex list-none flex-1 items-center justify-end gap-1 p-0 md:flex-none md:flex-col md:justify-start",
          collapsed ? "md:items-center" : "md:items-stretch",
        )}
      >
        <li>
          <Tooltip label="Overview">
            <Link
              to="/"
              activeOptions={{ exact: true }}
              className={cn(
                itemClass,
                collapsed && collapsedItem,
                "[&[aria-current=page]]:bg-surface-2 [&[aria-current=page]]:text-fg",
              )}
            >
              <CloudSun aria-hidden className="size-5 shrink-0" />
              <span className={label}>Overview</span>
            </Link>
          </Tooltip>
        </li>
        <li>
          <Tooltip label="Historical Analytics">
            <Link
              to="/analytics"
              className={cn(
                itemClass,
                collapsed && collapsedItem,
                "[&[aria-current=page]]:bg-surface-2 [&[aria-current=page]]:text-fg",
              )}
            >
              <BarChart3 aria-hidden className="size-5 shrink-0" />
              <span className={label}>Historical Analytics</span>
            </Link>
          </Tooltip>
        </li>
      </ul>
      <AccountArea collapsed={collapsed} />
    </nav>
  );
}

export function AppShell() {
  return (
    <TooltipProvider delayDuration={200}>
      <AccountProvider>
        <div className="flex min-h-dvh flex-col md:h-dvh md:flex-row">
          <Sidebar />
          {/* Pages own their padding and (at lg) their scroll regions, e.g. Overview's widgets column. */}
          <main className="min-h-0 min-w-0 flex-1 lg:overflow-hidden">
            <WeatherConfirmationProvider>
              <Outlet />
            </WeatherConfirmationProvider>
          </main>
        </div>
        <AuthDialog />
      </AccountProvider>
    </TooltipProvider>
  );
}
