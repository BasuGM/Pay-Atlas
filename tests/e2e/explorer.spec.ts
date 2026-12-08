import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { configurationUrl, defaultExplorer } from "../../lib/configuration";
import { sitePath } from "../../lib/site-path";

test("renders real data, filters by category, and matches the table with its CSV", async ({ page }) => {
  await page.goto(sitePath("/explore/"));
  await expect(page.getByText("12,958 of 12,958 postings")).toBeVisible();
  const figure = page.locator("figure.grapher");
  await expect(figure.getByRole("heading", { name: "Median advertised salary by role family" })).toBeVisible();
  const bar = figure.locator('[data-testid="plot"] svg path[fill="#286bbb"]').first();
  await expect(bar).toBeVisible();
  await bar.click();
  const chip = page.getByRole("button", { name: /Remove Role family:/ });
  await expect(chip).toBeVisible();
  await chip.click();
  await expect(page.getByText("12,958 of 12,958 postings")).toBeVisible();

  await figure.getByRole("button", { name: "Table", exact: true }).click();
  const table = figure.getByRole("table");
  await expect(table.getByRole("row")).toHaveCount(11);
  const firstFilter = table.getByRole("button", { name: /Filter by/ }).first();
  const category = (await firstFilter.textContent())!.trim();
  await firstFilter.focus();
  await page.keyboard.press("Enter");
  await expect(chip).toContainText(category);
  await expect(table.getByRole("row")).toHaveCount(2);
  const downloadEvent = page.waitForEvent("download");
  await figure.getByRole("button", { name: "Download CSV" }).click();
  const download = await downloadEvent;
  const csv = await readFile((await download.path())!, "utf8");
  const [header, first, ...rest] = csv.trim().split(/\r?\n/);
  expect(header).toContain("Median advertised salary (INR/year)");
  expect(first).toContain(category);
  expect(rest).toHaveLength(0);
});

test("supports a searchable multiselect and reset on desktop and mobile", async ({ page, isMobile }) => {
  await page.goto(sitePath("/explore/"));
  const filterScope = isMobile ? page.getByRole("dialog", { name: "Explorer filters" }) : page.getByRole("complementary", { name: "Explorer filters" });
  if (isMobile) await page.getByRole("button", { name: "Filters", exact: true }).click();
  await filterScope.getByText("City", { exact: true }).click();
  const options = filterScope.getByRole("textbox", { name: "Search city options" });
  await options.fill("Bengaluru");
  await filterScope.getByRole("checkbox", { name: "Bengaluru", exact: true }).check();
  await options.fill("Hyderabad");
  await filterScope.getByRole("checkbox", { name: "Hyderabad", exact: true }).check();
  if (isMobile) await filterScope.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "Remove City: Bengaluru" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove City: Hyderabad" })).toBeVisible();
  await expect(page.getByText("12,958 of 12,958 postings")).toHaveCount(0);
  if (isMobile) await page.getByRole("button", { name: "Filters (2)", exact: true }).click();
  await filterScope.getByRole("button", { name: /^Reset/ }).click();
  if (isMobile) await filterScope.getByRole("button", { name: "Close" }).click();
  await expect(page.getByText("12,958 of 12,958 postings")).toBeVisible();
});

test("loads shared state before preferences, restores local state and handles malformed links", async ({ page }) => {
  await page.goto(sitePath("/explore/"));
  await page.getByLabel("Group by").selectOption("city");
  await page.goto(sitePath("/explore/"));
  await expect(page.getByLabel("Group by")).toHaveValue("city");
  const shared = configurationUrl("/explore/", { ...defaultExplorer, dimension: "posted_month", chart: "line" });
  await page.goto(sitePath(shared));
  await expect(page.getByLabel("Chart type")).toHaveValue("line");
  await page.reload();
  await expect(page.getByLabel("Group by")).toHaveValue("posted_month");
  await page.goto(sitePath("/explore/?v=1&state=broken"));
  await expect(page.getByText(/shared configuration could not be opened/i)).toBeVisible();
  await expect(page.getByLabel("Group by")).toHaveValue("role_family");
  await page.getByLabel("Metric").selectOption("postings");
  await expect(page.getByLabel("Chart type").getByRole("option", { name: "Box plot" })).toHaveCount(0);
});

test("downloads the chart image and opens it in a fullscreen dialog", async ({ page }) => {
  await page.goto(sitePath("/explore/"));
  const figure = page.locator("figure.grapher");
  const image = figure.getByRole("button", { name: "Download chart image" });
  await expect(image).toBeEnabled();
  const [download] = await Promise.all([page.waitForEvent("download"), image.click()]);
  const svg = await readFile((await download.path())!, "utf8");
  expect(svg).toContain("<svg");
  expect(svg).toContain("Source: Fliar BI");
  await figure.getByRole("button", { name: "Fullscreen" }).click();
  const dialog = page.getByRole("dialog", { name: /Median advertised/ });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Table", exact: true }).click();
  await expect(dialog.getByRole("table")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(figure.getByRole("table")).toBeVisible();
});

test("renders compatible columns, scatter, continuous salary bands and box plots", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto(sitePath("/explore/"));
  const figure = page.locator("figure.grapher");
  const chartType = page.getByLabel("Chart type");
  for (const [kind, heading] of [
    ["column", "Median advertised salary by role family"],
    ["scatter", "Median advertised salary by role family"],
    ["histogram", "Distribution of advertised salaries"],
    ["box", "Advertised salary distribution by role family"],
  ] as const) {
    await chartType.selectOption(kind);
    await expect(figure.getByRole("heading", { name: heading })).toBeVisible();
    await expect(figure.getByTestId("plot").locator("svg").first()).toBeVisible();
  }
  await figure.getByRole("button", { name: "Table", exact: true }).click();
  await expect(figure.getByRole("columnheader", { name: "Lower whisker (INR)" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("copies the current shared configuration", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
  await page.goto(sitePath("/explore/"));
  await page.getByLabel("Group by").selectOption("industry_category");
  await page.locator("figure.grapher").getByRole("button", { name: "Copy share link" }).click();
  await expect(page.getByText("Link copied", { exact: true })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(page.url());
  await page.goto(copied);
  await expect(page.getByLabel("Group by")).toHaveValue("industry_category");
});
