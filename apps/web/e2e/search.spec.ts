import { expect, test, type Page } from "@playwright/test";

const searchBox = (page: Page) => page.getByLabel("Card name or number");
const cards = (page: Page) => page.getByRole("main").getByRole("listitem");
const found = (page: Page) =>
  page.getByRole("main").getByRole("heading", { level: 2 });

test("typing a name lists every printing, and the address keeps the search", async ({
  page,
}) => {
  await page.goto("/search");
  await expect(found(page)).toHaveText("10 cards");

  await searchBox(page).pressSequentially("TOBIN");

  await expect(found(page)).toHaveText("4 cards");
  await expect(cards(page)).toHaveCount(4);
  for (const [index, variant] of [
    "Regular",
    "Alternate Art",
    "Parallel",
    "Reprint",
  ].entries()) {
    await expect(cards(page).nth(index)).toContainText("Tobin Reed");
    await expect(cards(page).nth(index)).toContainText("TS01-002");
    await expect(cards(page).nth(index)).toContainText(variant);
  }
  await expect(page).toHaveURL(/\/search\?q=TOBIN$/);
  await expect(searchBox(page)).toBeFocused();
  await expect(page.getByRole("status")).toHaveText("4 cards for TOBIN");

  await page.reload();
  await expect(searchBox(page)).toHaveValue("TOBIN");
  await expect(cards(page)).toHaveCount(4);
});

test("a search with no matches says so, and can be corrected", async ({
  page,
}) => {
  await page.goto("/search?q=tobinn");

  await expect(found(page)).toHaveText("No cards found");
  await expect(page.getByRole("main")).toContainText("Check the spelling");
  await expect(cards(page)).toHaveCount(0);

  await searchBox(page).press("End");
  await searchBox(page).press("Backspace");
  await expect(cards(page)).toHaveCount(4);
});

test("the menu goes back to the whole catalog", async ({ page }) => {
  await page.goto("/search?q=tobin");

  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Search" })
    .click();

  await expect(found(page)).toHaveText("10 cards");
  await expect(searchBox(page)).toHaveValue("");
});

test("search works without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
  });
  const page = await context.newPage();
  await page.goto("/search");

  await searchBox(page).fill("ts02-001");
  await searchBox(page).press("Enter");

  await expect(page).toHaveURL(/\/search\?q=ts02-001$/);
  await expect(cards(page)).toHaveCount(1);
  await context.close();
});

test("cards without a picture show the card number", async ({ page }) => {
  await page.route("**/sample-cards/tobin-parallel.svg", (route) =>
    route.abort(),
  );
  await page.goto("/search?q=ts01-002");

  await expect(
    page.getByRole("img", {
      name: "Tobin Reed, TS01-002, Regular",
      exact: true,
    }),
  ).toHaveJSProperty("naturalWidth", 575);
  // The first has no picture, and the second has one that fails to load.
  for (const variant of ["Reprint", "Parallel"]) {
    await expect(
      page.getByRole("img", {
        name: `No picture yet for Tobin Reed, TS01-002, ${variant}`,
      }),
    ).toContainText("TS01-002");
  }
});

test("cards line up and keep their words inside at every width", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/search");

  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const { columns, isTidy } = await page.evaluate(() => {
      const items = [...document.querySelectorAll("main li")];
      const boxes = items.map((item) => item.getBoundingClientRect());
      return {
        columns: boxes.filter(({ top }) => top === boxes[0]?.top).length,
        isTidy: items.every((item) => {
          const card = item.querySelector(".card-art")!.getBoundingClientRect();
          const words = item.querySelector("h3")!.getBoundingClientRect();
          const picture = item.querySelector(".card-no-picture > .display");
          return (
            item.scrollWidth <= item.clientWidth &&
            words.top > card.top + card.height / 2 &&
            words.right <= card.right &&
            (!picture || picture.getBoundingClientRect().bottom < words.top)
          );
        }),
      };
    });
    expect(columns, `at ${width}px`).toBeGreaterThanOrEqual(2);
    expect(isTidy, `at ${width}px`).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
});

test("an address with a page that doesn't exist says so", async ({ page }) => {
  for (const address of ["/search?page=2", "/search?page=abc"]) {
    await page.goto(address);
    await expect(
      page.getByRole("heading", { name: "This page isn’t in the deck" }),
    ).toBeVisible();
  }
});
