import { expect, test } from "@playwright/test";

test("the API reports that the app is up", async ({ request }) => {
  const response = await request.get("/api/v1/health");

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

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
