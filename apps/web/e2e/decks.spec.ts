import { type Page, expect, test } from "@playwright/test";
import { newEmail, prepareBrowser, signUp } from "./collector";

const status = (page: Page) =>
  page.getByRole("region", { name: "Deck status" });
const inDeck = (page: Page) =>
  page.getByRole("region", { name: "Cards in this deck" });
const addCards = (page: Page) =>
  page.getByRole("region", { name: "Add cards" });

/** Phones show one half at a time. */
const show = async (page: Page, half: "Deck" | "Add cards") => {
  const button = page.getByRole("button", {
    name: half === "Deck" ? /^Deck \(/ : half,
  });
  if (await button.isVisible()) await button.click();
};

const pickLeader = async (page: Page, name: string) => {
  await show(page, "Deck");
  await inDeck(page)
    .getByRole("button", { name: /^(Pick a|Change) Leader$/ })
    .click();
  await page.getByRole("dialog").getByRole("button", { name }).click();
};

/** Through the API, to start with a deck that has cards. */
const makeDeck = async (page: Page, changes: object = {}) => {
  const response = await page.request.post("/api/v1/decks", {
    data: {
      name: "Harbor friends",
      leaderNumber: "TS03-001",
      cards: [
        { number: "TS01-002", quantity: 4 },
        { number: "TS02-001", quantity: 3 },
        { number: "TS03-016", quantity: 2 },
      ],
      ...changes,
    },
  });
  expect(response.status()).toBe(201);
  return (await response.json()).id as string;
};

test("a collector builds a deck, saves it unfinished and finds it again", async ({
  page,
}) => {
  await signUp(page);
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Decks" })
    .click();
  await expect(
    page.getByRole("heading", { name: "No decks yet" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Build by hand" }).click();
  await expect(page).toHaveURL(/\/decks\/[\w-]+$/);
  await expect(status(page)).toContainText("0 of 50");

  await pickLeader(page, "Mira Saltwind");
  await expect(inDeck(page)).toContainText("Leader, red");
  await show(page, "Add cards");
  await expect(addCards(page)).toContainText(
    "Only red cards are listed, to fit your Leader.",
  );
  await addCards(page).getByLabel("Card name or number").fill("barnaby");
  await expect(addCards(page)).toContainText("No cards match");
  await addCards(page).getByLabel("Card name or number").fill("tobin");
  const more = page.getByRole("button", {
    name: "Add one Tobin Reed, TS01-002",
  });
  await expect(addCards(page).getByRole("listitem")).toHaveCount(1);
  for (let copies = 1; copies <= 4; copies += 1) {
    await addCards(page).locator(more).click();
    await expect(
      page.getByText(`Tobin Reed: ${copies} in your deck. ${copies} of 50`),
    ).toBeVisible();
  }
  await addCards(page).locator(more).click();
  await expect(
    page.getByText("A deck can hold 4 copies of TS01-002 at most."),
  ).toBeVisible();
  await addCards(page).getByLabel("Card name or number").fill("");
  await addCards(page).getByRole("button", { name: "Events" }).click();
  await addCards(page)
    .getByRole("button", { name: "Add one Raise the Lanterns!, TS01-004" })
    .click();

  await show(page, "Deck");
  await expect(status(page)).toContainText("5 of 50");
  await expect(status(page)).toContainText("changes that aren’t saved yet");
  await expect(page.getByText("Play cost 4: 4 cards")).toBeAttached();
  await expect(inDeck(page)).toContainText("4 Characters");
  await expect(inDeck(page)).toContainText("1 Event");

  await page.getByRole("button", { name: "Rename this deck" }).click();
  await page.getByLabel("Deck name").fill(" ");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByText("Give your deck a name.")).toBeVisible();
  await page.getByLabel("Deck name").fill("Lantern rush");
  await page.getByRole("button", { name: "Save name" }).click();
  await page.getByRole("button", { name: "Save deck" }).click();
  await expect(page.getByText("Lantern rush saved as a draft.")).toBeVisible();
  await expect(status(page)).not.toContainText("aren’t saved yet");

  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Decks" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Lantern rush" }),
  ).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Draft, 5 of 50");
  await page.getByRole("link", { name: "Keep building" }).click();
  await expect(status(page)).toContainText("5 of 50");
});

test("changing the Leader keeps the cards and marks the ones that don't fit", async ({
  page,
}) => {
  await signUp(page);
  await page.goto(`/decks/${await makeDeck(page)}`);
  await expect(inDeck(page)).toContainText("Leader, red and green");

  await inDeck(page).getByRole("button", { name: "Change Leader" }).click();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: /Mira Saltwind/ }),
  ).toContainText("5 won’t fit");
  await page.getByRole("button", { name: /Mira Saltwind/ }).click();
  await expect(
    page.getByText("Leader changed to Mira Saltwind. 5 cards no longer fit."),
  ).toBeVisible();
  await expect(status(page)).toContainText("9 of 50");
  await expect(status(page)).toContainText(
    "This card is green. Your Leader is red.",
  );
  await expect(inDeck(page).getByText("Doesn’t fit")).toHaveCount(2);

  await page.getByRole("button", { name: "Take out all 5" }).click();
  await expect(status(page)).toContainText("4 of 50");
  await expect(inDeck(page)).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(status(page)).toContainText("9 of 50");
  await status(page)
    .getByRole("button", { name: "Take out every Old Barnaby" })
    .click();
  await expect(status(page)).toContainText("6 of 50");
});

/** 50 cards that fit Juniper Vale and break no rule. */
const LEGAL_CARDS = [
  ...["02", "04"].map((end) => `TS01-0${end}`),
  ...["01", "02"].map((end) => `TS02-0${end}`),
  ...["03", "04", "05", "06", "07", "09", "10", "15", "16"].map(
    (end) => `TS03-0${end}`,
  ),
].map((number, index) => ({ number, quantity: index === 0 ? 2 : 4 }));

const toFix = (page: Page) =>
  status(page).getByRole("list", { name: "What to fix" }).getByRole("listitem");

test("the builder lists everything that's wrong and helps to fix it", async ({
  page,
}) => {
  await signUp(page);
  const id = await makeDeck(page, {
    leaderNumber: null,
    cards: [
      { number: "TS01-002", quantity: 6 },
      { number: "TS02-001", quantity: 3 },
      { number: "TS03-008", quantity: 2 },
      { number: "TS03-011", quantity: 4 },
      { number: "TS03-012", quantity: 1 },
      { number: "TS03-014", quantity: 4 },
    ],
  });
  await page.goto(`/decks/${id}`);
  await expect(status(page)).toContainText("6 things to fix");
  await expect(status(page)).toContainText(
    /Official rules last checked \w{3} \d+, \d{4}\./,
  );

  await status(page).getByRole("button", { name: "Pick a Leader" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Mira/ }).click();
  await expect(toFix(page)).toHaveText([
    /Add 30 more cards/,
    /Old Barnaby.*This card is green\. Your Leader is red\./,
    /Ember Halloway.*Limited to 1 copy on the official list, and you have 2/,
    /Tobin Reed.*4 copies of a card number, and you have 6/,
    /Grandmother Star.*Banned on the official list since Jan 1, 2026/,
    /Gale, Terror of Teacups with All Hands on Deck/,
  ]);
  for (const flag of ["Too many", "Doesn’t fit", "Limited to 1", "Banned"]) {
    await expect(inDeck(page).getByText(flag, { exact: true })).toHaveCount(1);
  }
  await expect(inDeck(page).getByText("Banned pair")).toHaveCount(2);

  const fix = (name: string | RegExp) =>
    status(page).getByRole("button", { name }).click();
  await fix("Take out 2 Tobin Reed, TS01-002");
  await expect(inDeck(page)).toBeFocused();
  await fix("Take out every Old Barnaby, TS02-001");
  await fix("Take out 1 Ember Halloway, TS03-008");
  await fix("Take out every Grandmother Star, TS03-012");
  await fix(/^Choose between Gale/);
  await page
    .getByRole("dialog", { name: "Which one stays?" })
    .getByRole("button", { name: /Keep Gale/ })
    .click();
  await expect(inDeck(page)).toBeFocused();
  await expect(inDeck(page)).not.toContainText("All Hands on Deck");
  await expect(status(page)).toContainText("1 thing to fix");
  await expect(toFix(page)).toHaveText([/Add 41 more cards/]);

  await fix("Add 41 more cards");
  await expect(addCards(page).getByLabel("Card name or number")).toBeFocused();
});

test("a deck that breaks no rule is ready to play, in the format it was saved in", async ({
  page,
}) => {
  await signUp(page);
  const id = await makeDeck(page, { cards: LEGAL_CARDS });
  await page.goto(`/decks/${id}`);
  await expect(status(page)).toContainText("50 of 50");
  await expect(status(page)).toContainText("Ready to play");
  await expect(toFix(page)).toHaveCount(0);

  const format = status(page).getByLabel("Format");
  await expect(format).toHaveValue("standard");
  await expect(format).toContainText(/Standard, block \d+\+/);
  await format.selectOption({ label: "Extra, every block" });
  await expect(page.getByText("Format changed to Extra.")).toBeVisible();
  await page.getByRole("button", { name: "Save deck" }).click();
  await expect(page.getByText("Harbor friends saved.")).toBeVisible();
  await page.reload();
  await expect(format).toHaveValue("extra");

  await makeDeck(page, {
    name: "Star deck",
    cards: LEGAL_CARDS.map((entry, index) =>
      index === 1 ? { ...entry, number: "TS03-012" } : entry,
    ),
  });
  await page.goto("/decks");
  const box = (name: string) =>
    page.getByRole("article").filter({ hasText: name });
  await expect(box("Harbor friends")).toContainText("Ready to play");
  await expect(box("Star deck")).toContainText("Not legal");
  await expect(box("Star deck")).toContainText(
    "1 thing to fix before you can play it in Standard.",
  );
  await box("Star deck")
    .getByRole("link", { name: /^Fix this deck/ })
    .click();
  await expect(toFix(page)).toHaveText([/Grandmother Star/]);
});

test("a card that allows any number of copies isn't stopped at 4", async ({
  page,
}) => {
  await signUp(page);
  const id = await makeDeck(page, {
    cards: [{ number: "TS03-013", quantity: 4 }],
  });
  await page.goto(`/decks/${id}`);
  await inDeck(page)
    .getByRole("button", { name: "Add one Quick Spark" })
    .click();
  await expect(status(page)).toContainText("5 of 50");
  await expect(inDeck(page).getByText("Too many")).toHaveCount(0);
});

test("a deck stops at 50 cards", async ({ page }) => {
  await signUp(page);
  const id = await makeDeck(page, {
    cards: [
      { number: "TS01-002", quantity: 47 },
      { number: "TS03-003", quantity: 3 },
    ],
  });
  await page.goto(`/decks/${id}`);

  await inDeck(page).getByRole("button", { name: "Add one Pip" }).click();
  await expect(page.getByText("Your deck is full at 50 cards.")).toBeVisible();
  await expect(status(page)).toContainText("50 of 50");
});

test("unsaved changes survive a reload and can be discarded", async ({
  page,
}) => {
  await signUp(page);
  await page.goto(`/decks/${await makeDeck(page)}`);
  await inDeck(page).getByRole("button", { name: "Add one Moss" }).click();
  await expect(status(page)).toContainText("10 of 50");

  await page.reload();
  await expect(page.getByText("Your unsaved changes are back.")).toBeVisible();
  await expect(status(page)).toContainText("10 of 50");
  await page.getByRole("button", { name: "Discard them" }).click();
  await expect(status(page)).toContainText("9 of 50");

  await page.reload();
  await expect(status(page)).toContainText("9 of 50");
  await expect(page.getByText("unsaved changes")).toHaveCount(0);
});

test("a change that was undone doesn't come back", async ({ page }) => {
  await signUp(page);
  await page.goto(`/decks/${await makeDeck(page)}`);
  await inDeck(page).getByRole("button", { name: "Add one Moss" }).click();
  await expect(status(page)).toContainText("10 of 50");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(status(page)).toContainText("9 of 50");

  await page.reload();
  await inDeck(page).getByRole("button", { name: "Add one Moss" }).click();
  await expect(status(page)).toContainText("10 of 50");
  await expect(page.getByText("Your unsaved changes are back.")).toHaveCount(0);
});

test("a save that fails says so and keeps the changes", async ({ page }) => {
  await signUp(page);
  await page.goto(`/decks/${await makeDeck(page)}`);
  await inDeck(page).getByRole("button", { name: "Add one Moss" }).click();
  await page.route("**/decks/*", (route) => route.abort());
  await page.getByRole("button", { name: "Save deck" }).click();

  await expect(page.getByText("The deck isn’t saved.")).toBeVisible();
  await expect(status(page)).toContainText("10 of 50");
});

test("decks are renamed, copied and deleted from the list, by keyboard too", async ({
  page,
}) => {
  await signUp(page);
  await makeDeck(page);
  await page.goto("/decks");
  const names = page.getByRole("main").getByRole("heading", { level: 2 });
  const menu = page.getByRole("button", {
    name: "More for Harbor friends",
    exact: true,
  });
  await expect(menu).toBeEnabled();

  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Rename", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Harbor friends copied.")).toBeVisible();
  await expect(names).toHaveText(["Harbor friends copy", "Harbor friends"]);

  await page.getByRole("button", { name: "Rename the copy" }).click();
  await expect(page.getByLabel("Deck name")).toHaveValue("Harbor friends copy");
  await page.getByLabel("Deck name").fill("Second try");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Renamed to Second try.")).toBeVisible();
  await expect(names).toHaveText(["Second try", "Harbor friends"]);

  await menu.click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const question = page.getByRole("dialog", { name: "Delete Harbor friends?" });
  await question.getByRole("button", { name: "Keep deck" }).click();
  await expect(menu).toBeFocused();
  await menu.click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await question.getByRole("button", { name: "Delete deck" }).click();
  await expect(page.getByText("Harbor friends deleted.")).toBeVisible();
  await expect(names).toHaveText(["Second try"]);
});

test("someone else's deck can't be opened, and visitors sign in first", async ({
  page,
}) => {
  await prepareBrowser(page);
  await page.goto("/decks");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fdecks$/);

  await signUp(page, newEmail());
  await page.goto("/decks/sample-deck");
  await expect(
    page.getByRole("heading", { name: "This page isn’t in the deck" }),
  ).toBeVisible();
});

test("the deck screens fit every width and break no rule", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const problems: string[] = [];
  page.on("pageerror", ({ message }) => problems.push(message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  /** Buttons that belong together share a line, and none is cut off. */
  const checkWidths = async (screen: string, rows: string[][] = []) => {
    for (const width of [320, 390, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const fits = await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= window.innerWidth &&
          [...document.querySelectorAll("main section, main article")].every(
            (box) => box.scrollWidth <= box.clientWidth,
          ),
      );
      expect(fits, `${screen} fits ${width}px`).toBe(true);
      for (const names of rows) {
        const buttons = await Promise.all(
          names.map((name) =>
            page
              .getByRole("button", { name, exact: true, includeHidden: true })
              // Phones and computers each have their own "Add cards".
              .filter({ visible: true })
              .all(),
          ),
        );
        const boxes = await Promise.all(
          buttons.flat().map((button) => button.boundingBox()),
        );
        const shown = boxes.filter((box) => box !== null);
        const tops = new Set(shown.map(({ y }) => Math.round(y)));
        expect(tops.size, `${names} at ${width}px`).toBeLessThanOrEqual(1);
        for (const [index, { x, width: size }] of shown.entries()) {
          const next = shown[index + 1]?.x ?? width;
          expect(x + size, `${names} at ${width}px`).toBeLessThanOrEqual(next);
        }
      }
    }
  };

  await signUp(page);
  const id = await makeDeck(page, {
    name: "The Nineteenth Lantern Fleet, take three",
    leaderNumber: "TS01-001",
  });
  await page.goto("/decks");
  await checkWidths("My decks");
  await page.getByRole("button", { name: /^More for/ }).click();
  await checkWidths("the menu");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await checkWidths("the question", [["Delete deck", "Keep deck"]]);

  await page.goto(`/decks/${id}`);
  await expect(status(page)).toContainText("9 of 50");
  await expect(toFix(page)).not.toHaveCount(0);
  await checkWidths("the deck", [
    ["Save deck", "Copy deck list"],
    ["Deck (9)", "Add cards", "Missing (10)"],
  ]);
  await page.setViewportSize({ width: 390, height: 900 });
  await show(page, "Add cards");
  await expect(addCards(page).getByRole("listitem").first()).toBeVisible();
  await checkWidths("the card list", [
    ["All", "Characters", "Events", "Stages"],
  ]);
  await page.setViewportSize({ width: 390, height: 900 });
  await show(page, "Deck");
  await inDeck(page).getByRole("button", { name: "Change Leader" }).click();
  await expect(
    page.getByRole("button", { name: /Captain Oona/ }),
  ).toBeVisible();
  await checkWidths("the Leaders");
  expect(problems).toEqual([]);
});
