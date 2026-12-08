import { expect, test } from "@playwright/test";
import { sitePath } from "../../lib/site-path";

test("shows sample-derived findings and all seven research questions with working configurations", async ({ page }) => {
  await page.goto(sitePath("/"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do jobs in India pay?");
  await expect(page.getByText("12,958", { exact: true })).toBeVisible();
  await expect(page.getByText("Jan 2024 – Jun 2026", { exact: true })).toBeVisible();
  const questions = page.getByRole("region", { name: "Explore the data" });
  await expect(questions.getByRole("link")).toHaveCount(7);
  const figures = page.locator("figure.grapher");
  await expect(figures).toHaveCount(3);
  await expect(figures.first().getByTestId("plot").locator("svg").first()).toBeVisible();
  await figures.first().getByRole("link", { name: "Explore this chart" }).click();
  await expect(page).toHaveURL((url) => url.pathname === sitePath("/explore/") && url.searchParams.has("state"));
  await expect(page.getByLabel("Group by")).toHaveValue("experience_band");
  await expect(page.getByLabel("Chart type")).toHaveValue("line");
});
