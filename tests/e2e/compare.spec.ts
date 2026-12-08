import { expect, test } from "@playwright/test";
import { sitePath } from "../../lib/site-path";

test("changes one segment independently, uses shared histogram bins, and restores its URL", async ({ page }) => {
  await page.goto(sitePath("/compare/"));
  const a = page.getByRole("region", { name: "Segment A settings" });
  const b = page.getByRole("region", { name: "Segment B settings" });
  await expect(a.getByRole("heading")).toHaveText("Bengaluru");
  await expect(b.getByRole("heading")).toHaveText("Hyderabad");
  const initialB = (await b.getByText(/matching postings/).textContent())!.trim();
  await a.getByRole("button", { name: "Edit segment A filters" }).click();
  const filters = page.getByRole("dialog", { name: "Segment A filters" });
  await filters.getByRole("button", { name: "Clear segment filters" }).click();
  await filters.getByRole("button", { name: "Close" }).click();
  await expect(a.getByRole("heading")).toHaveText("All postings");
  await expect(b.getByText(/matching postings/)).toHaveText(initialB);
  await expect(page).toHaveURL((url) => url.pathname === sitePath("/compare/") && url.searchParams.has("state"));
  await page.reload();
  await expect(a.getByRole("heading")).toHaveText("All postings");
  await expect(b.getByRole("heading")).toHaveText("Hyderabad");

  const plot = page.locator("figure.grapher");
  await expect(plot.getByTestId("plot").locator("svg").first()).toBeVisible();
  await plot.getByRole("button", { name: "Table", exact: true }).click();
  const table = plot.getByRole("table");
  await expect(table.getByRole("row")).toHaveCount(25);
  await expect(table.getByRole("columnheader", { name: "Lower bound (INR)" })).toHaveCount(1);
  await expect(table.getByRole("columnheader", { name: "B · Hyderabad · share (%)" })).toBeVisible();
  await plot.getByRole("button", { name: "B · Hyderabad" }).click();
  await expect(table.getByRole("columnheader", { name: /B · Hyderabad/ })).toHaveCount(0);
  await expect(table.getByRole("columnheader", { name: "A · All postings · share (%)" })).toBeVisible();
});
