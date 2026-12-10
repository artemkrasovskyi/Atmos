import { createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { AppShell } from "./components/layout/app-shell";
import { NotFoundPage, OverviewPage, RouteError } from "./components/layout/route-states";

const rootRoute = createRootRoute({ component: AppShell });

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: OverviewPage });

// Catch-all keeps the shell visible for unknown URLs.
const notFoundRoute = createRoute({ getParentRoute: () => rootRoute, path: "$", component: NotFoundPage });

export const routeTree = rootRoute.addChildren([indexRoute, notFoundRoute]);

export const createAppRouter = (history?: Parameters<typeof createRouter>[0]["history"]) =>
  createRouter({ routeTree, history, defaultErrorComponent: RouteError });

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
