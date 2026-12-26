import { sql } from "drizzle-orm";

/** One JSON value, because D1 takes at most 100 values per statement. */
export const inList = (values: string[]) =>
  sql`(select value from json_each(${JSON.stringify(values)}))`;
