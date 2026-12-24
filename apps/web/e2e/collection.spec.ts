import { type Page, expect, test } from "@playwright/test";
import { signUp } from "./collector";

const heading = (page: Page) => page.locator("#cards");
const tiles = (page: Page) => page.locator(".card-grid > li");
const names = (page: Page) => tiles(page).getByRole("heading");
const sortBy = (page: Page, name: RegExp) =>
  page.getByRole("group", { name: "Sort by" }).getByRole("link", { name });

const total = (page: Page, name: string) =>
  page
    .locator("dl > div")
    .filter({ has: page.getByText(name, { exact: true }) })
    .getByRole("definition");

/** From the first added to the last. */
const PURCHASES = [
  ["tobin-regular", 2, 800],
  ["tobin-parallel", 1, 9500],
  ["mira-parallel", 1, 9500],
  ["barnaby-regular", 4, null],
] as const;

const addPurchases = async (page: Page) => {
  for (const [printingId, quantity, costCents] of PURCHASES) {
    const added = await page.request.post("/api/v1/purchases", {
      data: { printingId, quantity, costCents, purchasedOn: "2026-03-14" },
    });
    expect(added.status()).toBe(201);
  }
};

test("an empty collection says how to start", async ({ page }) => {
  await signUp(page);

  await expect(
    page.getByRole("heading", { name: "Your first pull goes here" }),
  ).toBeVisible();
  const start = page.getByRole("main").getByRole("link");
  await expect(start).toHaveText(["Add a card", "Import a CSV"]);
  await start.first().click();
  await expect(page).toHaveURL(/\/search$/);

  await page.goBack();
  await start.last().click();
  await expect(
    page.getByRole("heading", { name: "Import a CSV", level: 1 }),
  ).toBeVisible();
});

test("a collector sees every card, sorts them and comes back from one", async ({
  page,
}) => {
  await signUp(page);
  await addPurchases(page);
  await page.goto("/collection");

  await expect(heading(page)).toHaveText("4 cards, 8 copies");
  // 2 at $12.00, 1 at $87.00 and 4 at $0.25. One has no price.
  await expect(page.getByRole("main")).toContainText("$112.00");
  // 2 copies gain $4.00 each, and 1 loses $8.00. Nothing is sold yet.
  await expect(total(page, "Unrealized profit")).toHaveText("$0.00");
  await expect(total(page, "Realized profit")).toHaveText("$0.00");
  await expect(
    page.getByText(
      "5 copies are left out of unrealized profit: 4 with no Cost and 1 with no price.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("main").getByRole("status")).toHaveText(
    "4 cards, 8 copies. Sorted by: Most valuable",
  );
  const tobin = tiles(page).nth(1);
  for (const text of [
    "2 copies",
    "$24.00",
    "$12.00 each",
    "Cost $16.00",
    "+$8.00",
    "Regular",
  ]) {
    await expect(tobin).toContainText(text);
  }
  await expect(tiles(page).nth(2)).toContainText("Cost unknown");
  await expect(tiles(page).nth(3)).toContainText("No price now");

  for (const [name, address, order] of [
    [/^(Biggest gain|Gain)$/, "gain", ["Tobin", "Tobin", "Mira", "Old"]],
    [/^Newest$/, "newest", ["Old", "Mira", "Tobin", "Tobin"]],
    [/^Name$/, "name", ["Mira", "Old", "Tobin", "Tobin"]],
  ] as const) {
    // With the keyboard, which must not lose its place.
    await sortBy(page, name).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`\\?sort=${address}$`));
    await expect(names(page)).toHaveText(
      order.map((word) => new RegExp(`^${word}`)),
    );
    await expect(sortBy(page, name)).toBeFocused();
    await expect(sortBy(page, name)).toHaveAttribute("aria-current", "true");
  }

  await tiles(page).first().getByRole("link").click();
  await expect(
    page.getByRole("heading", { name: "Mira Saltwind", level: 1 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to My collection" }).click();
  await expect(page).toHaveURL(/\/collection\?sort=name$/);
  await expect(tiles(page)).toHaveCount(4);
  await expect(page.getByRole("main")).toContainText("$112.00");
});

test("the totals follow what a collector sells", async ({ page }) => {
  await signUp(page);
  const buy = (printingId: string, costCents: number | null) =>
    page.request.post("/api/v1/purchases", {
      data: { printingId, quantity: 1, costCents, purchasedOn: "2026-03-14" },
    });
  const sell = (printingId: string) =>
    page.request.post("/api/v1/disposals", {
      data: {
        printingId,
        quantity: 1,
        priceCents: 1000,
        feeCents: 125,
        soldOn: "2026-08-22",
      },
    });
  await buy("tobin-regular", 1500);
  await buy("tobin-parallel", 500);
  await buy("barnaby-regular", null);
  await sell("tobin-parallel");
  await sell("barnaby-regular");

  await page.goto("/collection");
  await expect(total(page, "Unrealized profit")).toHaveText("−$3.00");
  await expect(total(page, "Realized profit")).toHaveText("+$3.75");
  await expect(
    page.getByText(
      "1 copy you sold with no Cost is left out of realized profit.",
    ),
  ).toBeVisible();

  await sell("tobin-regular");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "You sold every card" }),
  ).toBeVisible();
  // $3.75, less the $6.25 lost on the last one.
  await expect(page.getByRole("main")).toContainText(
    "Your realized profit is −$2.50. 1 copy you sold with no Cost is left out",
  );
});

test("an address with a page that doesn't exist says so", async ({ page }) => {
  await signUp(page);
  await addPurchases(page);

  for (const address of ["/collection?page=2", "/collection?page=abc"]) {
    await page.goto(address);
    await expect(
      page.getByRole("heading", { name: "This page isn’t in the deck" }),
    ).toBeVisible();
  }
});

test("the collection fits every width and breaks no rule", async ({ page }, {
  project,
}) => {
  const problems: string[] = [];
  page.on("pageerror", ({ message }) => problems.push(message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  await signUp(page);
  await addPurchases(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/collection");
  await expect(tiles(page)).toHaveCount(4);

  for (const width of [320, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const [add, bringIn] = await Promise.all(
      ["Add a card", "Import a CSV"].map((name) =>
        page.getByRole("link", { name }).boundingBox(),
      ),
    );
    expect(bringIn!.y, `the buttons are side by side at ${width}px`).toBe(
      add!.y,
    );
    expect(bringIn!.height, `on one line at ${width}px`).toBe(add!.height);
    const { fits, rows, covered } = await page.evaluate(() => ({
      covered: [
        ...document.querySelectorAll(
          "header h1, header h1 + div p, header dl > div",
        ),
      ]
        .map((words) => {
          const range = document.createRange();
          range.selectNodeContents(words.firstElementChild ?? words);
          return range.getBoundingClientRect();
        })
        .some((words) =>
          [
            ...document.querySelectorAll("[aria-label='Your best cards'] li"),
          ].some((item) => {
            const card = item.getBoundingClientRect();
            return (
              card.left < words.right &&
              card.right > words.left &&
              card.top < words.bottom &&
              card.bottom > words.top
            );
          }),
        ),
      fits: document.documentElement.scrollWidth <= window.innerWidth,
      rows: new Set(
        [...document.querySelectorAll("[aria-label='Sort by'] a")].map(
          (link) => link.getBoundingClientRect().top,
        ),
      ).size,
    }));
    if (process.env.SHOTS) {
      await page.screenshot({
        path: `${process.env.SHOTS}/${project.name}-collection-${width}.png`,
      });
    }
    expect(covered, `the cards cover no words at ${width}px`).toBe(false);
    expect(fits, `at ${width}px`).toBe(true);
    expect(rows, `the orders are side by side at ${width}px`).toBe(1);
  }
  expect(problems).toEqual([]);
});
