import { readFile } from "node:fs/promises";
import { type Page, expect, test } from "@playwright/test";
import { signUp } from "./collector";

const COLLECTR = [
  "Portfolio Name,Category,Set,Product Name,Card Number,Rarity,Variance,Grade,Card Condition,Average Cost Paid,Quantity,Watchlist,Date Added",
  "Main,One Piece,Sample Set: Lantern Sea,Tobin Reed (Parallel),TS01-002,SR,Foil,Ungraded,Near Mint,24.00,1,false,2026-06-02",
  "Main,One Piece,Sample Set: Teapot Isles,Old Barnaby,TS02-001,C,Normal,Ungraded,Lightly Played,6,4,false,2026-09-30",
  "Main,One Piece,Unknown,Tobin Reed,TS01-002,SR,Foil,Ungraded,Near Mint,5,1,false,2026-06-02",
  "Main,Pokemon,Base Set,Pikachu,25,C,Normal,Ungraded,Near Mint,1,1,false,2026-06-02",
  "Main,One Piece,Sample Set: Lantern Sea,Raise the Lanterns!,TS01-004,UC,Normal,Ungraded,Near Mint,,1,false,",
  "Main,One Piece,Sample Set: Lantern Sea,Mira Saltwind,TS01-001,L,Foil,PSA 10,,90,1,false,2026-06-02",
  "Main,One Piece,Sample Set: Lantern Sea,Philippa,TS1-3,R,Normal,Ungraded,Near Mint,3,1,false,2026-06-02",
  "Main,One Piece Japanese,Lantern Sea,Mira Saltwind,TS01-001,L,Foil,Ungraded,Near Mint,3,1,false,2026-06-02",
].join("\r\n");

const choose = (page: Page, text: string, name = "my-cards.csv") =>
  page
    .getByLabel("Your CSV file")
    .setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
const check = (page: Page) =>
  page.getByRole("button", { name: "Check this file" }).click();
const box = (page: Page, name: string) =>
  page.locator("section", { has: page.getByRole("heading", { name }) });
const listSaved = async (page: Page) =>
  (await (await page.request.get("/api/v1/purchases")).json()).purchases;

test("a collector checks and imports a Collectr export", async ({ page }) => {
  await signUp(page);
  await page.goto("/collection/import");
  await choose(page, COLLECTR);
  await check(page);

  await expect(
    page.getByRole("heading", { name: "Check your import" }),
  ).toBeVisible();
  await expect(page.getByLabel("Summary").getByRole("listitem")).toHaveText([
    "3 rows ready",
    "2 rows need a fix",
    "3 rows skipped",
  ]);
  const problems = box(page, "Need a fix").getByRole("listitem");
  await expect(problems).toHaveText([
    /Tobin Reed.*This number has 4 printings and the file doesn’t say which one\.Row 4/,
    /Philippa.*Did you mean TS01-003\?Row 8/,
  ]);
  const ready = box(page, "Ready to import").getByRole("listitem");
  await expect(ready).toHaveText([
    /Tobin ReedTS01-002, Parallel1 copy at \$24\.00Jun 2, 2026Row 2/,
    /Old Barnaby.*4 copies at \$6\.00Sep 30, 2026\. Lightly PlayedRow 3/,
    /Raise the Lanterns!.*1 copy, Cost unknownNo date in the file, so we’ll use todayRow 6/,
  ]);
  await expect(
    page.getByText(
      "1 card from another game, 1 graded card and 1 Japanese card",
    ),
  ).toBeVisible();
  expect(await listSaved(page)).toEqual([]);

  await page.getByRole("button", { name: "Import 3 rows" }).click();
  await expect(
    page.getByRole("heading", { name: "6 copies added" }),
  ).toBeVisible();
  await expect(box(page, "Not imported").getByRole("listitem")).toHaveCount(2);
  const saved = await listSaved(page);
  const today = await page.evaluate(() =>
    new Date().toLocaleDateString("en-CA"),
  );
  expect(saved).toHaveLength(3);
  expect(saved).toContainEqual(
    expect.objectContaining({
      printingId: "lanterns-regular",
      costCents: null,
      purchasedOn: today,
    }),
  );

  await page.getByRole("link", { name: "Add the Cost" }).click();
  await expect(page.getByLabel("I don’t know")).toBeChecked();

  // The same file again, under another name.
  await page.goto("/collection/import");
  await choose(page, COLLECTR, "copy.csv");
  await check(page);
  await expect(page.getByText(/^You imported this file on/)).toBeVisible();
  await page.getByRole("button", { name: "Import again" }).click();
  await expect(
    page.getByRole("heading", { name: "6 copies added" }),
  ).toBeVisible();
  expect(await listSaved(page)).toHaveLength(6);
});

test("our template downloads, and works once it's filled in", async ({
  page,
}) => {
  await signUp(page);
  await page.goto("/collection/import");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download the template" }).click();
  const template = await readFile(await (await download).path(), "utf8");

  await choose(page, template);
  await check(page);
  await expect(page.getByRole("alert").first()).toHaveText(
    "This file has no cards in it, only the column names.",
  );
  await choose(page, "x", "cards.xlsx");
  await expect(page.getByText(/^This isn’t a CSV file/)).toBeVisible();

  await choose(
    page,
    `${template}TS01-002,Parallel,2,9.50,10/11/2026\r\nTS02-001,,1,0,\r\n`,
  );
  await check(page);
  await page.getByRole("button", { name: "Import 2 rows" }).click();
  await expect(
    page.getByRole("heading", { name: "3 copies added" }),
  ).toBeVisible();
  const saved = await listSaved(page);
  expect(saved).toHaveLength(2);
  for (const expected of [
    {
      printingId: "tobin-parallel",
      quantity: 2,
      costCents: 950,
      purchasedOn: "2026-10-11",
    },
    { printingId: "barnaby-regular", costCents: 0 },
  ]) {
    expect(saved).toContainEqual(expect.objectContaining(expected));
  }
});

test("a lost connection and a file already saved elsewhere", async ({
  page,
}) => {
  await signUp(page);
  await page.goto("/collection/import");
  const file = "Card number,Copies\nTS02-001,1";
  await choose(page, file);

  await page.route("**/api/v1/imports/preview", (route) => route.abort());
  await check(page);
  await expect(page.getByText("Nothing was saved.")).toBeVisible();
  await page.unroute("**/api/v1/imports/preview");
  await check(page);
  const save = page.getByRole("button", { name: "Import 1 row" });
  await expect(save).toBeVisible();

  // The server saves it, but the answer never arrives.
  await page.route("**/api/v1/imports", async (route) => {
    await route.fetch();
    await route.abort();
  });
  await save.click();
  await expect(page.getByText("We can’t tell whether")).toBeVisible();
  await page.unroute("**/api/v1/imports");
  await save.click();
  const isSaved = page.getByText("These cards are already saved.");
  await expect(isSaved).toBeVisible();
  expect(await listSaved(page)).toHaveLength(1);

  // The same happens to an import the collector asked to repeat.
  await page.goto("/collection/import");
  await choose(page, file);
  await check(page);
  const repeat = page.getByRole("button", { name: "Import again" });
  await expect(repeat).toBeVisible();
  await page.route("**/api/v1/imports", async (route) => {
    await route.fetch();
    await route.abort();
  });
  await repeat.click();
  await expect(page.getByText("We can’t tell whether")).toBeVisible();
  await page.unroute("**/api/v1/imports");
  await repeat.click();
  await expect(isSaved).toBeVisible();
  expect(await listSaved(page)).toHaveLength(2);
});

test("signed-out visitors are asked to sign in, and come back", async ({
  page,
}) => {
  await page.goto("/collection/import");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fcollection%2Fimport$/);
});

test("the import screens fit every width and break no rule", async ({ page }, {
  project,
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
      if (process.env.SHOTS) {
        await page.screenshot({
          path: `${process.env.SHOTS}/${project.name}-${screen}-${width}.png`,
          fullPage: true,
          animations: "disabled",
        });
      }
    }
  };

  await signUp(page);
  await page.goto("/collection/import");
  await choose(
    page,
    COLLECTR,
    "a-very-long-file-name-without-any-spaces-in-it-at-all.csv",
  );
  await checkWidths("choose");
  await check(page);
  await expect(
    page.getByRole("heading", { name: "Check your import" }),
  ).toBeVisible();
  await checkWidths("check");
  await page.getByRole("button", { name: "Import 3 rows" }).click();
  await expect(
    page.getByRole("heading", { name: "6 copies added" }),
  ).toBeVisible();
  await checkWidths("done");
  expect(problems).toEqual([]);
});
