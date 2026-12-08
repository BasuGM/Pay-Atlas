import { expect, test } from "@playwright/test";
import { configurationUrl, defaultCompare, defaultExplorer } from "../../lib/configuration";
import { sitePath } from "../../lib/site-path";

const routes = [
  { url: "/", heading: "What do jobs in India pay?", readyText: "12,958" },
  { url: configurationUrl("/explore", { ...defaultExplorer, dimension: "city", view: "table" as const }),
    heading: "Salary and employment explorer", readyText: "Median advertised salary by city" },
  { url: configurationUrl("/compare", defaultCompare), heading: "Comparison studio", readyText: "Advertised salary distributions" },
  { url: "/data", heading: "Data and methodology", readyText: "Data quality" },
];

test("opens and refreshes every exported route, including query state and directory redirects", async ({ page }) => {
  for (const route of routes) {
    const opened = await page.goto(sitePath(route.url));
    expect(opened?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: route.heading, exact: true })).toBeVisible();
    await expect(page.getByText(route.readyText, { exact: true }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const url = page.url();
    const pathname = route.url.split("?")[0].replace(/\/?$/, "/");
    expect(new URL(url).pathname).toBe(sitePath(pathname));
    const refreshed = await page.reload();
    expect(refreshed?.status()).toBe(200);
    expect(page.url()).toBe(url);
    await expect(page.getByText(route.readyText, { exact: true }).first()).toBeVisible();
    if (route.url.includes("state=")) expect(new URL(url).searchParams.get("state")).toBeTruthy();
  }

  const icon = await page.locator('link[rel="icon"]').getAttribute("href");
  expect(icon).toBeTruthy();
  const iconUrl = new URL(icon!, page.url());
  expect(iconUrl.pathname).toBe(sitePath("/favicon.ico"));
  const asset = await page.request.get(iconUrl.href);
  await expect(asset).toBeOK();
  expect(asset.headers()["content-type"]).toContain("icon");
});
