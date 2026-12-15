import { expect, test } from "@playwright/test";
import { locationSearchResponseSchema, weatherResponseSchema } from "@atmos/contracts";

// Live mode (WOV-REQ-002): no interception. Requires a running NestJS Backend reachable at /api
// from E2E_BASE_URL and a configured public Mapbox token in the build.
test("complete journey through the real Backend", async ({ page }) => {
  const api: { url: string; status: number; body: unknown }[] = [];
  const external: string[] = [];
  page.on("request", (r) => {
    if (/open-meteo\.com/.test(r.url())) external.push(r.url());
  });
  page.on("response", async (r) => {
    if (/\/api\/weather\/(cities|weather|city)/.test(r.url()))
      api.push({ url: r.url(), status: r.status(), body: await r.json().catch(() => undefined) });
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await expect(page.getByRole("group", { name: /Current weather in Kyiv/ })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("combobox", { name: "Search city" }).fill("London");
  await page
    .getByRole("option", { name: /London/ })
    .first()
    .click({ timeout: 20_000 });
  await expect(page.getByRole("group", { name: /Current weather in London/ })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("group", { name: /Wind and air in London/ })).toBeVisible();
  await expect(page.locator('button[aria-label^="London marker"]')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole("group", { name: /Current weather in London/ })).toBeVisible({ timeout: 20_000 });

  const search = api.find((c) => c.url.includes("/cities"));
  const weather = api.filter((c) => c.url.includes("/weather/weather"));
  expect(search && locationSearchResponseSchema.safeParse(search.body).success).toBe(true);
  expect(weather.length).toBeGreaterThanOrEqual(2);
  for (const w of weather) {
    expect(w.status).toBe(200);
    expect(weatherResponseSchema.safeParse(w.body).success).toBe(true);
  }
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});
