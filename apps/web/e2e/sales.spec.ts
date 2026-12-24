import { type Page, expect, test } from "@playwright/test";
import { signUp } from "./collector";

const CARD = "/cards/tobin-regular";

const copies = (page: Page) =>
  page.locator("dl > div", { hasText: "Copies" }).getByRole("definition");
const row = (page: Page, text: string) =>
  page.getByRole("listitem").filter({ hasText: text });

const buy = async (
  page: Page,
  quantity: number,
  costCents: number | null,
  purchasedOn: string,
) => {
  const response = await page.request.post("/api/v1/purchases", {
    data: { printingId: "tobin-regular", quantity, costCents, purchasedOn },
  });
  expect(response.status()).toBe(201);
};

test("a collector records, changes and removes a sale", async ({ page }) => {
  await signUp(page);
  await page.goto(CARD);
  await expect(page.getByRole("link", { name: "Record a sale" })).toHaveCount(
    0,
  );
  await buy(page, 2, 500, "2026-02-07");
  await buy(page, 2, 800, "2026-03-14");
  await page.goto(CARD);

  // The worked example in OP-7, after a few mistakes.
  await page.getByRole("link", { name: "Record a sale" }).click();
  await expect(page.getByText("You own 4.")).toBeVisible();
  await expect(page.getByLabel("Date sold")).not.toHaveValue("");
  await page.getByLabel("Copies sold").fill("5");
  await page.getByLabel("Date sold").fill("2026-03-01");
  await page.getByRole("button", { name: "Save sale" }).click();
  await expect(page.getByText("Enter the price, or 0.")).toBeVisible();
  await expect(page.getByLabel("Price per copy, $")).toBeFocused();
  await page.getByLabel("Price per copy, $").fill("10");
  await page.getByLabel("Total fees, $").fill("3");
  await page.getByRole("button", { name: "Save sale" }).click();
  await expect(
    page.getByText("You own 4 copies, so you can’t sell 5."),
  ).toBeVisible();
  await page.getByLabel("Copies sold").fill("3");
  await page.getByRole("button", { name: "Save sale" }).click();
  await expect(
    page.getByText("You bought a copy in this sale on Mar 14, 2026"),
  ).toBeVisible();
  await page.getByLabel("Date sold").fill("2026-08-22");
  await expect(page.getByText("+$9.00")).toBeVisible();
  await page.getByRole("button", { name: "Save sale" }).click();
  await expect(page.getByText("Sale saved.")).toBeFocused();
  await expect(page.getByText("+$9.00")).toBeVisible();

  await page
    .getByRole("main")
    .getByRole("link", { name: "Back to the card" })
    .last()
    .click();
  await expect(copies(page)).toHaveText("1");
  const sale = row(page, "3 copies at $10.00");
  await expect(sale).toContainText("Aug 22, 2026. Fees $3.00");
  await expect(sale).toContainText("+$9.00 realized");

  // A purchase with a sale leads to that sale.
  await page
    .getByRole("button", { name: "Remove the Feb 7, 2026 Purchase" })
    .click();
  await page.getByRole("link", { name: "Open that sale" }).click();
  await expect(page.getByText("You had 4.")).toBeVisible();
  await expect(page.getByLabel(/Oldest: bought Feb 7, 2026/)).toBeChecked();
  await page.getByLabel(/Bought Mar 14, 2026/).check();
  await expect(page.getByText("+$6.00")).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await expect(page.getByLabel(/Bought Mar 14, 2026/)).toBeChecked();

  await page.getByRole("link", { name: "Back to the card" }).click();
  await expect(sale).toContainText("+$6.00 realized");
  const remove = page.getByRole("button", {
    name: "Remove the Aug 22, 2026 sale",
  });
  await remove.click();
  await expect(sale).toContainText("$6.00 comes off your realized profit");
  await page.getByRole("button", { name: "Keep it" }).click();
  await expect(remove).toBeFocused();
  await remove.click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByText("Sale removed.")).toBeVisible();
  await expect(copies(page)).toHaveText("4");
  await expect(sale).toHaveCount(0);
});

test("the sale screens fit every width and break no rule", async ({ page }) => {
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
  await buy(page, 3, null, "2026-02-07");
  await buy(page, 1, 80_000_00, "2026-03-14");
  await page.goto(`${CARD}/sales/new`);
  await page.getByLabel("Copies sold").fill("4");
  await page.getByLabel("Price per copy, $").fill("99,999.99");
  await page.getByLabel("Total fees, $").fill("1234.56");
  await expect(page.getByText("3 copies have no Cost")).toBeVisible();
  await checkWidths("the form");
  await page.getByRole("button", { name: "Save sale" }).click();
  await expect(page.getByText("Sale saved.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Record another" }),
  ).toHaveCount(0);
  await checkWidths("the saved sale");
  await page.goto(CARD);
  await checkWidths("the card");
  await page.getByRole("link", { name: /^Edit the .* sale$/ }).click();
  await page.getByRole("button", { name: "Remove this sale" }).click();
  await checkWidths("the sale to change");
  expect(problems).toEqual([]);

  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${CARD}$`));
  await expect(copies(page)).toHaveText("4");
});

test("signed-out visitors are asked to sign in first", async ({ page }) => {
  await page.goto(`${CARD}/sales/new`);
  await expect(page).toHaveURL(
    /\/sign-in\?next=%2Fcards%2Ftobin-regular%2Fsales%2Fnew$/,
  );
});
