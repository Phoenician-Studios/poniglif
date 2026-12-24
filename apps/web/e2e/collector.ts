import { type Page, expect } from "@playwright/test";

export const PASSWORD = "correct horse battery";

/** Everyone gets their own address, so tests can run side by side. */
export const newEmail = () => `${crypto.randomUUID()}@example.com`;

/**
 * Stands in for Cloudflare's script, so tests need no network. Its answer is
 * the one Cloudflare's own test widget gives.
 */
const TURNSTILE = `
  let options;
  window.turnstile = {
    render: (_, given) => ((options = given), "widget"),
    execute: () => options.callback("XXXX.DUMMY.TOKEN.XXXX"),
    reset: () => {},
    remove: () => {},
  };
`;

/** Gives the browser its own IP address too, so nobody shares rate limits. */
export const prepareBrowser = async (page: Page) => {
  const part = () => Math.floor(Math.random() * 65_536).toString(16);
  await page.route("**/api/auth/**", (route) =>
    route.continue({
      headers: {
        ...route.request().headers(),
        "cf-connecting-ip": `2001:db8:${part()}:${part()}::1`,
      },
    }),
  );
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({ contentType: "text/javascript", body: TURNSTILE }),
  );
};

/** The link in the latest email to an address, without the site's address. */
export const readEmailedLink = async (page: Page, email: string) => {
  let html = "";
  await expect(async () => {
    const response = await page.request.get("/local-emails", {
      params: { to: email },
    });
    expect(response.status()).toBe(200);
    html = await response.text();
  }).toPass({ timeout: 10_000 });

  const link = /href="([^"]+)"/.exec(html)![1]!.replaceAll("&amp;", "&");
  const { pathname, search } = new URL(link);
  return pathname + search;
};

/** Creates an account through the screens and ends up signed in. */
export const signUp = async (page: Page, email = newEmail()) => {
  await prepareBrowser(page);
  await page.goto("/create-account");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Check your email" }),
  ).toBeVisible();

  await page.goto(await readEmailedLink(page, email));
  await expect(page).toHaveURL(/\/collection$/);
  return email;
};
