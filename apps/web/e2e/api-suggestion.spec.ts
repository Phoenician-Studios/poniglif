import { expect, test } from "@playwright/test";
import { signUp } from "./collector";

const SUGGESTION = "/api/v1/decks/suggestion";

test("a suggestion needs a signed-in collector", async ({ request }) => {
  expect((await request.get(`${SUGGESTION}?leader=TS01-001`)).status()).toBe(
    401,
  );
});

test("a suggested deck through the API", async ({ page }) => {
  await signUp(page);
  const { request } = page;

  for (const query of [
    "",
    "?leader=TS01-001&style=slow",
    "?leader=TS01-001&format=old",
    "?leader=TS01-001&owned=yes",
    "?leader=TS01-001&budget=-5",
    "?leader=TS01-001&try=x",
  ]) {
    expect((await request.get(SUGGESTION + query)).status(), query).toBe(400);
  }
  for (const number of ["TS99-999", "TS01-002"]) {
    const response = await request.get(`${SUGGESTION}?leader=${number}`);
    expect(response.status(), number).toBe(404);
  }

  const address = `${SUGGESTION}?leader=TS01-001&style=fast`;
  const response = await request.get(address);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  const suggestion = await response.json();
  expect(await (await request.get(address)).json()).toEqual(suggestion);
  expect(suggestion).toMatchObject({
    outcome: "deck",
    deck: { name: "Fast Mira Saltwind", leaderNumber: "TS01-001" },
    owned: 0,
    missing: 51,
  });
  for (const { reason } of suggestion.deck.cards) expect(reason).toBeTruthy();

  // Nothing is saved until the collector says so.
  expect((await (await request.get("/api/v1/decks")).json()).decks).toEqual([]);
  const saved = await request.post("/api/v1/decks", { data: suggestion.deck });
  expect(saved.status()).toBe(201);
  const { id } = await saved.json();
  const check = await request.get(`/api/v1/decks/${id}/check`);
  expect((await check.json()).verdict).toBe("ready");

  const onlyMine = await request.get(
    `${SUGGESTION}?leader=TS01-001&owned=true`,
  );
  expect(await onlyMine.json()).toEqual({
    outcome: "none",
    lacks: [
      { kind: "leader-not-owned" },
      { kind: "cards", missing: 50, usable: 0, unpriced: 0, unchecked: 0 },
    ],
  });
});
