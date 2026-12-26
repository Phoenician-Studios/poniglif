import { type Page, expect, test } from "@playwright/test";
import { signUp } from "./collector";

const result = (page: Page) =>
  page.getByRole("region", { name: "Your generated deck" });
const generate = (page: Page) =>
  page.getByRole("button", { name: "Generate deck" }).click();

const buy = async (page: Page, printingId: string, quantity = 4) => {
  const response = await page.request.post("/api/v1/purchases", {
    data: {
      printingId,
      quantity,
      costCents: 100,
      purchasedOn: "2026-10-01",
      condition: "near_mint",
    },
  });
  expect(response.status()).toBe(201);
};

/** Of red cards that can all be in one deck: 45 copies. */
const buyMostOfADeck = async (page: Page) => {
  for (const id of [
    "pip",
    "cook",
    "twins",
    "wren",
    "keeper",
    "fern",
    "moon",
    "gale",
    "spark",
    "harbor",
    "philippa",
  ]) {
    await buy(page, `${id}-regular`);
  }
  await buy(page, "ember-regular", 1);
};

test("a collector generates a deck, saves it and can edit it", async ({
  page,
}) => {
  await signUp(page);
  await buy(page, "wren-regular");
  await page.goto("/decks");
  await page.getByRole("link", { name: "Generate a deck" }).click();
  await expect(
    page.getByRole("heading", { name: "Generate a deck" }),
  ).toBeVisible();
  await expect(result(page)).toContainText("Your deck shows up here");

  await page.getByRole("radio", { name: /Mira Saltwind/ }).check();
  await page.getByRole("radio", { name: /^Fast/ }).check();
  await generate(page);
  await expect(
    result(page).getByRole("heading", { name: "Fast Mira Saltwind" }),
  ).toBeVisible();
  await expect(result(page)).toBeFocused();
  await expect(result(page)).toBeInViewport();
  await expect(result(page)).toContainText("ready to play in Standard");
  await expect(result(page)).toContainText("4 of 51");
  await expect(
    result(page).getByRole("listitem").filter({ hasText: "Wren" }),
  ).toContainText("You own them already");
  await expect(
    result(page).getByRole("listitem").filter({ hasText: "Pip" }),
  ).toContainText("Lantern Crew, like your Leader");

  // The same address gives the same deck.
  const text = await result(page).innerText();
  await page.reload();
  expect(await result(page).innerText()).toBe(text);

  const { decks } = await (await page.request.get("/api/v1/decks")).json();
  expect(decks).toEqual([]);
  await result(page).getByRole("button", { name: "Save and edit" }).click();
  await expect(page).toHaveURL(/\/decks\/[\da-f-]{36}$/);
  const status = page.getByRole("region", { name: "Deck status" });
  await expect(status).toContainText("50 of 50");
  await expect(status).toContainText("Ready to play");
  await page
    .getByRole("button", { name: /^Take out one Wren/ })
    .first()
    .click();
  await expect(status).toContainText("49 of 50");
});

test("another deck, and options that changed", async ({ page }) => {
  await signUp(page);
  await page.goto("/decks/generate?leader=TS03-001&style=balanced");
  await expect(result(page)).toContainText("Balanced Juniper Vale");
  await result(page).getByRole("button", { name: "Try another" }).click();
  await expect(page).toHaveURL(/try=1$/);
  await expect(result(page)).toBeFocused();

  await page.getByRole("radio", { name: /^Late game/ }).check();
  await expect(result(page)).toContainText("You changed the options.");
  await expect(result(page)).toContainText("Balanced Juniper Vale");
  await generate(page);
  await expect(result(page)).toContainText("Late game Juniper Vale");
  await expect(result(page)).not.toContainText("You changed the options.");

  // The form goes back with the deck.
  await page.goBack();
  await expect(result(page)).toContainText("Balanced Juniper Vale");
  await expect(page.getByRole("radio", { name: /^Balanced/ })).toBeChecked();
});

test("a Leader from the full list", async ({ page }) => {
  await signUp(page);
  await page.goto("/decks/generate");
  await page.getByRole("button", { name: "See all Leaders" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Oona/ }).click();
  await expect(
    page.getByRole("radio", { name: /Captain Oona Brightwater/ }),
  ).toBeChecked();
  await generate(page);
  await expect(result(page)).toContainText("No legal deck this time");
  await expect(result(page)).toContainText("more blue cards");
});

test("no deck from only a few owned cards, and a way out", async ({ page }) => {
  await signUp(page);
  await buy(page, "wren-regular");
  await buy(page, "ember-regular", 3);
  await page.goto("/decks/generate?leader=TS01-001");
  await page.getByRole("radio", { name: /^Only mine/ }).check();
  await expect(page.getByLabel(/^Budget/)).toHaveCount(0);
  await generate(page);

  await expect(result(page)).toContainText("No legal deck this time");
  const lacks = result(page).getByRole("listitem");
  await expect(lacks.nth(0)).toContainText("You don’t own Mira Saltwind");
  // Ember is limited to 1 copy.
  await expect(lacks.nth(1)).toContainText("45");
  await expect(lacks.nth(1)).toContainText(
    "You own 5 that fit. A deck needs 50.",
  );
  await expect(
    result(page).getByRole("link", { name: "Add cards I own" }),
  ).toHaveAttribute("href", "/search");
  await result(page).getByRole("button", { name: "Use other cards" }).click();
  await expect(result(page)).toContainText("Balanced Mira Saltwind");
  await expect(page.getByRole("radio", { name: /^Mine first/ })).toBeChecked();
});

test("a budget that's too low, wrong or enough", async ({ page }) => {
  await signUp(page);
  await buyMostOfADeck(page);
  await page.goto("/decks/generate?leader=TS01-001");
  const budget = page.getByLabel(/^Budget/);
  await budget.fill("ten");
  await generate(page);
  await expect(budget).toBeFocused();
  await expect(page.getByText("Enter $0 or more")).toBeVisible();

  // The Leader is $2.00, 4 Lanterns are $0.52 each and a Tobin is $12.00.
  await budget.fill("10");
  await generate(page);
  await expect(result(page)).toContainText("over your budget");
  await expect(result(page)).toContainText("more budget");
  await result(page)
    .getByRole("button", { name: /^Raise it to \$\d+$/ })
    .click();
  await expect(result(page)).toContainText("ready to play in Standard");
  await expect(result(page)).toContainText("45 of 51");
});

test("the generator fits every width", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page);
  for (const address of [
    "/decks",
    "/decks/generate?leader=TS03-001&style=late",
    "/decks/generate?leader=TS01-001&owned=true",
    "/decks/generate?leader=TS01-001&budget=5",
  ]) {
    await page.goto(address);
    for (const width of [320, 390, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const cut = await page.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll(
            "main section, main li p, main fieldset, main button, main a, main dl > div",
          ),
        ]
          .filter((box) => box.scrollWidth > box.clientWidth + 1)
          .map((box) => box.textContent?.slice(0, 40)),
      );
      expect(cut, `${address} at ${width}px`).toEqual([]);
    }
  }
});
