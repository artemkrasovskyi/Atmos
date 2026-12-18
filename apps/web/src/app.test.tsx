import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { healthResponseSchema } from "@atmos/contracts";
import { createAppRouter } from "./router";
import { AppShell } from "./components/layout/app-shell";
import { RouteError } from "./components/layout/route-states";
import { createQueryClient } from "./query/client";
import { IconButton } from "./components/ui/icon-button";
import { TooltipProvider } from "./components/ui/tooltip";

const renderApp = (path = "/") => {
  const fetchSpy = vi.fn();
  vi.stubGlobal("fetch", fetchSpy);
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }));
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, fetchSpy };
};

describe("Overview shell", () => {
  it("renders three regions and guest account entry with no requests or fake weather", async () => {
    const { fetchSpy } = renderApp();
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeTruthy();
    expect(screen.getByRole("main")).toBeTruthy();
    expect(screen.getByRole("complementary", { name: "Widgets" })).toBeTruthy();
    expect(screen.queryByText(/°/)).toBeNull();
    expect((await screen.findAllByRole("button", { name: "Sign in" })).length).toBeGreaterThan(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("marks Overview active and opens Historical Analytics as a guest route", async () => {
    const { router } = renderApp();
    const overview = await screen.findByRole("link", { name: "Overview" });
    expect(overview.getAttribute("aria-current")).toBe("page");
    const analytics = screen.getByRole("link", { name: /Historical Analytics/ });
    expect(analytics.getAttribute("aria-current")).toBeNull();
    await userEvent.click(analytics);
    expect(await screen.findByRole("heading", { name: "Historical Analytics" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/analytics");
    expect(screen.getByRole("link", { name: /Historical Analytics/ }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Overview" }).getAttribute("aria-current")).toBeNull();
    expect((await screen.findAllByRole("button", { name: "Sign in" })).length).toBeGreaterThan(0);
  });

  it("opens Climate Analytics as a guest from expanded and collapsed navigation", async () => {
    const { router, fetchSpy } = renderApp();
    await screen.findByRole("heading", { name: "Overview" });
    const link = screen.getByRole("link", { name: "Climate Analytics" });
    expect(link.getAttribute("aria-current")).toBeNull();
    await userEvent.click(link);
    expect(await screen.findByRole("heading", { name: "Climate Analytics" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/climate-analytics");
    expect(screen.getByRole("link", { name: "Climate Analytics" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Overview" }).getAttribute("aria-current")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    await userEvent.click(screen.getByRole("link", { name: "Overview" }));
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeTruthy();
    const collapsedLink = screen.getByRole("link", { name: "Climate Analytics" });
    collapsedLink.focus();
    expect(document.activeElement).toBe(collapsedLink);
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "Climate Analytics" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/climate-analytics");
    expect(screen.getByRole("link", { name: "Climate Analytics" }).getAttribute("aria-current")).toBe("page");
    await userEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("opens Solar & Astronomy as a guest from expanded and collapsed navigation", async () => {
    const { router, fetchSpy } = renderApp();
    await screen.findByRole("heading", { name: "Overview" });
    const link = screen.getByRole("link", { name: "Solar & Astronomy" });
    expect(link.getAttribute("aria-current")).toBeNull();
    await userEvent.click(link);
    expect(await screen.findByRole("heading", { name: "Solar & Astronomy" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/solar-and-astronomy");
    expect(screen.getByRole("link", { name: "Solar & Astronomy" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Overview" }).getAttribute("aria-current")).toBeNull();
    await waitFor(() => expect(screen.getByTestId("saa-results")).toBeTruthy());

    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    await userEvent.click(screen.getByRole("link", { name: "Overview" }));
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeTruthy();
    const collapsedLink = screen.getByRole("link", { name: "Solar & Astronomy" });
    collapsedLink.focus();
    expect(document.activeElement).toBe(collapsedLink);
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "Solar & Astronomy" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/solar-and-astronomy");
    expect(screen.getByRole("link", { name: "Solar & Astronomy" }).getAttribute("aria-current")).toBe("page");
    await userEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("shows an unknown-route state with a working Overview link", async () => {
    const { router } = renderApp("/nope");
    expect(await screen.findByText("Page not found")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeTruthy();
    await userEvent.click(screen.getByRole("link", { name: "Back to Overview" }));
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/");
  });

  it("keeps the route when the sidebar is toggled", async () => {
    const { router } = renderApp();
    const toggle = await screen.findByRole("button", { name: "Collapse sidebar" });
    await userEvent.click(toggle);
    const expand = screen.getByRole("button", { name: "Expand sidebar" });
    expect(expand.getAttribute("aria-expanded")).toBe("false");
    expect(router.state.location.pathname).toBe("/");
    expect(screen.getByRole("link", { name: "Overview" }).getAttribute("aria-current")).toBe("page");
    await userEvent.click(expand);
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeTruthy();
  });

  it("contains a route failure inside the shell", async () => {
    const root = createRootRoute({ component: AppShell });
    const boom = createRoute({
      getParentRoute: () => root,
      path: "/",
      component: () => {
        throw new Error("secret stack detail");
      },
    });
    const router = createRouter({
      routeTree: root.addChildren([boom]),
      history: createMemoryHistory({ initialEntries: ["/"] }),
      defaultErrorComponent: RouteError,
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Something went wrong")).toBeTruthy();
    expect(screen.queryByText(/secret stack detail/)).toBeNull();
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeTruthy();
  });
});

describe("IconButton", () => {
  it("exposes an accessible name", () => {
    render(
      <TooltipProvider>
        <IconButton label="Close panel">x</IconButton>
      </TooltipProvider>,
    );
    expect(screen.getByRole("button", { name: "Close panel" })).toBeTruthy();
  });
});

describe("shared health schema in the browser target", () => {
  it("accepts valid and rejects malformed payloads", () => {
    expect(healthResponseSchema.safeParse({ status: "ok" }).success).toBe(true);
    expect(healthResponseSchema.safeParse({ status: "bad" }).success).toBe(false);
  });
});

describe("query provider", () => {
  it("applies no-refetch defaults", () => {
    const o = createQueryClient().getDefaultOptions().queries!;
    expect(o).toMatchObject({
      staleTime: Infinity,
      refetchInterval: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      refetchOnMount: false,
    });
  });
});
