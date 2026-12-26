import { type Page, expect, test } from "@playwright/test";
import { signUp } from "./collector";

const status = (page: Page) =>
  page.getByRole("region", { name: "Deck status" });
const inDeck = (page: Page) =>
  page.getByRole("region", { name: "Cards in this deck" });
const addCards = (page: Page) =>
  page.getByRole("region", { name: "Add cards" });
const missingCards = (page: Page) =>
  page.getByRole("region", { name: "Missing cards" });

/** Computers have these buttons in a box, and phones at the top. */
const show = (page: Page, name: RegExp) =>
  page.getByRole("button", { name }).click();

const post = async (page: Page, address: string, data: object) => {
  const response = await page.request.post(address, { data });
  expect(response.status()).toBe(201);
  return response.json();
};

const buy = (page: Page, printingId: string, quantity = 1) =>
  post(page, "/api/v1/purchases", {
    printingId,
    quantity,
    costCents: 100,
    purchasedOn: "2026-10-01",
    condition: "near_mint",
  });

/** Nine cards with the Leader. The two Pips have no price. */
const openDeck = async (page: Page) => {
  const { id } = await post(page, "/api/v1/decks", {
    name: "Harbor friends",
    leaderNumber: "TS01-001",
    cards: [
      { number: "TS01-002", quantity: 4 },
      { number: "TS01-004", quantity: 2 },
      { number: "TS03-003", quantity: 2 },
    ],
  });
  await page.goto(`/decks/${id}`);
};

test("a deck shows what's owned, what's missing and what that costs", async ({
  page,
}) => {
  await signUp(page);
  // Two printings of the same card.
  await buy(page, "tobin-regular");
  await buy(page, "tobin-alternate");
  await buy(page, "lanterns-regular", 3);
  await openDeck(page);

  await expect(status(page)).toContainText(
    "You own 4 of these 9 cards, Leader included. You’re missing 5. That’s about $26.00, not counting 2 with no price yet.",
  );
  await expect(inDeck(page)).toContainText("Own 2, missing 2");
  await expect(inDeck(page)).toContainText("Own all 2");

  await show(page, /^Missing \(5\)$/);
  await expect(missingCards(page)).toContainText("3 cards cost about$26.00");
  await expect(missingCards(page)).toContainText(
    "2 cards have no price yet. The total leaves them out.",
  );
  const lines = missingCards(page).getByRole("listitem");
  await expect(lines).toHaveCount(3);
  await expect(lines.nth(0)).toContainText("Tobin Reed");
  await expect(lines.nth(0)).toContainText("Own 2 of 4");
  await expect(lines.nth(0)).toContainText("2 missing");
  await expect(lines.nth(0)).toContainText("$24.00");
  await expect(lines.nth(1)).toContainText("Mira Saltwind");
  await expect(lines.nth(2)).toContainText("No price yet");
});

test("changing the deck changes what's missing", async ({ page }) => {
  await signUp(page);
  await buy(page, "wren-regular", 1);
  await openDeck(page);
  await expect(status(page)).toContainText("You’re missing 9.");

  await show(page, /^Add cards$/);
  const search = addCards(page).getByLabel("Card name or number");
  await search.fill("wren");
  await expect(addCards(page)).toContainText("Own 1, no price yet");
  const more = addCards(page).getByRole("button", { name: /^Add one Wren/ });
  await more.click();
  await expect(page.getByRole("button", { name: "Missing (9)" })).toBeVisible();
  await more.click();
  await show(page, /^Missing \(10\)$/);
  await expect(missingCards(page)).toContainText("Own 1 of 2");

  // The search is still there.
  await show(page, /^Add cards$/);
  await expect(search).toHaveValue("wren");
  await search.fill("");
  await addCards(page).getByLabel("Only cards I own").check();
  await expect(addCards(page).getByRole("listitem")).toHaveCount(1);
  await search.fill("pip");
  await expect(addCards(page)).toContainText("include cards you don’t own");
});

test("the button that fixes a short deck leaves the missing cards", async ({
  page,
}) => {
  await signUp(page);
  await openDeck(page);
  await show(page, /^Missing \(9\)$/);
  // Phones have the button on their other half.
  const deckHalf = page.getByRole("button", { name: /^Deck \(/ });
  if (await deckHalf.isVisible()) await deckHalf.click();
  await status(page).getByRole("button", { name: "Add 42 more cards" }).click();
  await expect(addCards(page).getByLabel("Card name or number")).toBeFocused();
  await expect(missingCards(page)).toHaveCount(0);
});

test("cards from unsaved changes are looked up too", async ({ page }) => {
  await signUp(page);
  await buy(page, "moss-regular", 2);
  await openDeck(page);
  await show(page, /^Add cards$/);
  await addCards(page).getByLabel("Card name or number").fill("ember");
  await addCards(page)
    .getByRole("button", { name: /^Add one Ember/ })
    .click();
  await expect(
    page.getByRole("button", { name: "Missing (10)" }),
  ).toBeVisible();

  // The page comes with the saved cards only.
  await page.reload();
  await expect(page.getByText("Your unsaved changes are back.")).toBeVisible();
  await expect(status(page)).toContainText("You’re missing 10.");
});

test("adding and selling a copy updates the numbers", async ({ page }) => {
  await signUp(page);
  await openDeck(page);
  await expect(status(page)).toContainText("You own 0 of these 9 cards");

  // To the card and back, the way a collector would.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Search" })
    .click();
  await page.getByRole("searchbox").fill("TS01-001");
  await page.getByRole("searchbox").press("Enter");
  await page
    .getByRole("link", { name: /Mira Saltwind/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Add a Purchase" }).click();
  await page.getByLabel("Cost per copy").fill("2");
  await page.getByRole("button", { name: "Add to my collection" }).click();
  const added = page.getByRole("dialog", { name: "It’s yours!" });
  await expect(added).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(added).toBeHidden();
  await page.goBack(); // To the search.
  await expect(page.getByRole("searchbox")).toBeVisible();
  await expect(async () => {
    if (!page.url().includes("/decks/")) await page.goBack();
    expect(page.url()).toContain("/decks/");
  }).toPass({ timeout: 10_000 });
  await expect(status(page)).toContainText("You own 1 of these 9 cards");

  // In another tab.
  await post(page, "/api/v1/disposals", {
    printingId: "mira-regular",
    quantity: 1,
    priceCents: 200,
    feeCents: 0,
    soldOn: new Date().toISOString().slice(0, 10),
  });
  await buy(page, "tobin-regular", 2);
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(status(page)).toContainText("You own 2 of these 9 cards");
});

test("the list of owned cards is up to date after a return to the tab", async ({
  page,
}) => {
  await signUp(page);
  await buy(page, "pip-regular");
  await openDeck(page);
  await show(page, /^Add cards$/);
  await addCards(page).getByLabel("Only cards I own").check();
  const found = addCards(page).getByRole("listitem");
  await expect(found).toHaveCount(1);

  await buy(page, "wren-regular");
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(found).toHaveCount(2);
  await expect(found.nth(1)).toContainText("Wren of the Tall Mast");
});

test("a collection that can't be checked says so and can be tried again", async ({
  page,
}) => {
  await signUp(page);
  await openDeck(page);
  await page.route("**/api/v1/collection/cards*", (route) => route.abort());
  await show(page, /^Add cards$/);
  await addCards(page).getByLabel("Card name or number").fill("ember");
  await addCards(page)
    .getByRole("button", { name: /^Add one Ember/ })
    .click();
  await show(page, /^Missing$/);
  await expect(missingCards(page)).toContainText("We couldn’t check");

  await page.unroute("**/api/v1/collection/cards*");
  await missingCards(page).getByRole("button", { name: "Check again" }).click();
  await expect(missingCards(page)).toContainText("Ember Halloway");
});

test("the missing cards are copied, by keyboard too", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signUp(page);
  await buy(page, "mira-regular");
  await openDeck(page);

  // It can't take the focus until the page is ready.
  await expect(page.getByRole("button", { name: "Missing (8)" })).toBeEnabled();
  await page.getByRole("button", { name: "Missing (8)" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Missing (8)" })).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Missing (8)" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Copy missing list" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("Missing list copied. Paste it anywhere."),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "4xTS01-002\n2xTS01-004\n2xTS03-003",
  );
});

test("the missing cards fit every width", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page);
  await openDeck(page);
  await show(page, /^Missing \(9\)$/);
  for (const width of [320, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const cut = await page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll(
          "main section, main li, main [role=group], main [role=group] button",
        ),
      ]
        .filter((box) => box.scrollWidth > box.clientWidth)
        .map((box) => box.textContent?.slice(0, 40)),
    );
    expect(cut, `at ${width}px`).toEqual([]);
  }
});
