import {
  type Database,
  type FoundSale,
  card,
  cardSet,
  printing,
  saveCheckedCard,
} from "@poniglif/db";
import { openEmptyDatabase } from "@poniglif/db/testing";
import { afterAll, beforeAll, expect, it } from "vitest";
import { getPrintingDetails } from "./printing-details";

let db: Database;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
  await db.insert(cardSet).values({ code: "TS01", name: "Test set" });
  await db.insert(card).values({
    number: "TS01-001",
    name: "Test card",
    type: "event",
    colors: ["red"],
    traits: [],
  });
  await db.insert(printing).values({
    id: "one",
    cardNumber: "TS01-001",
    setCode: "TS01",
    rarity: "C",
    variant: "Regular",
    language: "en",
    provider: "test",
    providerId: "one",
  });
}, 60_000);

afterAll(async () => {
  await close?.();
});

const gather = (checkedOn: string, ...sales: [string, number][]) =>
  saveCheckedCard(db, {
    cardNumber: "TS01-001",
    checkedOn,
    missing: null,
    provider: "test",
    matched: sales.map(
      ([soldOn, priceCents]): FoundSale & { printingId: string } => ({
        printingId: "one",
        title: "Test card TS01-001",
        priceCents,
        shippingCents: 400,
        soldOn,
        provider: "test",
        providerId: `${soldOn} ${priceCents}`,
      }),
    ),
    setAside: [],
    dropped: [],
  });

const priceOn = async (day: string) => {
  const details = await getPrintingDetails(
    db,
    "one",
    new Date(`${day}T12:00:00Z`),
  );
  return { cents: details?.price?.priceCents, updatedOn: details?.updatedOn };
};

it("changes the Current Price with each day's new sales", async () => {
  await gather("2026-12-20", ["2026-12-18", 1000], ["2026-12-19", 1200]);
  expect(await priceOn("2026-12-20")).toEqual({
    cents: 1100,
    updatedOn: "2026-12-20",
  });

  await gather("2026-12-21", ["2026-12-20", 1400]);
  expect(await priceOn("2026-12-21")).toEqual({
    cents: 1200,
    updatedOn: "2026-12-21",
  });

  // Nothing was gathered since, so the price and its date stay, even once the
  // sales are more than 30 days old.
  expect(await priceOn("2027-02-15")).toEqual({
    cents: 1200,
    updatedOn: "2026-12-21",
  });
});
