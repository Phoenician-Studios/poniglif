import { expect, test } from "@playwright/test";

test("the site only runs its own scripts", async ({ request }) => {
  const policy = async () =>
    (await request.get("/sign-in")).headers()["content-security-policy"];
  const first = await policy();

  expect(first).toContain("'strict-dynamic'");
  expect(await policy()).not.toBe(first);

  const html = await (await request.get("/sign-in")).text();
  const scripts = html.match(/<script\b[^>]*>/gi) ?? [];
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.filter((tag) => !/ nonce="[^"]+"/.test(tag))).toEqual([]);
});

test("a form without a passed bot check is refused", async ({ request }) => {
  const response = await request.post("/api/auth/sign-in/email", {
    headers: { origin: "http://localhost:8787" },
    data: { email: "mika@example.com", password: "correct horse battery" },
  });

  expect(response.status()).toBe(403);
});
