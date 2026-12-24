import { type Page, expect, test } from "@playwright/test";
import { signUp } from "./collector";

const CARD = "/cards/tobin-regular";

const fact = (page: Page, name: string) =>
  page
    .locator("dl > div")
    .filter({ has: page.locator("dt").getByText(name, { exact: true }) })
    .getByRole("definition");
const purchases = (page: Page) =>
  page
    .locator("section", {
      has: page.getByRole("heading", { name: "Your Purchases" }),
    })
    .getByRole("listitem");

const save = (page: Page) =>
  page.getByRole("button", { name: /^Save/ }).click();

test("a collector adds, changes and removes purchases of a card", async ({
  page,
}) => {
  await signUp(page);
  await page.goto(CARD);
  await expect(fact(page, "Copies")).toHaveCount(0);

  await page.getByRole("button", { name: "Add a Purchase" }).click();
  const sheet = page.getByRole("dialog", { name: "Add a Purchase" });
  await sheet.getByRole("button", { name: "One more" }).click();
  await sheet.getByLabel("Cost per copy").fill("abc");
  await sheet.getByRole("button", { name: "Add to my collection" }).click();
  await expect(sheet.getByRole("alert")).toContainText("Enter an amount");
  await expect(sheet.getByLabel("Cost per copy")).toBeFocused();
  await sheet.getByLabel("Cost per copy").fill("5.25");
  await sheet.getByRole("button", { name: "Add to my collection" }).click();

  const added = page.getByRole("dialog", { name: "It’s yours!" });
  await expect(added).toContainText("2 copies added to your collection");
  await page.keyboard.press("Escape");
  await expect(added).toBeHidden();
  await expect(fact(page, "Copies")).toHaveText("2");
  await expect(fact(page, "Cost")).toHaveText("$10.50");
  await expect(purchases(page)).toHaveCount(1);

  // A second purchase, with every detail.
  await page.goto(`${CARD}/purchases/new`);
  await page.getByLabel("Copies").fill("1");
  await page.getByLabel("Date").fill("2026-03-03");
  await page.getByLabel("Free: a gift or a pull").check();
  await page.getByLabel("Condition").selectOption("Damaged");
  await save(page);
  await expect(added).toContainText("1 copy added to your collection");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(new RegExp(`${CARD}$`));
  await expect(fact(page, "Copies")).toHaveText("3");
  await expect(purchases(page).nth(1)).toContainText("1 copy, free");
  await expect(purchases(page).nth(1)).toContainText("Mar 3, 2026. Damaged");

  // Changing it, through the page's own links so nothing old may show.
  await page
    .getByRole("link", { name: "Edit the Mar 3, 2026 Purchase" })
    .click();
  await expect(page.getByLabel("Date")).toHaveValue("2026-03-03");
  await expect(page.getByLabel("Condition")).toHaveValue("damaged");
  await page.getByLabel("Copies").fill("4");
  await page.getByLabel("I don’t know").check();
  await save(page);
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await page.getByRole("link", { name: "Back to the card" }).click();
  await expect(fact(page, "Copies")).toHaveText("6");
  await expect(fact(page, "Cost")).toHaveText("Unknown");

  const remove = page.getByRole("button", {
    name: "Remove the Mar 3, 2026 Purchase",
  });
  await remove.click();
  await page.getByRole("button", { name: "Keep it" }).click();
  await expect(remove).toBeFocused();
  await remove.click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByText("Purchase removed.")).toBeVisible();
  await expect(purchases(page)).toHaveCount(1);
  await expect(fact(page, "Copies")).toHaveText("2");

  await page.getByRole("link", { name: /^Edit/ }).click();
  await page.getByRole("button", { name: "Remove this Purchase" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${CARD}$`));
  await expect(fact(page, "Copies")).toHaveCount(0);
});

test("the form names each problem and keeps what was typed", async ({
  page,
}) => {
  await signUp(page);
  await page.goto(`${CARD}/purchases/new`);
  const tomorrow = await page.evaluate(() => {
    const day = new Date();
    day.setDate(day.getDate() + 1);
    return [day.getFullYear(), day.getMonth() + 1, day.getDate()]
      .map((part) => String(part).padStart(2, "0"))
      .join("-");
  });
  await expect(page.getByLabel("Date")).not.toHaveValue("");
  await page.getByLabel("Copies").fill("0");
  await page.getByLabel("Date").fill(tomorrow);
  await save(page);

  for (const problem of [
    "Enter a whole number of 1 or more.",
    "The date can’t be in the future.",
    "Enter a price, or choose “I don’t know”.",
  ]) {
    await expect(page.getByText(problem)).toBeVisible();
  }
  await expect(page.getByLabel("Copies")).toBeFocused();
  await expect(page.getByLabel("Date")).toHaveValue(tomorrow);
});

test("signed-out visitors are asked to sign in, and come back", async ({
  page,
}) => {
  await page.goto(CARD);
  await expect(page.getByText("Own this card?")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add a Purchase" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("main").getByRole("link", { name: "Sign in" }),
  ).toHaveAttribute("href", "/sign-in?next=%2Fcards%2Ftobin-regular");

  await page.goto(`${CARD}/purchases/new`);
  await expect(page).toHaveURL(
    /\/sign-in\?next=%2Fcards%2Ftobin-regular%2Fpurchases%2Fnew$/,
  );
});

test("the purchase screens fit every width and break no rule", async ({
  page,
}) => {
  const problems: string[] = [];
  page.on("pageerror", ({ message }) => problems.push(message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  const checkWidths = async (screen: string) => {
    for (const width of [320, 390, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const fits = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(fits, `${screen} fits ${width}px`).toBe(true);
    }
  };
  await signUp(page);
  await page.goto(CARD);
  await page.getByRole("button", { name: "Add a Purchase" }).click();
  await checkWidths("the short form");
  await page.getByRole("button", { name: "Add to my collection" }).click();
  await expect(
    page.getByRole("heading", { name: "It’s yours!" }),
  ).toBeVisible();
  await checkWidths("the added card");
  await page.keyboard.press("Escape");
  await expect(purchases(page)).toHaveCount(1);
  await checkWidths("the card");
  await page.getByRole("link", { name: /^Edit/ }).click();
  await expect(
    page.getByRole("heading", { name: "Edit this Purchase" }),
  ).toBeVisible();
  await checkWidths("the form");
  expect(problems).toEqual([]);
});

test("the short form sits in the middle, and at the bottom on phones", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page);
  await page.goto(CARD);
  await page.getByRole("button", { name: "Add a Purchase" }).click();
  const sheet = page.getByRole("dialog", { name: "Add a Purchase" });

  for (const [width, height, isPhone] of [
    [390, 844, true],
    [768, 1024, false],
    [1280, 720, false],
    [1920, 1080, false],
    [1280, 360, false], // Too short for the whole form, so it scrolls.
  ] as const) {
    await page.setViewportSize({ width, height });
    const box = (await sheet.boundingBox())!;
    const above = box.y;
    const below = height - box.y - box.height;
    const size = `${width} by ${height}`;

    expect(above, `room above at ${size}`).toBeGreaterThan(0);
    if (isPhone) expect(below, `room below at ${size}`).toBeCloseTo(0, 0);
    else expect(Math.abs(above - below), `middle of ${size}`).toBeLessThan(2);
  }
});
