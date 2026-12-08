import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import Papa from "papaparse";
import { expect, test } from "@playwright/test";
import { CSV_SHA256 } from "../../lib/source";
import { sitePath } from "../../lib/site-path";

test("searches, sorts, paginates and exports the raw postings", async ({ page }) => {
  await page.goto(sitePath("/data/"));
  await expect(page.getByText(/12,958 of 12,958 postings/)).toBeVisible();
  const table = page.getByRole("table", { name: "Fliar BI job postings" });
  await expect(table.getByRole("row")).toHaveCount(26);
  const first = await table.getByRole("row").nth(1).textContent();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(table.getByRole("row").nth(1)).not.toHaveText(first!);
  await page.getByRole("textbox", { name: "Search postings" }).fill("data engineer");
  await table.getByRole("button", { name: "Salary midpoint" }).click();
  const sort = table.getByRole("columnheader", { name: "Salary midpoint" });
  await expect(sort).toHaveAttribute("aria-sort", /ascending|descending/);

  await page.getByRole("button", { name: "Columns", exact: true }).click();
  const columns = page.getByRole("dialog", { name: "Visible columns" });
  await columns.getByRole("checkbox", { name: "Company", exact: true }).uncheck();
  await columns.getByRole("button", { name: "Close" }).click();
  await expect(table.getByRole("columnheader", { name: "Company", exact: true })).toHaveCount(0);
  const shownCount = Number((await page.locator(".raw-results strong").textContent())!.replaceAll(",", ""));

  const [download] = await Promise.all([
    page.waitForEvent("download"), page.getByRole("button", { name: "Download filtered CSV" }).click(),
  ]);
  const content = await readFile((await download.path())!, "utf8");
  const exported = Papa.parse<Record<string, string>>(content, { header: true, skipEmptyLines: true });
  expect(exported.errors).toHaveLength(0);
  expect(exported.data).toHaveLength(shownCount);
  expect(exported.meta.fields).toContain("company");
  expect(exported.data.every((row) => Object.values(row).some((value) => value.toLowerCase().includes("data engineer")))).toBe(true);
  const amounts = exported.data.map((row) => Number(row.salary_mid_inr));
  const expected = [...amounts].sort((a, b) => a - b);
  if ((await sort.getAttribute("aria-sort")) === "descending") expected.reverse();
  expect(amounts).toEqual(expected);
});

test("downloads an unchanged original CSV and reports data quality", async ({ page }) => {
  await page.goto(sitePath("/data/"));
  const [download] = await Promise.all([
    page.waitForEvent("download"), page.getByRole("link", { name: "Download original CSV" }).click(),
  ]);
  expect(createHash("sha256").update(await readFile((await download.path())!)).digest("hex")).toBe(CSV_SHA256);
  await expect(page.getByRole("heading", { name: "Data quality", exact: true })).toBeVisible();
  await expect(page.getByText(/496 postings with masked employer names/)).toBeVisible();
});
