import { Link, Outlet } from "@tanstack/react-router";
import { ChartLine, LayoutGrid, Leaf, PanelLeftClose, PanelLeftOpen, Sun, Thermometer, Wind } from "lucide-react";
import { cn } from "../../lib/cn";
import { useSidebarStore } from "../../store/sidebar";
import { IconButton } from "../ui/icon-button";
import { Tooltip, TooltipProvider } from "../ui/tooltip";
import { AccountProvider } from "../../features/auth/account-context";
import { AccountArea } from "../../features/auth/account-area";
import { AuthDialog } from "../../features/auth/auth-dialog";
import { WeatherConfirmationProvider } from "../../features/weather/weather-confirmation";

// Mobile keeps the compact flow; desktop follows the pinned Light Map Focus references (SFA-TDEC-001).
const itemClass =
  "flex h-9 items-center gap-1 rounded-control px-1.5 text-[11px] text-muted transition-colors hover:bg-surface-2 hover:text-fg " +
  "sm:h-10 sm:gap-2 sm:px-2 sm:text-sm " +
  "md:h-[42px] md:gap-3 md:rounded-[10px] md:px-[14px] md:font-medium md:text-sidebar-muted md:hover:bg-sidebar-active/60 md:hover:text-sidebar-foreground " +
  "md:[&[aria-current=page]]:bg-sidebar-active md:[&[aria-current=page]]:text-sidebar-active-foreground md:[&[aria-current=page]]:hover:bg-sidebar-active";
// Collapsed (80px rail): 48 × 42 rows centered on the x=40 axis.
const collapsedItem = "md:h-[42px] md:w-12 md:justify-center md:gap-0 md:px-0";
const iconClass = "size-4 shrink-0 sm:size-5 md:text-sidebar-icon";

function Sidebar() {
  const collapsed = useSidebarStore((s) => s.collapsed);
  const toggle = useSidebarStore((s) => s.toggle);
  // Labels stay in the DOM (sr-only) so names remain accessible when collapsed.
  const label = cn(collapsed && "md:sr-only");

  return (
    <nav
      aria-label="Primary"
      className={cn(
        "relative flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-surface p-2 md:flex-col md:flex-nowrap md:items-stretch md:overflow-y-auto md:border-b-0 md:bg-sidebar md:px-4 md:pt-6 md:pb-4",
        collapsed ? "md:w-20 md:items-center" : "md:w-56",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-2 px-1 md:mb-6 md:px-2",
          collapsed ? "md:flex-col md:justify-center md:gap-2 md:px-0" : "md:h-10 md:justify-between",
        )}
      >
        <span className={cn("flex items-center gap-2 md:gap-3", collapsed && "md:justify-center")}>
          <Wind aria-hidden className="size-5 text-accent md:size-8 md:text-sidebar-icon" />
          <span
            className={cn(
              "text-base font-semibold md:text-[32px] md:leading-none md:tracking-[-0.02em] md:text-sidebar-foreground md:lowercase",
              label,
            )}
          >
            Atmos
          </span>
        </span>
        <IconButton
          label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          onClick={toggle}
          className="hidden md:inline-flex md:text-sidebar-icon md:hover:bg-sidebar-active md:hover:text-sidebar-foreground"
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
          "m-0 flex w-full min-w-0 list-none basis-full flex-wrap items-center justify-end gap-1 p-0 md:w-auto md:basis-auto md:flex-none md:flex-col md:flex-nowrap md:justify-start md:gap-2",
          collapsed ? "md:items-center" : "md:items-stretch",
        )}
      >
        <li>
          <Tooltip label="Overview">
            <Link to="/" activeOptions={{ exact: true }} className={cn(itemClass, collapsed && collapsedItem)}>
              <LayoutGrid aria-hidden className={iconClass} />
              <span className={label}>Overview</span>
            </Link>
          </Tooltip>
        </li>
        <li>
          <Tooltip label="Historical Analytics">
            <Link to="/analytics" className={cn(itemClass, collapsed && collapsedItem)}>
              <ChartLine aria-hidden className={iconClass} />
              <span className={label}>Historical Analytics</span>
            </Link>
          </Tooltip>
        </li>
        <li>
          <Tooltip label="Air Quality">
            <Link to="/air-quality" className={cn(itemClass, collapsed && collapsedItem)}>
              <Leaf aria-hidden className={iconClass} />
              <span className={label}>Air Quality</span>
            </Link>
          </Tooltip>
        </li>
        <li>
          <Tooltip label="Climate Analytics">
            <Link to="/climate-analytics" className={cn(itemClass, collapsed && collapsedItem)}>
              <Thermometer aria-hidden className={iconClass} />
              <span className={label}>Climate Analytics</span>
            </Link>
          </Tooltip>
        </li>
        <li>
          <Tooltip label="Solar & Astronomy">
            <Link to="/solar-and-astronomy" className={cn(itemClass, collapsed && collapsedItem)}>
              <Sun aria-hidden className={iconClass} />
              <span className={label}>Solar &amp; Astronomy</span>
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
