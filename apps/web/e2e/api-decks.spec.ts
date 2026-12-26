import { expect, test } from "@playwright/test";
import { signUp } from "./collector";

const DECKS = "/api/v1/decks";
/** Someone else's, in the sample data. */
const SAMPLE = `${DECKS}/sample-deck`;

const contents = {
  name: "Red rush",
  leaderNumber: "TS01-001",
  cards: [
    { number: "TS01-002", quantity: 4 },
    { number: "TS01-004", quantity: 2 },
  ],
};

test("the decks API needs a signed-in collector", async ({ request }) => {
  for (const response of [
    await request.get(DECKS),
    await request.post(DECKS, { data: contents }),
    await request.get(SAMPLE),
    await request.put(SAMPLE, { data: contents }),
    await request.patch(SAMPLE, { data: { name: "Mine" } }),
    await request.post(`${SAMPLE}/copies`),
    await request.get(`${SAMPLE}/check`),
    await request.delete(SAMPLE),
  ]) {
    expect(response.status()).toBe(401);
  }
});

test("a collector's decks through the API", async ({ page }) => {
  await signUp(page);
  const { request } = page;

  const made = await request.post(DECKS, { data: contents });
  expect(made.status()).toBe(201);
  expect(made.headers()["cache-control"]).toBe("private, no-store");
  const deck = await made.json();
  expect(deck).toMatchObject({
    name: "Red rush",
    format: "standard",
    leader: { number: "TS01-001", name: "Mira Saltwind", colors: ["Red"] },
    cards: [
      { quantity: 2, card: { number: "TS01-004", type: "event", power: null } },
      { quantity: 4, card: { number: "TS01-002", cost: 4, counter: 1000 } },
    ],
  });
  const address = `${DECKS}/${deck.id}`;
  expect(await (await request.get(address)).json()).toEqual(deck);
  expect(await (await request.get(DECKS)).json()).toEqual({ decks: [deck] });

  const check = await request.get(`${address}/check`);
  expect(await check.json()).toEqual({
    format: "standard",
    verdict: "draft",
    problems: [
      expect.objectContaining({
        kind: "deck-size",
        title: "Add 44 more cards",
        cardNumbers: [],
      }),
    ],
    unchecked: [],
    rulesCheckedOn: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
  });

  const saved = await request.put(address, {
    data: { ...contents, leaderNumber: null, cards: [] },
  });
  expect(await saved.json()).toMatchObject({ leader: null, cards: [] });
  const renamed = await request.patch(address, { data: { name: " Slow " } });
  expect(await renamed.json()).toMatchObject({ name: "Slow" });
  const copied = await request.post(`${address}/copies`);
  expect(copied.status()).toBe(201);
  expect(await copied.json()).toMatchObject({ name: "Slow copy" });

  for (const [change, fields] of [
    [{ name: "" }, ["name"]],
    [{ leaderNumber: "TS01-002" }, ["leaderNumber"]],
    [{ cards: [{ number: "TS01-001", quantity: 1 }] }, ["cards"]],
    [{ cards: [{ number: "TS03-020", quantity: 1 }] }, ["cards"]],
    [{ cards: [{ number: "TS09-999", quantity: 1 }] }, ["cards"]],
    [{ cards: [{ number: "TS01-002", quantity: 51 }] }, ["cards"]],
  ] as const) {
    const wrong = await request.put(address, {
      data: { ...contents, ...change },
    });
    expect(wrong.status(), JSON.stringify(change)).toBe(400);
    expect(Object.keys((await wrong.json()).fields)).toEqual(fields);
  }

  const statuses = {
    notJson: await request.post(DECKS, { form: { name: "Red" } }),
    someoneElses: await request.get(SAMPLE),
    saveSomeoneElses: await request.put(SAMPLE, { data: contents }),
    renameSomeoneElses: await request.patch(SAMPLE, { data: { name: "A" } }),
    checkSomeoneElses: await request.get(`${SAMPLE}/check`),
    copySomeoneElses: await request.post(`${SAMPLE}/copies`),
    deleteSomeoneElses: await request.delete(SAMPLE),
    deleted: await request.delete(address),
    deletedAgain: await request.delete(address),
  };
  expect(
    Object.fromEntries(
      Object.entries(statuses).map(([name, value]) => [name, value.status()]),
    ),
  ).toEqual({
    notJson: 415,
    someoneElses: 404,
    saveSomeoneElses: 404,
    renameSomeoneElses: 404,
    checkSomeoneElses: 404,
    copySomeoneElses: 404,
    deleteSomeoneElses: 404,
    deleted: 204,
    deletedAgain: 404,
  });
});

test("the cards API lists each card number once", async ({ request }) => {
  const numbersFor = async (query: string) => {
    const response = await request.get(`/api/v1/cards?${query}`);
    const { cards } = await response.json();
    return cards.map(({ number }: { number: string }) => number);
  };

  expect(await numbersFor("q=tobin")).toEqual(["TS01-002"]);
  expect(await numbersFor("color=Green,Blue&type=character")).toEqual([
    "TS02-001",
    "TS03-016",
    "TS03-009",
    "TS03-019",
    "TS03-017",
    "TS01-003",
  ]);
  expect(await numbersFor("type=leader")).toEqual([
    "TS01-001",
    "TS03-001",
    "TS03-002",
  ]);

  for (const query of ["page=0", "type=don", "color=Pink"]) {
    const response = await request.get(`/api/v1/cards?${query}`);
    expect(response.status(), query).toBe(400);
  }
});
