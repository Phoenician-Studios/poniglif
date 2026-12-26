import type { SetAsideReason } from "@poniglif/core";
import { type SQL, sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  unique,
} from "drizzle-orm/sqlite-core";

/*
 * Money is whole cents in US dollars. Dates people enter are plain dates, such
 * as "2026-12-24". Times we record are UTC.
 *
 * SQLite can't change a check without rebuilding the table, so checks are only
 * for rules that will never change.
 */

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const recordedAt = (name: string) =>
  integer(name, { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`);

/** SQLite would otherwise accept fractions and text in a number column. */
const wholeNumber = (column: AnySQLiteColumn, minimum: 0 | 1): SQL =>
  sql`typeof(${column}) = 'integer' and ${column} >= ${sql.raw(String(minimum))}`;

/** `is` also refuses text that isn't a date, where `=` would let it through. */
const plainDate = (column: AnySQLiteColumn): SQL =>
  sql`${column} is date(${column})`;

/*
 * Better Auth reads and writes the next five tables, so they have the columns
 * it expects.
 */

export const user = sqliteTable("user", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" })
    .notNull()
    .default(false),
  image: text("image"),
  createdAt: recordedAt("created_at"),
  updatedAt: recordedAt("updated_at").$onUpdate(() => new Date()),
});

export const session = sqliteTable(
  "session",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    /** Always empty. We don't keep where or how someone signed in. */
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: recordedAt("created_at"),
    updatedAt: recordedAt("updated_at").$onUpdate(() => new Date()),
  },
  (table) => [index("session_user").on(table.userId)],
);

/** One way to sign in. A collector can have a password, Google or both. */
export const account = sqliteTable(
  "account",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    providerId: text("provider_id").notNull(),
    accountId: text("account_id").notNull(),
    /** Hashed. */
    password: text("password"),
    /** Always empty. We only need Google to say who someone is. */
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", {
      mode: "timestamp_ms",
    }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", {
      mode: "timestamp_ms",
    }),
    scope: text("scope"),
    createdAt: recordedAt("created_at"),
    updatedAt: recordedAt("updated_at").$onUpdate(() => new Date()),
  },
  (table) => [
    index("account_user").on(table.userId),
    unique("account_provider_account").on(table.providerId, table.accountId),
  ],
);

/** Links we emailed that haven't been used, and Google sign-ins under way. */
export const verification = sqliteTable(
  "verification",
  {
    id: id(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: recordedAt("created_at"),
    updatedAt: recordedAt("updated_at").$onUpdate(() => new Date()),
  },
  (table) => [index("verification_identifier").on(table.identifier)],
);

/** Recent tries to sign in, sign up or get an email, by IP address. */
export const rateLimit = sqliteTable("rate_limit", {
  id: id(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: integer("last_request").notNull(),
});

/**
 * Accounts deleted in the last weeks, so a restored backup can delete them
 * again. A trigger adds them, however an account gets deleted. The id is random
 * and says nothing about the person.
 */
export const deletedAccount = sqliteTable("deleted_account", {
  userId: text("user_id").primaryKey(),
  deletedAt: recordedAt("deleted_at"),
});

export const cardSet = sqliteTable(
  "card_set",
  {
    code: text("code").primaryKey(),
    name: text("name").notNull(),
    releasedOn: text("released_on"),
    /** What the card provider calls it. Empty for the sample sets. */
    provider: text("provider"),
    providerId: text("provider_id"),
    /** When all its printings were last loaded from the provider. */
    loadedAt: integer("loaded_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    check("card_set_released_on", plainDate(table.releasedOn)),
    unique("card_set_provider_id").on(table.provider, table.providerId),
  ],
);

/**
 * One row per card number. Its versions, such as parallels, are printings. The
 * type is unknown until the details that decks need are loaded. A detail that a
 * card doesn't have is empty, not zero.
 */
export const card = sqliteTable("card", {
  number: text("number").primaryKey(),
  name: text("name").notNull(),
  type: text("type", {
    enum: ["leader", "character", "event", "stage", "don", "unknown"],
  }).notNull(),
  colors: text("colors", { mode: "json" }).$type<string[]>().notNull(),
  cost: integer("cost"),
  power: integer("power"),
  counter: integer("counter"),
  attribute: text("attribute"),
  traits: text("traits", { mode: "json" }).$type<string[]>().notNull(),
  effect: text("effect"),
  blockNumber: integer("block_number"),
});

export const printing = sqliteTable(
  "printing",
  {
    id: id(),
    cardNumber: text("card_number")
      .notNull()
      .references(() => card.number),
    // A reprint can be in a different set from the one in its card number.
    setCode: text("set_code")
      .notNull()
      .references(() => cardSet.code),
    rarity: text("rarity").notNull(),
    variant: text("variant").notNull(),
    language: text("language").notNull(),
    /** The picture's address, once we may show it. */
    imageRef: text("image_ref"),
    /** The provider's link to a picture. Pages don't use it. */
    imageLink: text("image_link"),
    provider: text("provider").notNull(),
    providerId: text("provider_id").notNull(),
    /** The last load that had it. */
    seenAt: integer("seen_at", { mode: "timestamp_ms" }),
    /** When the provider stopped listing it. It stays in people's collections. */
    hiddenAt: integer("hidden_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    unique("printing_provider_id").on(table.provider, table.providerId),
    index("printing_card_number").on(table.cardNumber),
    index("printing_set_code").on(table.setCode),
  ],
);

/** Best first. Raw cards only, because stage one leaves out graded ones. */
export const CARD_CONDITIONS = [
  "near_mint",
  "lightly_played",
  "moderately_played",
  "heavily_played",
  "damaged",
] as const;

export type CardCondition = (typeof CARD_CONDITIONS)[number];

/** A holding is the sum of a collector's purchases with copies remaining. */
export const purchase = sqliteTable(
  "purchase",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    printingId: text("printing_id")
      .notNull()
      .references(() => printing.id),
    quantity: integer("quantity").notNull(),
    remainingQuantity: integer("remaining_quantity").notNull(),
    /** Per copy. Empty means unknown, and 0 means a gift or a pull. */
    costCents: integer("cost_cents"),
    purchasedOn: text("purchased_on").notNull(),
    /** For the collector's own records. Prices don't use it. */
    condition: text("condition", { enum: CARD_CONDITIONS })
      .notNull()
      .default("near_mint"),
    createdAt: recordedAt("created_at"),
  },
  (table) => [
    check("purchase_quantity", wholeNumber(table.quantity, 1)),
    check(
      "purchase_remaining_quantity",
      sql`${wholeNumber(table.remainingQuantity, 0)} and ${table.remainingQuantity} <= ${table.quantity}`,
    ),
    check(
      "purchase_cost_cents",
      sql`${table.costCents} is null or (${wholeNumber(table.costCents, 0)})`,
    ),
    check("purchase_purchased_on", plainDate(table.purchasedOn)),
    index("purchase_user_printing").on(table.userId, table.printingId),
  ],
);

/** A CSV file a collector imported, so importing it again gets a warning. */
export const importBatch = sqliteTable(
  "import_batch",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The SHA-256 of the file. The file and its name aren't kept. */
    fingerprint: text("fingerprint").notNull(),
    importedRows: integer("imported_rows").notNull(),
    /** Rows that didn't match exactly one printing, or had a mistake. */
    unmatchedRows: integer("unmatched_rows").notNull(),
    /** Rows we don't track, such as other games and graded cards. */
    skippedRows: integer("skipped_rows").notNull(),
    createdAt: recordedAt("created_at"),
  },
  (table) => [
    index("import_batch_user_fingerprint").on(table.userId, table.fingerprint),
  ],
);

export const disposal = sqliteTable(
  "disposal",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    printingId: text("printing_id")
      .notNull()
      .references(() => printing.id),
    quantity: integer("quantity").notNull(),
    /** Per copy. */
    priceCents: integer("price_cents").notNull(),
    /** For the whole disposal, not per copy. */
    feeCents: integer("fee_cents").notNull().default(0),
    soldOn: text("sold_on").notNull(),
    createdAt: recordedAt("created_at"),
  },
  (table) => [
    check("disposal_quantity", wholeNumber(table.quantity, 1)),
    check("disposal_price_cents", wholeNumber(table.priceCents, 0)),
    check("disposal_fee_cents", wholeNumber(table.feeCents, 0)),
    check("disposal_sold_on", plainDate(table.soldOn)),
    index("disposal_user_printing").on(table.userId, table.printingId),
  ],
);

/** Which purchases the copies in a disposal came from. */
export const disposalAllocation = sqliteTable(
  "disposal_allocation",
  {
    disposalId: text("disposal_id")
      .notNull()
      .references(() => disposal.id, { onDelete: "cascade" }),
    // No cascade, so a purchase can't be deleted once copies of it are sold.
    purchaseId: text("purchase_id")
      .notNull()
      .references(() => purchase.id),
    quantity: integer("quantity").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.disposalId, table.purchaseId] }),
    check("disposal_allocation_quantity", wholeNumber(table.quantity, 1)),
    index("disposal_allocation_purchase").on(table.purchaseId),
  ],
);

/** A sale on a marketplace, used to work out prices. Not a collector's own. */
export const marketSale = sqliteTable(
  "market_sale",
  {
    id: id(),
    printingId: text("printing_id")
      .notNull()
      .references(() => printing.id),
    /** For one copy, without shipping. */
    priceCents: integer("price_cents").notNull(),
    /** What the buyer paid for shipping. Empty when unknown. */
    shippingCents: integer("shipping_cents"),
    soldOn: text("sold_on").notNull(),
    title: text("title").notNull(),
    provider: text("provider").notNull(),
    providerId: text("provider_id").notNull(),
  },
  (table) => [
    unique("market_sale_provider_id").on(table.provider, table.providerId),
    check("market_sale_price_cents", wholeNumber(table.priceCents, 0)),
    check("market_sale_sold_on", plainDate(table.soldOn)),
    index("market_sale_printing_sold_on").on(table.printingId, table.soldOn),
  ],
);

export const deck = sqliteTable(
  "deck",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Empty until the collector picks one. */
    leaderNumber: text("leader_number").references(() => card.number),
    format: text("format", { enum: ["standard", "extra"] })
      .notNull()
      .default("standard"),
    createdAt: recordedAt("created_at"),
    updatedAt: recordedAt("updated_at").$onUpdate(() => new Date()),
  },
  (table) => [index("deck_user").on(table.userId)],
);

/** By card number, because any printing of a card can be played. */
export const deckCard = sqliteTable(
  "deck_card",
  {
    deckId: text("deck_id")
      .notNull()
      .references(() => deck.id, { onDelete: "cascade" }),
    cardNumber: text("card_number")
      .notNull()
      .references(() => card.number),
    quantity: integer("quantity").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.deckId, table.cardNumber] }),
    check("deck_card_quantity", wholeNumber(table.quantity, 1)),
  ],
);

/*
 * The official deck rules. packages/db/deck-rules.json holds them, and loading
 * it replaces every row in the next four tables. Card numbers don't point at
 * the catalog, because a rule can name a card that isn't loaded yet.
 */

const officialDates = {
  startsOn: text("starts_on").notNull(),
  /** The last day it applies. Empty until there's an end. */
  endsOn: text("ends_on"),
  source: text("source").notNull(),
};

/** One row, with the day someone last compared the rules with the official site. */
export const deckRulesCheck = sqliteTable(
  "deck_rules_check",
  { checkedOn: text("checked_on").primaryKey() },
  (table) => [check("deck_rules_check_checked_on", plainDate(table.checkedOn))],
);

export const formatRule = sqliteTable(
  "format_rule",
  {
    id: integer("id").primaryKey(),
    format: text("format", { enum: ["standard", "extra"] }).notNull(),
    /** Empty means every block. */
    lowestBlock: integer("lowest_block"),
    ...officialDates,
  },
  (table) => [
    check("format_rule_starts_on", plainDate(table.startsOn)),
    check("format_rule_ends_on", plainDate(table.endsOn)),
  ],
);

export const cardRestriction = sqliteTable(
  "card_restriction",
  {
    id: integer("id").primaryKey(),
    kind: text("kind", {
      enum: ["banned", "limited", "banned-pair"],
    }).notNull(),
    cardNumber: text("card_number").notNull(),
    /** Only for a banned pair. */
    otherCardNumber: text("other_card_number"),
    /** Only for a limited card. */
    copies: integer("copies"),
    ...officialDates,
  },
  (table) => [
    check("card_restriction_starts_on", plainDate(table.startsOn)),
    check("card_restriction_ends_on", plainDate(table.endsOn)),
  ],
);

/** Cards that change the deck rules, and cards whose block number changed. */
export const cardDeckRule = sqliteTable(
  "card_deck_rule",
  {
    id: integer("id").primaryKey(),
    kind: text("kind", {
      enum: [
        "any-copies",
        "block",
        "every-format",
        "highest-cost",
        "only-trait",
      ],
    }).notNull(),
    cardNumber: text("card_number").notNull(),
    block: integer("block"),
    cost: integer("cost"),
    /** With a cost, the type of card it's for. Empty means every type. */
    cardType: text("card_type", {
      enum: ["leader", "character", "event", "stage", "don"],
    }),
    trait: text("trait"),
    ...officialDates,
  },
  (table) => [
    check("card_deck_rule_starts_on", plainDate(table.startsOn)),
    check("card_deck_rule_ends_on", plainDate(table.endsOn)),
  ],
);

/** Each time a background job ran. The latest row of each job is kept. */
export const jobRun = sqliteTable(
  "job_run",
  {
    id: id(),
    job: text("job").notNull(),
    status: text("status", { enum: ["running", "succeeded", "failed"] })
      .notNull()
      .default("running"),
    startedAt: recordedAt("started_at"),
    /** Empty while it runs. */
    finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
    /** Only the type, because an error's message can hold private details. */
    errorType: text("error_type"),
    /** What it did, such as how many cards it saved. */
    details: text("details", { mode: "json" })
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
  },
  (table) => [
    index("job_run_job_status").on(table.job, table.status, table.startedAt),
  ],
);

/** Requests sent to each data provider, so we stay within what we pay for. */
export const providerUsage = sqliteTable(
  "provider_usage",
  {
    provider: text("provider").notNull(),
    /** A UTC month, such as "2026-12". */
    month: text("month").notNull(),
    requests: integer("requests").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.month] }),
    check("provider_usage_requests", wholeNumber(table.requests, 0)),
  ],
);

/** Cards the catalog load took from a provider, which can have a daily limit. */
export const catalogUsage = sqliteTable(
  "catalog_usage",
  {
    provider: text("provider").notNull(),
    /** A UTC day, such as "2026-12-26". */
    day: text("day").notNull(),
    cards: integer("cards").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.day] }),
    check("catalog_usage_day", plainDate(table.day)),
    check("catalog_usage_cards", wholeNumber(table.cards, 0)),
  ],
);

/**
 * Sales that could be of one of our printings, but we can't tell which. They
 * never count in a price. A person can look here for titles we should know.
 */
export const unmatchedSale = sqliteTable(
  "unmatched_sale",
  {
    id: id(),
    /** The card the sale was found for, which may not be the one sold. */
    cardNumber: text("card_number")
      .notNull()
      .references(() => card.number),
    reason: text("reason").$type<SetAsideReason>().notNull(),
    priceCents: integer("price_cents").notNull(),
    shippingCents: integer("shipping_cents"),
    soldOn: text("sold_on").notNull(),
    title: text("title").notNull(),
    provider: text("provider").notNull(),
    providerId: text("provider_id").notNull(),
  },
  (table) => [
    unique("unmatched_sale_provider_id").on(table.provider, table.providerId),
    index("unmatched_sale_card_number").on(table.cardNumber),
    index("unmatched_sale_sold_on").on(table.soldOn),
  ],
);

/**
 * Roughly what each printing sells for, from another source than its sales. It
 * only helps to match sales, and is never shown as a price.
 */
export const referencePrice = sqliteTable(
  "reference_price",
  {
    printingId: text("printing_id")
      .primaryKey()
      .references(() => printing.id),
    /** Empty when the provider has no price for it. */
    priceCents: integer("price_cents"),
    checkedOn: text("checked_on").notNull(),
  },
  (table) => [
    check(
      "reference_price_price_cents",
      sql`${table.priceCents} is null or (${wholeNumber(table.priceCents, 0)})`,
    ),
    check("reference_price_checked_on", plainDate(table.checkedOn)),
  ],
);

/**
 * The last day a card's sales were gathered without a problem. Its prices are
 * worked out for this day, so they stay the same while a provider is down.
 */
export const salesCheck = sqliteTable(
  "sales_check",
  {
    cardNumber: text("card_number")
      .primaryKey()
      .references(() => card.number),
    checkedOn: text("checked_on").notNull(),
    /**
     * The days whose sales we haven't all read yet, because there were too many
     * for one check. Both are empty when nothing is missing.
     */
    missingFrom: text("missing_from"),
    missingTo: text("missing_to"),
  },
  (table) => [
    check("sales_check_checked_on", plainDate(table.checkedOn)),
    check(
      "sales_check_missing",
      sql`(${table.missingFrom} is null and ${table.missingTo} is null) or (${table.missingFrom} <= ${table.missingTo})`,
    ),
    index("sales_check_checked_on").on(table.checkedOn),
  ],
);
