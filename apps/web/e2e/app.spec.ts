import { expect, test, type Page } from "@playwright/test";
import { signUp } from "./collector";

const fitsTheScreen = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );

const PAGES = [
  ["/search", "Find any card"],
  ["/abc", "This page isn’t in the deck"],
  ["/examples/empty", "Your first pull goes here"],
  ["/examples/error", "We dropped the deck"],
] as const;

test("the home address opens My collection", async ({ page }) => {
  await signUp(page);
  await page.goto("/");

  await expect(page).toHaveURL(/\/collection$/);
});

test("every page has the site name and the menu, and fits the screen", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  for (const [path, heading] of PAGES) {
    await page.goto(path);

    await expect(
      page.getByRole("heading", { level: 1, name: heading }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Poniglif, go to My collection" }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Main" }).getByRole("link"),
    ).toHaveText(["My collection", "Search", "Decks"]);
    expect(await fitsTheScreen(page), `${path} fits`).toBe(true);
  }

  await page.setViewportSize({ width: 320, height: 600 });
  for (const [path] of PAGES) {
    await page.goto(path);
    expect(await fitsTheScreen(page), `${path} fits 320px`).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("the menu opens each page and shows which one is open", async ({
  page,
}) => {
  await signUp(page);
  const menu = page.getByRole("navigation", { name: "Main" });

  await menu.getByRole("link", { name: "Search" }).click();

  await expect(page).toHaveURL(/\/search$/);
  await expect(page).toHaveTitle("Search | Poniglif");
  await expect(menu.locator("[aria-current=page]")).toHaveText("Search");
});

test("the keyboard alone can skip the menu or use it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/examples");
  const focused = page.locator(":focus");

  await page.keyboard.press("Tab");
  await expect(focused).toHaveText("Skip to content");
  await expect(focused).toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(focused).toHaveText("Poniglif");
  await page.keyboard.press("Tab");
  await expect(focused).toHaveText("My collection");
  await page.keyboard.press("Tab");
  await expect(focused).toHaveText("Search");
  await expect(focused).toHaveCSS("outline-width", "4px");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/search$/);

  await page.goto("/examples");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});

test("a made-up address says so and links back", async ({ page }) => {
  const response = await page.goto("/abc");

  expect(response?.status()).toBe(404);
  await page
    .getByRole("link", { name: "Go to My collection", exact: true })
    .click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fcollection$/);
});

test("nothing moves when the device asks for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });

  for (const path of ["/search", "/examples/loading", "/examples/error"]) {
    await page.goto(path);
    await expect(page.getByRole("main")).toBeVisible();
    // The loading message still waits before it appears, but doesn't move.
    const moving = await page.evaluate(() =>
      document
        .getAnimations()
        .filter(
          (animation) => (animation as CSSAnimation).animationName !== "appear",
        )
        .map((animation) => (animation as CSSAnimation).animationName),
    );
    expect(moving, path).toEqual([]);
  }
});

test("trying again shows the loading message, then the page", async ({
  page,
}) => {
  await page.goto("/examples/error");

  await page.getByRole("button", { name: "Try again" }).click();

  await expect(page.getByRole("status")).toHaveText("Shuffling your cards");
  await expect(
    page.getByRole("heading", { level: 1, name: "It worked" }),
  ).toBeVisible();
});

test("a page that breaks shows plain words and can be tried again", async ({
  page,
}) => {
  await page.goto("/examples/broken");

  await expect(page.getByRole("alert").first()).toContainText(
    "We dropped the deck",
  );
  await expect(page.locator("body")).not.toContainText("made-up failure");

  const request = page.waitForRequest(/\/examples\/broken/);
  await page.getByRole("button", { name: "Try again" }).click();
  await request;
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("buttons that belong together stay on one line", async ({ page }) => {
  await page.goto("/examples/two-buttons");

  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const tops = await page
      .getByRole("main")
      .getByRole("link")
      .evaluateAll((links) =>
        links.map((link) => link.getBoundingClientRect().top),
      );
    expect(tops).toHaveLength(2);
    expect(tops[0], `at ${width}px`).toBe(tops[1]);
    expect(await fitsTheScreen(page)).toBe(true);
  }
});
