import { type Page, expect, test } from "@playwright/test";
import {
  PASSWORD,
  newEmail,
  prepareBrowser,
  readEmailedLink,
  signUp,
} from "./collector";

const signIn = async (page: Page, email: string, password = PASSWORD) => {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
};

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name });

test("a new collector signs up, signs out and signs back in", async ({
  page,
}) => {
  const email = await signUp(page);
  await page.getByRole("link", { name: "Your account" }).click();
  await expect(page.getByText(email)).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("You’ve been signed out")).toBeVisible();

  await page.goto("/account");
  await expect(heading(page, "Sign in")).toBeVisible();
  await signIn(page, email, "wrong password");
  await expect(
    page.getByText("That email and password don’t match."),
  ).toBeVisible();
  await signIn(page, email);
  await expect(page).toHaveURL(/\/account$/);
});

test("signed-out visitors can search but not open a collection", async ({
  page,
}) => {
  await page.goto("/search");
  await expect(heading(page, "Find any card")).toBeVisible();
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(heading(page, "Create an account")).toBeVisible();

  await page.goto("/collection");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fcollection$/);
});

test("someone who forgot their password gets back in", async ({ page }) => {
  const email = await signUp(page);
  await page.context().clearCookies();

  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(heading(page, "Reset your password")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send the link" }).click();
  await expect(page.getByText(`If ${email} has an account`)).toBeVisible();

  let link = "";
  await expect(async () => {
    link = await readEmailedLink(page, email);
    expect(link).toContain("/choose-password?");
  }).toPass();
  await page.goto(link);
  await expect(page.getByText(`This is for ${email}.`)).toBeVisible();
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(heading(page, "Password changed")).toBeVisible();
  await page.getByRole("link", { name: "Sign in" }).click();
  await signIn(page, email, "a brand new password");
  await expect(page).toHaveURL(/\/collection$/);

  await page.goto(link);
  await expect(heading(page, "This link no longer works")).toBeVisible();
});

test("a collector must confirm their email, and can get a new link", async ({
  page,
}) => {
  const email = newEmail();
  await prepareBrowser(page);
  await page.goto("/create-account");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter your email.")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeFocused();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(heading(page, "Check your email")).toBeVisible();
  const firstLink = await readEmailedLink(page, email);

  await page.goto("/sign-in");
  await signIn(page, email);
  await expect(page.getByText("Confirm your email first")).toBeVisible();
  await page.getByRole("button", { name: "Send it again" }).click();
  await expect(page.getByText("Sent again.")).toBeVisible();

  await page.goto(await readEmailedLink(page, email));
  await expect(page).toHaveURL(/\/collection$/);
  await page.goto(firstLink);
  await expect(heading(page, "This link no longer works")).toBeVisible();
});

test("a collector can delete their account", async ({ page }) => {
  const email = await signUp(page);
  await page.goto("/account");
  const button = page.getByRole("button", { name: "Delete my account" });
  await expect(button).toBeDisabled();
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await button.click();
  await expect(page.getByText("Your account is deleted")).toBeVisible();

  await signIn(page, email);
  await expect(
    page.getByText("That email and password don’t match."),
  ).toBeVisible();
});

test("the pages for signing in fit every screen and break no rule", async ({
  page,
}) => {
  const problems: string[] = [];
  page.on("pageerror", ({ message }) => problems.push(message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  await signUp(page);
  const check = async (paths: string[]) => {
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      for (const width of [320, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        const fits = await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        );
        expect(fits, `${path} fits ${width}px`).toBe(true);
      }
    }
  };

  await check(["/account"]);
  await page.context().clearCookies();
  await check([
    "/search?q=tobin",
    "/sign-in?message=signed-out",
    "/create-account",
    "/reset-password",
    "/link-expired",
    "/google-conflict?error=account_not_linked",
  ]);
  expect(problems).toEqual([]);
});
