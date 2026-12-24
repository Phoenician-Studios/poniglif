import { expect, test } from "@playwright/test";

test("the home page loads and fits the screen", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "Poniglif" }),
  ).toBeVisible();

  const overflowsSideways = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflowsSideways).toBe(false);
});
