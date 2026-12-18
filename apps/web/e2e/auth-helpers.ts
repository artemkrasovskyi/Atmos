import { expect, type Page } from "@playwright/test";
import kyivWeather from "./fixtures/weather-kyiv.json" with { type: "json" };
import kyivCity from "./fixtures/city-kyiv.json" with { type: "json" };

export const FIXED_NOW = new Date("2026-12-11T10:30:00Z");
export const MARKER_KEY = "atmos.authMock.identity";
export type Op = "signIn" | "signUp" | "signInWithGoogle" | "getSession" | "signOut";
export interface Instruction {
  outcome?: string;
  /** Keeps the operation pending until release(). */
  hold?: boolean;
}

interface AuthFixture {
  queues: Record<string, Instruction[]>;
  calls: Record<string, number>;
  releases: Record<string, Array<() => void>>;
}

/** Fixture-only scenario driver: per-operation instruction queue, call counts and held results. */
export async function installAuthFixture(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __auth: AuthFixture; __atmosAuthFixture: (r: { operation: string }) => unknown };
    w.__auth = { queues: {}, calls: {}, releases: {} };
    w.__atmosAuthFixture = ({ operation }) => {
      const s = w.__auth;
      s.calls[operation] = (s.calls[operation] ?? 0) + 1;
      const ins = (s.queues[operation] ??= []).shift();
      if (ins?.hold) return new Promise((resolve) => (s.releases[operation] ??= []).push(() => resolve(ins)));
      return ins;
    };
  });
}

export const queue = (page: Page, op: Op, ...instructions: Instruction[]) =>
  page.evaluate(
    ([o, i]) => {
      const s = (window as unknown as { __auth: AuthFixture }).__auth;
      (s.queues[o] ??= []).push(...(i as Instruction[]));
    },
    [op, instructions] as const,
  );

/** Applies an instruction on the next page load(s), since a reload resets in-page fixture state. */
export const queueOnLoad = (page: Page, op: Op, ...instructions: Instruction[]) =>
  page.addInitScript(
    ([o, i]) => {
      const s = (window as unknown as { __auth: AuthFixture }).__auth;
      (s.queues[o] ??= []).push(...(i as Instruction[]));
    },
    [op, instructions] as const,
  );

export const callCounts = (page: Page) =>
  page.evaluate(() => ({ ...(window as unknown as { __auth: AuthFixture }).__auth.calls }));

export const release = (page: Page, op: Op) =>
  page.evaluate((o) => {
    const s = (window as unknown as { __auth: AuthFixture }).__auth;
    (s.releases[o] ?? []).splice(0).forEach((fn) => fn());
  }, op);

/** Records every request that is not the app itself and every Atmos API call. */
export async function mockApp(page: Page) {
  const seen = { api: [] as string[], external: [] as string[], popups: 0 };
  await page.clock.install({ time: FIXED_NOW });
  await page.route(/^https:\/\/api\.mapbox\.com\/styles\/v1\/mapbox\/dark-v11/, (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [{ id: "background", type: "background", paint: { "background-color": "#333" } }],
      },
    }),
  );
  await page.route("**/api/**", (route) => {
    const url = new URL(route.request().url());
    seen.api.push(url.pathname);
    if (url.pathname.endsWith("/weather/weather")) return route.fulfill({ json: kyivWeather });
    if (url.pathname.endsWith("/weather/city")) return route.fulfill({ json: kyivCity });
    if (url.pathname.endsWith("/weather/cities")) return route.fulfill({ json: { locations: [] } });
    return route.fulfill({ status: 404, json: {} });
  });
  const origin = new URL(page.context().browser() ? "http://localhost:4174" : "http://localhost:4174").origin;
  page.on("request", (r) => {
    const u = r.url();
    if (!u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:") && !/mapbox\.com/.test(u)) {
      seen.external.push(u);
    }
  });
  page.on("popup", () => (seen.popups += 1));
  return seen;
}

export const account = (page: Page) => page.getByTestId("account-area");
export const dialog = (page: Page) => page.getByRole("dialog");
export const marker = (page: Page) => page.evaluate((k) => localStorage.getItem(k), MARKER_KEY);

export async function expectGuest(page: Page) {
  await expect(account(page).getByRole("button", { name: "Sign in" })).toBeVisible();
}
export async function expectAuthenticated(page: Page, name = "Local User") {
  await expect(page.getByTestId("account-name")).toHaveText(name);
}
