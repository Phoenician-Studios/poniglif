import { type AnyD1Database, drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export * from "./collection";
export * from "./catalog";
export * from "./catalog-load";
export * from "./collection";
export * from "./deck-rules";
export * from "./jobs";
export * from "./market-sales";
export * from "./provider-usage";
export * from "./sales-check";
export * from "./schema";

/** Wraps a Cloudflare D1 binding in typed queries. */
export const createDb = (binding: AnyD1Database) =>
  drizzle(binding, { schema });

export type Database = ReturnType<typeof createDb>;
