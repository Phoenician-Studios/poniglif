import { expect, test, type Page } from "@playwright/test";

const main = (page: Page) => page.getByRole("main");

test("a search result opens the card's page, and back returns to the search", async ({
  page,
}) => {
  await page.goto("/search?q=tobin");
  const card = page.getByRole("link", {
    name: "Tobin Reed, TS01-002, Regular",
  });
  await card.focus();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/cards\/tobin-regular\?q=tobin$/);
  await expect(page).toHaveTitle(/Tobin Reed, TS01-002, Regular/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Tobin Reed" }),
  ).toBeVisible();
  await expect(main(page)).toContainText(
    /Current Price\s*\$12\.00\s*Average of 3 sales, last 30 days\. Updated/,
  );

  await page.getByRole("link", { name: "Back to search" }).click();
  await expect(page).toHaveURL(/\/search\?q=tobin$/);
});

test("the sales are listed, with the unusual one marked", async ({ page }) => {
  await page.goto("/cards/tobin-regular");
  const sales = main(page).getByRole("listitem");

  await expect(sales).toHaveText([/Left out\$40\.00/, /\$14/, /\$12/, /\$10/]);
  const older = page.getByText(/^Older sales, back to/);
  await older.focus();
  await page.keyboard.press("Enter");
  await expect(sales).toHaveCount(5);
  await expect(sales.last()).toContainText("$7.00");
  await expect(
    page.getByRole("img", { name: /^Current Price over/ }),
  ).toHaveCount(1);
});

test("each kind of price says where it comes from", async ({ page }) => {
  await page.goto("/cards/mira-regular");
  await expect(main(page)).toContainText("Low data: few sales");

  await page.goto("/cards/philippa-regular");
  await expect(main(page)).toContainText("$3.50");
  await expect(main(page)).toContainText("Last known price, from");

  await page.goto("/cards/mira-parallel");
  await expect(main(page)).toContainText("No price yet");
  await expect(main(page)).toContainText("We haven’t seen a sale");
  await page.getByRole("link", { name: /^Regular/ }).click();
  await expect(page).toHaveURL(/\/cards\/mira-regular$/);
});

test("a card that doesn't exist says so", async ({ page }) => {
  await page.goto("/cards/nothing");
  await expect(
    page.getByRole("heading", { name: "This page isn’t in the deck" }),
  ).toBeVisible();
});

test("each sale stays on one line at every width", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/cards/tobin-regular");
  for (const width of [320, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const heights = await main(page)
      .getByRole("listitem")
      .evaluateAll((rows) => rows.map((row) => row.clientHeight));
    expect(Math.max(...heights), `at ${width}px`).toBeLessThan(56);
  }
});

test("nothing runs off the page at any width", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const id of ["philippa-regular", "tobin-alternate", "mira-parallel"]) {
    await page.goto(`/cards/${id}`);
    for (const width of [320, 390, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const overflowing = await page.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll("main section, main h1"),
        ]
          .filter((element) => element.scrollWidth > element.clientWidth)
          .map((element) => element.textContent?.slice(0, 40)),
      );
      expect(overflowing, `${id} at ${width}px`).toEqual([]);
    }
  }
});
