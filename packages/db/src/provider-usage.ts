import { and, eq, sql } from "drizzle-orm";
import type { Database } from "./index";
import { providerUsage } from "./schema";

type RequestToReserve = {
  provider: string;
  /** A UTC month, such as "2026-12". */
  month: string;
  /** The most requests we may send in that month. */
  limit: number;
};

/**
 * Counts a request before it's sent. Gives false, and counts nothing, if the
 * month's limit is reached. It's one step, so two jobs can't both take the last.
 */
export const reserveRequest = async (
  db: Database,
  { provider, month, limit }: RequestToReserve,
): Promise<boolean> => {
  if (limit < 1) return false;

  const reserved = await db
    .insert(providerUsage)
    .values({ provider, month, requests: 1 })
    .onConflictDoUpdate({
      target: [providerUsage.provider, providerUsage.month],
      set: { requests: sql`${providerUsage.requests} + 1` },
      setWhere: sql`${providerUsage.requests} < ${limit}`,
    })
    .returning({ requests: providerUsage.requests });
  return reserved.length > 0;
};

/** How many requests were reserved in a month so far. */
export const countRequests = async (
  db: Database,
  { provider, month }: Omit<RequestToReserve, "limit">,
): Promise<number> => {
  const [usage] = await db
    .select({ requests: providerUsage.requests })
    .from(providerUsage)
    .where(
      and(eq(providerUsage.provider, provider), eq(providerUsage.month, month)),
    );
  return usage?.requests ?? 0;
};
