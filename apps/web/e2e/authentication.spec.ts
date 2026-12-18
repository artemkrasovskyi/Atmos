import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  account,
  callCounts,
  dialog,
  expectAuthenticated,
  expectGuest,
  installAuthFixture,
  marker,
  mockApp,
  queue,
  queueOnLoad,
  release,
} from "./auth-helpers";
import { mkdirSync } from "node:fs";

// Fixture profile only: the e2e build alone contains the scenario driver.
const SENTINEL = "Sentinel-Passw0rd!";
const CAPTURE_DIR = process.env.E2E_CAPTURE_DIR;

test.beforeEach(async ({ page }) => {
  await installAuthFixture(page);
});

const openSignIn = async (page: Page) => {
  await account(page).getByRole("button", { name: "Sign in" }).click();
  await expect(dialog(page).getByRole("heading", { name: "Sign in" })).toBeVisible();
};
const openSignUp = async (page: Page) => {
  await account(page).getByRole("button", { name: "Sign up" }).click();
  await expect(dialog(page).getByRole("heading", { name: "Create account" })).toBeVisible();
};
const fillSignIn = async (page: Page, email = "local@example.com", password = SENTINEL) => {
  await dialog(page).getByLabel("Email").fill(email);
  await dialog(page).locator('input[name="password"]').fill(password);
};
const submit = (page: Page, name: "Sign in" | "Sign up") =>
  dialog(page).getByRole("button", { name, exact: true }).first();
const forecast = (page: Page) => page.getByRole("group", { name: "7-day forecast" });
const cursorOf = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).cursor);

test.describe("public access and session lifecycle (AF-FE-AC-001, 002, 012–016)", () => {
  test("checking state keeps weather usable; guest then both routes work; no polling", async ({ page }) => {
    await mockApp(page);
    await page.goto("/");
    await queueOnLoad(page, "getSession", { hold: true });
    await page.reload();
    await expect(account(page).getByRole("status")).toContainText("Checking session");
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toBeVisible();
    await release(page, "getSession");
    await expectGuest(page);
    await expect(account(page).getByRole("button", { name: "Sign up" })).toBeVisible();
    await expect(page.getByTestId("history-results")).toBeVisible();
    // No navigation/focus/reconnect/idle refetch.
    await page.getByRole("link", { name: "Overview" }).click();
    await page.evaluate(() => {
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("online"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.fastForward(60_000);
    expect((await callCounts(page)).getSession).toBe(1);
    // Account area is a labelled region, not a full Account & Preferences modal.
    await expect(page.getByText(/Account & Preferences/)).toHaveCount(0);
  });

  test("restores a local session across reload and routes; expiry returns to guest", async ({ page }) => {
    await mockApp(page);
    await page.goto("/");
    await openSignIn(page);
    await fillSignIn(page);
    await submit(page, "Sign in").click();
    await expectAuthenticated(page);
    await expect(page.getByTestId("account-initials")).toHaveText("LU");
    expect(JSON.parse((await marker(page))!)).toEqual({ v: 1, identityId: "demo-email" });

    await page.reload();
    await expectAuthenticated(page);
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expectAuthenticated(page);
    await expect(page.getByTestId("history-results")).toBeVisible();

    await queueOnLoad(page, "getSession", { outcome: "expired" });
    await page.reload();
    await expectGuest(page);
    expect(await marker(page)).toBeNull();
    await expect(page.getByTestId("history-results")).toBeVisible(); // reload stays on Analytics
  });

  test("session lookup failure is account-local and retried only explicitly", async ({ page }) => {
    await mockApp(page);
    await page.goto("/");
    await queueOnLoad(page, "getSession", { outcome: "service-error" });
    await page.reload();
    await expect(account(page).getByRole("alert")).toContainText("Couldn't check your session");
    await expect(page.getByTestId("account-name")).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    await page.clock.fastForward(30_000);
    expect((await callCounts(page)).getSession).toBe(1);
    await account(page).getByRole("button", { name: "Retry" }).click();
    await expectGuest(page);
    expect((await callCounts(page)).getSession).toBe(2);
  });

  test("sign-out success clears the marker only; failure keeps identity and retries", async ({ page }) => {
    await mockApp(page);
    await page.goto("/");
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    const cityBefore = await page.evaluate(() => localStorage.getItem("atmos.activeLocation"));
    expect(cityBefore).not.toBeNull();
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await page.getByRole("button", { name: "Sign in" }).first().click();
    await fillSignIn(page);
    await submit(page, "Sign in").click();
    await expect(page.getByTestId("account-initials")).toBeVisible();
    await queue(page, "signOut", { outcome: "service-error" });
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await expect(account(page).getByRole("alert")).toContainText("Couldn't sign you out");
    await expect(page.getByTestId("account-initials")).toBeVisible();
    expect(await marker(page)).not.toBeNull();
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await expect(page.getByTestId("account-initials")).toHaveCount(0);
    expect(await marker(page)).toBeNull();
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(account(page).getByRole("button", { name: "Sign in" })).toBeVisible();
    await page.reload();
    await expect(account(page).getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("atmos.activeLocation"))).toBe(cityBefore);
    expect(await page.evaluate(() => localStorage.getItem("atmos.sidebar"))).toContain('"collapsed":true');
  });
});

test.describe("collapsed rail error visibility (AF-FE-AC-014, 016; VER-001/002)", () => {
  /** Actually rendered: visible, non-empty box, inside the viewport and not clipped by the 80px rail. */
  async function expectActuallyVisible(page: Page, testId: string, text: RegExp) {
    const el = page.getByTestId(testId);
    await expect(el).toBeVisible();
    if (CAPTURE_DIR) {
      mkdirSync(CAPTURE_DIR, { recursive: true });
      await page.screenshot({ path: `${CAPTURE_DIR}/desktop-1440x1000-collapsed-${testId}.png` });
    }
    await expect(el).toHaveText(text);
    const box = await el.boundingBox();
    expect(box && box.width > 0 && box.height > 0).toBe(true);
    const rail = (await page.getByRole("navigation", { name: "Primary" }).boundingBox())!;
    expect(box!.x).toBeGreaterThanOrEqual(rail.x);
    expect(box!.x + box!.width).toBeLessThanOrEqual(rail.x + rail.width + 0.5);
    expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    expect(await el.evaluate((n) => n.scrollWidth <= n.clientWidth + 1)).toBe(true);
  }

  test("session lookup failure is visibly reported and retried in the collapsed rail", async ({ page }) => {
    await mockApp(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await queueOnLoad(page, "getSession", { outcome: "service-error" });
    await page.reload();
    await expectActuallyVisible(page, "account-session-error", /Session check failed/);
    await expect(page.getByTestId("account-name")).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    await page.clock.fastForward(30_000);
    expect((await callCounts(page)).getSession).toBe(1);
    await account(page).getByRole("button", { name: "Retry session check" }).click();
    await expect(page.getByTestId("account-session-error")).toHaveCount(0);
    expect((await callCounts(page)).getSession).toBe(2);
    await expect(account(page).getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("sign-out failure is visibly reported and retried in the collapsed rail", async ({ page }) => {
    await mockApp(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await account(page).getByRole("button", { name: "Sign in" }).click();
    await fillSignIn(page);
    await submit(page, "Sign in").click();
    await expect(page.getByTestId("account-initials")).toBeVisible();
    await queue(page, "signOut", { outcome: "service-error" });
    await account(page).getByRole("button", { name: "Sign out" }).click();
    await expectActuallyVisible(page, "account-signout-error", /Sign out failed/);
    await expect(page.getByTestId("account-initials")).toBeVisible();
    expect(await marker(page)).not.toBeNull();
    await account(page).getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByTestId("account-initials")).toHaveCount(0);
    await expect(page.getByTestId("account-signout-error")).toHaveCount(0);
    expect(await marker(page)).toBeNull();
    expect((await callCounts(page)).signOut).toBe(2);
  });
});

test.describe("dialogs and email forms (AF-FE-AC-003–009)", () => {
  test("modal navigation, keyboard focus and omissions; context is preserved", async ({ page }) => {
    await mockApp(page);
    await page.goto("/");
    await forecast(page)
      .getByRole("button", { name: /^Select/ })
      .filter({ hasNot: page.locator("[disabled]") })
      .nth(3)
      .click();
    const pressed = await forecast(page).locator('button[aria-pressed="true"]').getAttribute("aria-label");
    const url = page.url();

    await openSignIn(page);
    await expect(dialog(page).getByLabel("Email")).toBeFocused();
    for (const text of [/forgot/i, /remember me/i, /terms|privacy/i, /favorites|sync/i]) {
      await expect(dialog(page).getByText(text)).toHaveCount(0);
    }
    await expect(dialog(page).getByTestId("auth-local-context")).toContainText("Browser-local session only");
    await expect(dialog(page).getByTestId("auth-google-context")).toContainText("no Google connection");
    // Focus stays inside the modal while tabbing around.
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      // The native modal makes the page behind inert: focus never lands in the shell or content.
      expect(await page.evaluate(() => !!document.activeElement?.closest("dialog"))).toBe(true);
    }
    await page.keyboard.press("Shift+Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("dialog"))).toBe(true);

    await dialog(page).getByRole("button", { name: "Sign up" }).click();
    await expect(dialog(page).getByRole("heading", { name: "Create account" })).toBeVisible();
    await expect(dialog(page).getByLabel("Name")).toBeFocused();
    await expect(dialog(page).getByTestId("auth-local-context")).toContainText(
      "not an online account",
    );
    await expect(dialog(page).getByTestId("auth-google-context")).toContainText("no Google connection");
    await expect(dialog(page).getByLabel(/confirm/i)).toHaveCount(0);
    await dialog(page).getByRole("button", { name: "Sign in" }).click();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(account(page).getByRole("button", { name: "Sign in" })).toBeFocused();

    expect(page.url()).toBe(url);
    await expect(forecast(page).locator('button[aria-pressed="true"]')).toHaveAttribute("aria-label", pressed!);
    expect((await callCounts(page)).signIn ?? 0).toBe(0);
  });

  test("sign-in validation, masking, single-flight, failures, retry and context", async ({ page }) => {
    await mockApp(page);
    await page.goto("/analytics");
    await page.getByRole("group", { name: "Period" }).getByRole("button", { name: "Last 90 days" }).click();
    await openSignIn(page);
    const pw = dialog(page).locator('input[name="password"]');
    await expect(pw).toHaveAttribute("type", "password");
    await dialog(page).getByRole("button", { name: "Show password" }).click();
    await expect(pw).toHaveAttribute("type", "text");
    await dialog(page).getByRole("button", { name: "Hide password" }).click();

    await submit(page, "Sign in").click();
    await expect(dialog(page).getByText("Enter your email.")).toBeVisible();
    await expect(dialog(page).getByText("Enter your password.")).toBeVisible();
    await dialog(page).getByLabel("Email").fill("not-an-email");
    await pw.fill("x");
    await submit(page, "Sign in").click();
    await expect(dialog(page).getByText("Enter a valid email address.")).toBeVisible();
    await expect(dialog(page).getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
    await expect(dialog(page).getByLabel("Email")).toHaveAttribute("aria-describedby", /error/);
    expect((await callCounts(page)).signIn ?? 0).toBe(0);

    await fillSignIn(page, "keep@example.com");
    await queue(page, "signIn", { hold: true });
    await submit(page, "Sign in").click();
    const busySubmit = dialog(page).getByRole("button", { name: "Signing in…" });
    await expect(busySubmit).toBeVisible();
    await expect(busySubmit).toHaveAttribute("aria-disabled", "true");
    expect(await cursorOf(busySubmit), "busy auth submit cursor").toBe("not-allowed");
    const busyGoogle = dialog(page).getByRole("button", { name: "Use local Google profile" });
    await expect(busyGoogle).toHaveAttribute("aria-disabled", "true");
    expect(await cursorOf(busyGoogle), "busy Google button cursor").toBe("not-allowed");
    await dialog(page).getByRole("button", { name: "Signing in…" }).click({ force: true });
    await dialog(page).getByRole("button", { name: "Use local Google profile" }).click({ force: true });
    await page.keyboard.press("Enter");
    expect(await callCounts(page)).toMatchObject({ signIn: 1 });
    expect((await callCounts(page)).signInWithGoogle ?? 0).toBe(0);
    await queue(page, "signIn", { outcome: "invalid-credentials" });
    await release(page, "signIn"); // held attempt finishes ok: pass through, re-queue for next
    await expectAuthenticated(page);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expectGuest(page);

    await openSignIn(page);
    await expect(dialog(page).locator('input[name="password"]')).toHaveValue("");
    await fillSignIn(page, "keep@example.com");
    await submit(page, "Sign in").click();
    await expect(dialog(page).getByRole("alert")).toContainText("Check your email and password");
    await expect(dialog(page).getByRole("alert")).not.toContainText(/exist|no account/i);
    await expect(dialog(page).getByLabel("Email")).toHaveValue("keep@example.com");
    await queue(page, "signIn", { outcome: "service-error" });
    await submit(page, "Sign in").click();
    await expect(dialog(page).getByRole("alert")).toContainText("Something went wrong");
    await submit(page, "Sign in").click();
    await expect(dialog(page)).toHaveCount(0);
    await expectAuthenticated(page);
    expect(new URL(page.url()).pathname).toBe("/analytics");
    await expect(
      page.getByRole("group", { name: "Period" }).getByRole("button", { name: "Last 90 days" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("storage failure feedback describes a local session without demo branding", async ({ page }) => {
    await mockApp(page);
    await page.goto("/");
    await openSignIn(page);
    await fillSignIn(page);
    await queue(page, "signIn", { outcome: "storage-error" });
    await submit(page, "Sign in").click();
    const alert = dialog(page).getByRole("alert");
    await expect(alert).toContainText("This browser couldn't save the local session.");
    await expect(alert).not.toContainText(/demo/i);
    await expectGuest(page);
    expect(await marker(page)).toBeNull();
  });

  test("sign-up validation, duplicate, failure, retry and immediate sign-in", async ({ page }) => {
    await mockApp(page);
    await page.goto("/");
    await openSignUp(page);
    await submit(page, "Sign up").click();
    await expect(dialog(page).getByText("Enter your name.")).toBeVisible();
    await dialog(page).getByLabel("Name").fill("Ada");
    await dialog(page).getByLabel("Email").fill("bad");
    await dialog(page).locator('input[name="password"]').fill("1234567");
    await submit(page, "Sign up").click();
    await expect(dialog(page).getByText("Enter a valid email address.")).toBeVisible();
    await expect(dialog(page).getByText("Use at least 8 characters.")).toBeVisible();
    expect((await callCounts(page)).signUp ?? 0).toBe(0);
    await dialog(page).getByLabel("Email").fill("ada@example.com");
    await dialog(page).locator('input[name="password"]').fill("12345678");
    await queue(page, "signUp", { outcome: "duplicate-account" }, { outcome: "service-error" });
    await submit(page, "Sign up").click();
    await expect(dialog(page).getByRole("alert")).toContainText("different email");
    await submit(page, "Sign up").click();
    await expect(dialog(page).getByRole("alert")).toContainText("Something went wrong");
    await submit(page, "Sign up").click();
    await expect(dialog(page)).toHaveCount(0);
    await expectAuthenticated(page);
    await expect(page.getByText(/verify|activation/i)).toHaveCount(0);
  });

  test("password never survives dismissal, mode switch or success; cancelled attempts do not commit", async ({
    page,
  }) => {
    await mockApp(page);
    await page.goto("/");
    await openSignIn(page);
    await fillSignIn(page);
    await dialog(page).getByRole("button", { name: "Show password" }).click();
    await dialog(page).getByRole("button", { name: "Sign up" }).click();
    await expect(dialog(page).locator('input[name="password"]')).toHaveValue("");
    await expect(dialog(page).locator('input[name="password"]')).toHaveAttribute("type", "password");
    await dialog(page).locator('input[name="password"]').fill(SENTINEL);
    await dialog(page).getByRole("button", { name: "Close" }).click();
    await openSignUp(page);
    await expect(dialog(page).locator('input[name="password"]')).toHaveValue("");

    // Cancel a pending sign-up by dismissing; the scheduled result must not change anything.
    await dialog(page).getByLabel("Name").fill("Ada");
    await dialog(page).getByLabel("Email").fill("ada@example.com");
    await dialog(page).locator('input[name="password"]').fill("12345678");
    await queue(page, "signUp", { hold: true });
    await submit(page, "Sign up").click();
    await expect(dialog(page).getByRole("button", { name: "Creating account…" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await release(page, "signUp");
    await page.waitForTimeout(300);
    await expectGuest(page);
    expect(await marker(page)).toBeNull();
    await page.reload();
    await expectGuest(page);
    await expect(dialog(page)).toHaveCount(0);
  });
});

test.describe("simulated Google authentication (AF-FE-AC-010, 011)", () => {
  for (const mode of ["sign-in", "sign-up"] as const) {
    test(`success, cancellation and failure from ${mode}`, async ({ page }) => {
      const seen = await mockApp(page);
      await page.goto("/");
      const open = mode === "sign-in" ? openSignIn : openSignUp;
      await open(page);
      await dialog(page).getByLabel("Email").fill("kept@example.com");
      await queue(page, "signInWithGoogle", { outcome: "cancelled" }, { outcome: "provider-failed" }, { hold: true });
      await dialog(page).getByRole("button", { name: "Use local Google profile" }).click();
      await expect(dialog(page).getByRole("alert")).toContainText("cancelled");
      await expect(dialog(page).getByLabel("Email")).toHaveValue("kept@example.com");
      await expectGuest(page);
      await dialog(page).getByRole("button", { name: "Use local Google profile" }).click();
      await expect(dialog(page).getByRole("alert")).toContainText("didn't complete");
      await dialog(page).getByRole("button", { name: "Use local Google profile" }).click();
      const busyGoogle = dialog(page).getByRole("button", { name: "Using local profile…" });
      await expect(busyGoogle).toBeVisible();
      await expect(busyGoogle).toHaveAttribute("aria-disabled", "true");
      expect(await cursorOf(busyGoogle), "busy Google profile cursor").toBe("not-allowed");
      const busySubmit = submit(page, mode === "sign-in" ? "Sign in" : "Sign up");
      await expect(busySubmit).toHaveAttribute("aria-disabled", "true");
      expect(await cursorOf(busySubmit), "busy Google submit cursor").toBe("not-allowed");
      await submit(page, mode === "sign-in" ? "Sign in" : "Sign up").click({ force: true });
      await dialog(page).getByRole("button", { name: "Using local profile…" }).click({ force: true });
      expect(await callCounts(page)).toMatchObject({ signInWithGoogle: 3 });
      expect((await callCounts(page)).signIn ?? 0).toBe(0);
      expect((await callCounts(page)).signUp ?? 0).toBe(0);
      await release(page, "signInWithGoogle");
      await expectAuthenticated(page, "Local Profile");
      await expect(page.getByTestId("account-initials")).toHaveText("LP");
      expect(JSON.parse((await marker(page))!).identityId).toBe("demo-google");
      expect(seen.popups).toBe(0);
      expect(seen.external).toEqual([]);
      expect(seen.api.filter((p) => !/\/weather\/(weather|city|cities)$/.test(p))).toEqual([]);
    });
  }
});

test.describe("layouts and sensitive data (AF-FE-AC-003, 004, 018)", () => {
  test("collapsed rail and narrow widths reach both forms without overflow", async ({ page }) => {
    await mockApp(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await page.getByRole("button", { name: "Sign up" }).first().click();
    await expect(dialog(page).getByRole("heading", { name: "Create account" })).toBeVisible();
    await dialog(page).getByRole("button", { name: "Close" }).click();
    await page.setViewportSize({ width: 390, height: 420 });
    await expectGuest(page);
    await openSignUp(page);
    await dialog(page).getByRole("button", { name: "Use local Google profile" }).scrollIntoViewIfNeeded();
    await expect(dialog(page).getByRole("button", { name: "Use local Google profile" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await dialog(page).evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
  });

  test("submitted values never reach storage or the console; only the identity reference persists", async ({
    page,
  }) => {
    await mockApp(page);
    const logs: string[] = [];
    page.on("console", (m) => logs.push(m.text()));
    await page.goto("/");
    await openSignUp(page);
    await dialog(page).getByLabel("Name").fill("Sentinel Name");
    await dialog(page).getByLabel("Email").fill("sentinel@example.com");
    await dialog(page).locator('input[name="password"]').fill(SENTINEL);
    await submit(page, "Sign up").click();
    await expectAuthenticated(page);
    const dump = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
    expect(dump).not.toMatch(/Sentinel|sentinel/);
    expect(logs.join("\n")).not.toMatch(/Sentinel|sentinel/);
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("atmos.authMock")))).toEqual([
      "atmos.authMock.identity",
    ]);
  });
});

test.describe("sidebar Figma alignment (FFE-SHELL-008, 009)", () => {
  test("desktop expanded and collapsed sidebar geometry, palette and states", async ({ page }) => {
    await mockApp(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expectGuest(page);

    const nav = page.getByRole("navigation", { name: "Primary" });
    const overview = page.getByRole("link", { name: "Overview" });
    const analytics = page.getByRole("link", { name: /Historical Analytics/ });
    const record = (locator: typeof nav, props: string[]) =>
      locator.evaluate((el, names) => {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const out: Record<string, string | number> = { x: r.x, y: r.y, width: r.width, height: r.height };
        for (const name of names) out[name] = s.getPropertyValue(name);
        return out;
      }, props);

    const expandedNav = await record(nav, ["background-color"]);
    expect(expandedNav).toMatchObject({ x: 0, y: 0, width: 224, height: 1000, "background-color": "rgb(21, 29, 41)" });

    const overviewExpanded = await record(overview, ["background-color", "color", "border-radius", "padding-left"]);
    expect(overviewExpanded).toMatchObject({
      x: 16,
      width: 192,
      height: 42,
      "background-color": "rgb(39, 53, 71)",
      color: "rgb(174, 213, 239)",
      "border-radius": "10px",
      "padding-left": "14px",
    });
    await expect(overview).toHaveAttribute("aria-current", "page");
    const analyticsExpanded = await record(analytics, ["background-color", "color"]);
    expect(analyticsExpanded).toMatchObject({
      x: 16,
      y: (overviewExpanded.y as number) + 50,
      width: 192,
      height: 42,
      "background-color": "rgba(0, 0, 0, 0)",
      color: "rgb(150, 165, 182)",
    });
    await expect(analytics).not.toHaveAttribute("aria-current", "page");

    const accountExpanded = await record(page.getByTestId("account-area"), ["border-top-width", "border-top-color"]);
    expect(accountExpanded).toMatchObject({
      x: 24,
      width: 176,
      "border-top-width": "1px",
      "border-top-color": "rgb(50, 64, 82)",
    });
    expect((await page.getByText("Atmos", { exact: true }).evaluate((el) => getComputedStyle(el))).textTransform).toBe(
      "lowercase",
    );

    // Hover and keyboard focus stay distinct; the current link keeps its treatment while hovered/focused.
    await analytics.hover();
    await expect.poll(() => analytics.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(237, 243, 248)");
    expect(await analytics.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
    await overview.hover();
    await expect.poll(() => overview.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(174, 213, 239)");
    expect(await overview.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(39, 53, 71)");

    await page.mouse.move(900, 900);
    await analytics.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(analytics).toBeFocused();
    expect(await analytics.evaluate((el) => el.matches(":focus-visible"))).toBe(true);
    await expect.poll(() => analytics.evaluate((el) => getComputedStyle(el).outlineColor)).toBe("rgb(106, 165, 255)");
    expect(await analytics.evaluate((el) => getComputedStyle(el).outlineWidth)).toBe("2px");

    // Collapsed rail: 80 px, 48 × 42 rows and every control centered on x = 40 inside the rail.
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    const collapsedNav = await record(nav, []);
    expect(collapsedNav).toMatchObject({ x: 0, width: 80 });
    const overviewCollapsed = await record(overview, ["background-color", "color"]);
    expect(overviewCollapsed).toMatchObject({
      x: 16,
      width: 48,
      height: 42,
      "background-color": "rgb(39, 53, 71)",
      color: "rgb(174, 213, 239)",
    });
    const analyticsCollapsed = await record(analytics, []);
    expect(analyticsCollapsed).toMatchObject({ x: 16, width: 48, height: 42 });
    expect((overviewCollapsed.x as number) + (overviewCollapsed.width as number) / 2).toBe(40);
    expect((analyticsCollapsed.x as number) + (analyticsCollapsed.width as number) / 2).toBe(40);
    expect(await page.getByTestId("account-area").evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");

    for (const control of [
      page.getByRole("button", { name: "Expand sidebar" }),
      account(page).getByRole("button", { name: "Sign in" }),
      account(page).getByRole("button", { name: "Sign up" }),
    ]) {
      const box = (await control.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(80);
      expect(box.x + box.width / 2).toBe(40);
    }
    await expect(overview).toHaveAccessibleName("Overview");
    await expect(analytics).toHaveAccessibleName("Historical Analytics");
    await overview.hover();
    await expect(page.getByRole("tooltip")).toHaveText("Overview");

    // Navigating by keyboard preserves the collapsed preference across a reload.
    await analytics.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("history-results")).toBeVisible();
    await expect(analytics).toHaveAttribute("aria-current", "page");
    await expect(overview).not.toHaveAttribute("aria-current", "page");
    await expect.poll(() => analytics.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(39, 53, 71)");
    await page.reload();
    await expect(page.getByTestId("history-results")).toBeVisible();
    expect((await record(nav, [])).width).toBe(80);
    await expect(analytics).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  });

  test("collapsed pending sign-out is visually distinct from idle and keeps guarded behavior (VER-001, SFA-FE-AC-004)", async ({
    page,
  }) => {
    await mockApp(page);
    await page.goto("/");
    await openSignIn(page);
    await fillSignIn(page);
    await submit(page, "Sign in").click();
    await expectAuthenticated(page);
    await page.getByRole("button", { name: "Collapse sidebar" }).click();

    const describeSignOut = (locator: Locator) =>
      locator.evaluate((el) => {
        const style = getComputedStyle(el);
        const icon = el.querySelector("svg");
        const rect = el.getBoundingClientRect();
        return {
          ariaDisabled: el.getAttribute("aria-disabled"),
          ariaBusy: el.getAttribute("aria-busy"),
          color: style.color,
          backgroundColor: style.backgroundColor,
          opacity: style.opacity,
          iconClass: icon?.getAttribute("class") ?? "",
          spinning: Boolean(el.querySelector("svg.animate-spin")),
          rect: { x: rect.x, width: rect.width, height: rect.height },
        };
      });

    const signOut = account(page).getByRole("button", { name: "Sign out" });
    await expect(signOut).toBeVisible();
    const idle = await describeSignOut(signOut);
    expect(idle.ariaDisabled).toBe("false");
    expect(idle.spinning).toBe(false);

    await queue(page, "signOut", { hold: true });
    await signOut.click();
    const pending = account(page).getByRole("button", { name: "Signing out…" });
    await expect(pending).toBeVisible();
    await expect(pending).toHaveAttribute("aria-disabled", "true");
    await expect(pending).toHaveAttribute("aria-busy", "true");
    expect(await cursorOf(pending), "collapsed pending sign-out cursor").toBe("not-allowed");
    expect(
      await pending.locator("svg").evaluate((el) => getComputedStyle(el).cursor),
      "collapsed pending sign-out icon cursor",
    ).toBe("not-allowed");
    await page.mouse.move(900, 900);
    await expect.poll(() => pending.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(174, 213, 239)");
    const waiting = await describeSignOut(pending);
    expect(waiting.spinning).toBe(true);
    expect(waiting.iconClass).not.toBe(idle.iconClass);
    expect(waiting.color).not.toBe(idle.color);
    expect(waiting.rect).toEqual(idle.rect);
    expect(waiting.rect.x + waiting.rect.width / 2).toBe(40);

    // Pending is guarded: a second click cannot issue another sign-out request.
    await pending.click({ force: true });
    await page.waitForTimeout(100);
    expect((await callCounts(page)).signOut).toBe(1);
    await release(page, "signOut");
    await expectGuest(page);
    expect((await callCounts(page)).signOut).toBe(1);

    // Failure regression: pending decoration clears, error stays visible and retry succeeds.
    await openSignIn(page);
    await fillSignIn(page);
    await submit(page, "Sign in").click();
    await expect(account(page).getByRole("button", { name: "Sign out" })).toBeVisible();
    await queue(page, "signOut", { outcome: "service-error" });
    await account(page).getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByTestId("account-signout-error")).toBeVisible();
    const retry = account(page).getByRole("button", { name: "Sign out" });
    const failed = await describeSignOut(retry);
    expect(failed.ariaDisabled).toBe("false");
    expect(failed.spinning).toBe(false);
    expect(failed.iconClass).toBe(idle.iconClass);
    await retry.click();
    await expectGuest(page);
    expect((await callCounts(page)).signOut).toBe(3);
  });

  test("expanded rail pending sign-out shows a non-pointer cursor and keeps guarded behavior", async ({ page }) => {
    await mockApp(page);
    await page.goto("/");
    await openSignIn(page);
    await fillSignIn(page);
    await submit(page, "Sign in").click();
    await expectAuthenticated(page);
    await queue(page, "signOut", { hold: true });
    await account(page).getByRole("button", { name: "Sign out" }).click();
    const pending = account(page).getByRole("button", { name: "Signing out…" });
    await expect(pending).toBeVisible();
    await expect(pending).toHaveAttribute("aria-disabled", "true");
    expect(await cursorOf(pending), "expanded pending sign-out cursor").toBe("not-allowed");
    expect(
      await pending.locator("svg").evaluate((el) => getComputedStyle(el).cursor),
      "expanded pending sign-out icon cursor",
    ).toBe("not-allowed");
    await pending.click({ force: true });
    await page.waitForTimeout(100);
    expect((await callCounts(page)).signOut).toBe(1);
    await release(page, "signOut");
    await expectGuest(page);
  });

  test("tablet and mobile layouts keep the sidebar within the viewport without overflow", async ({ page }) => {
    await mockApp(page);
    for (const [w, h] of [
      [820, 1180],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      for (const path of ["/", "/analytics"]) {
        await page.goto(path);
        await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Overview" })).toBeVisible();
        await expect(page.getByRole("link", { name: /Historical Analytics/ })).toBeVisible();
        await expect(page.getByTestId("account-area")).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        const navBox = (await page.getByRole("navigation", { name: "Primary" }).boundingBox())!;
        expect(navBox.x).toBeGreaterThanOrEqual(0);
        expect(navBox.x + navBox.width).toBeLessThanOrEqual(w);
      }
    }
  });
});

test.describe("visual captures (AF-FE-AC-020 evidence)", () => {
  test.skip(!CAPTURE_DIR, "E2E_CAPTURE_DIR not set");
  test("capture desktop, tablet and mobile states", async ({ page }) => {
    mkdirSync(CAPTURE_DIR!, { recursive: true });
    const shot = (name: string) => page.screenshot({ path: `${CAPTURE_DIR}/${name}.png` });
    await mockApp(page);
    await page.goto("/");
    await expectGuest(page);
    await shot("desktop-1440x1000-shell-guest-expanded");
    await openSignIn(page);
    await shot("desktop-1440x1000-sign-in");
    await dialog(page).getByLabel("Email").fill("not-an-email");
    await dialog(page).locator('input[name="password"]').fill("x");
    await submit(page, "Sign in").click();
    await shot("desktop-1440x1000-sign-in-invalid-email");
    await dialog(page).getByLabel("Email").fill("local@example.com");
    await queue(page, "signIn", { outcome: "invalid-credentials" });
    await submit(page, "Sign in").click();
    await expect(dialog(page).getByRole("alert")).toBeVisible();
    await shot("desktop-1440x1000-sign-in-error");
    await dialog(page).getByRole("button", { name: "Sign up" }).click();
    await shot("desktop-1440x1000-sign-up");
    await dialog(page).getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await shot("desktop-1440x1000-shell-guest-collapsed");
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await openSignIn(page);
    await dialog(page).getByLabel("Email").fill("local@example.com");
    await dialog(page).locator('input[name="password"]').fill("password1");
    await submit(page, "Sign in").click();
    await expectAuthenticated(page);
    await shot("desktop-1440x1000-shell-authenticated");
    for (const [w, h] of [
      [820, 1100],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await shot(`${w}x${h}-shell-authenticated`);
      await page.getByRole("button", { name: "Sign out" }).click();
      await expectGuest(page);
      await openSignUp(page);
      await shot(`${w}x${h}-sign-up`);
      await dialog(page).getByRole("button", { name: "Close" }).click();
      await openSignIn(page);
      await shot(`${w}x${h}-sign-in`);
      await dialog(page).getByLabel("Email").fill("local@example.com");
      await dialog(page).locator('input[name="password"]').fill("password1");
      await submit(page, "Sign in").click();
      await expectAuthenticated(page);
    }
  });
});
