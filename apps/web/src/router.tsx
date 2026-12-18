import { createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { AppShell } from "./components/layout/app-shell";
import { HistoricalAnalyticsPage } from "./features/history/analytics-page";
import { AirQualityPage } from "./features/air-quality/air-quality-page";
import { ClimateAnalyticsPage } from "./features/climate/climate-page";
import { SolarAstronomyPage } from "./features/solar/solar-page";
import { NotFoundPage, OverviewPage, RouteError } from "./components/layout/route-states";

const rootRoute = createRootRoute({ component: AppShell });

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: OverviewPage });

const analyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/analytics",
  component: HistoricalAnalyticsPage,
});

const airQualityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/air-quality",
  component: AirQualityPage,
});

const climateAnalyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/climate-analytics",
  component: ClimateAnalyticsPage,
});

const solarAstronomyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/solar-and-astronomy",
  component: SolarAstronomyPage,
});

// Catch-all keeps the shell visible for unknown URLs.
const notFoundRoute = createRoute({ getParentRoute: () => rootRoute, path: "$", component: NotFoundPage });

export const routeTree = rootRoute.addChildren([
  indexRoute,
  analyticsRoute,
  airQualityRoute,
  climateAnalyticsRoute,
  solarAstronomyRoute,
  notFoundRoute,
]);

export const createAppRouter = (history?: Parameters<typeof createRouter>[0]["history"]) =>
  createRouter({ routeTree, history, defaultErrorComponent: RouteError });

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
