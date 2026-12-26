import type { BackupDatabase, Statement } from "./platform";

/**
 * Sign-in sessions, emailed links and sign-in counters. The tables are in the
 * backup but their rows aren't, because a copy of them could let someone in.
 * After a restore, everyone signs in again.
 */
export const EMPTY_IN_BACKUP = ["session", "verification", "rate_limit"];

/**
 * Large tables that hold nothing private and rarely lose rows, so they're read
 * a page at a time. A table comes before the ones it refers to: a row added
 * meanwhile then always finds what it refers to.
 */
const READ_IN_PAGES = ["market_sale", "printing", "card", "card_set"];

const PAGE_SIZE = 5_000;

type SchemaItem = { type: string; name: string; sql: string };
type Column = { table: string; name: string };
type Row = { position: number; line: string };

/** How many rows of each table are in the backup. */
export type RowCounts = Record<string, number>;

const quoteName = (name: string) => `"${name.replaceAll('"', '""')}"`;
const quoteText = (text: string) => `'${text.replaceAll("'", "''")}'`;

/**
 * SQLite writes the value itself, so nothing about it changes on the way. Its
 * `quote` stops at a zero character, so text with one is written as bytes.
 */
const writeValue = (column: string) =>
  `case when typeof(${column}) = 'text' and instr(${column}, char(0)) > 0 then 'cast(x''' || hex(${column}) || ''' as text)' else quote(${column}) end`;

const selectRows = (table: string, columns: string[]) => {
  const names = columns.map(quoteName);
  const start = `INSERT INTO ${quoteName(table)} (${names.join(",")}) VALUES (`;
  const values = names.map(writeValue).join(` || ',' || `);
  return `select rowid as position, ${quoteText(start)} || ${values} || ');' as line from ${quoteName(table)}`;
};

const readSchema = async (db: BackupDatabase) => {
  // Names that start with sqlite_ or _cf_ belong to SQLite and Cloudflare.
  const isOurs = `m.name not like 'sqlite\\_%' escape '\\' and m.name not like '\\_cf\\_%' escape '\\'`;
  const { results: items } = await db
    .prepare(
      `select m.type, m.name, m.sql from sqlite_master m where m.sql is not null and ${isOurs} order by m.rowid`,
    )
    .all<SchemaItem>();
  const { results: columns } = await db
    .prepare(
      `select m.name as "table", c.name as name from sqlite_master m join pragma_table_info(m.name) c where m.type = 'table' and ${isOurs} order by m.rowid, c.cid`,
    )
    .all<Column>();

  const isTable = (item: SchemaItem) => item.type === "table";
  return {
    tables: items.filter(isTable).map(({ name, sql }) => ({
      name,
      sql,
      columns: columns.filter((c) => c.table === name).map((c) => c.name),
    })),
    others: items.filter((item) => !isTable(item)),
  };
};

/**
 * Writes the whole database as SQL that fills an empty one, and adds up the
 * rows in `counts`.
 */
export async function* dumpDatabase(
  db: BackupDatabase,
  counts: RowCounts,
  pageSize = PAGE_SIZE,
): AsyncGenerator<string> {
  const { tables, others } = await readSchema(db);
  const lines = (rows: Row[]) => rows.map(({ line }) => `${line}\n`).join("");

  yield "PRAGMA defer_foreign_keys=TRUE;\n";
  for (const { name, sql } of tables) {
    counts[name] = 0;
    yield `${sql};\n`;
  }

  // Read in one step, so someone's purchases and sales always match. This is
  // also where a new table ends up until someone decides otherwise.
  const together = tables.filter(
    ({ name }) =>
      !EMPTY_IN_BACKUP.includes(name) && !READ_IN_PAGES.includes(name),
  );
  const statements: Statement[] = together.map(({ name, columns }) =>
    db.prepare(selectRows(name, columns)),
  );
  const results = statements.length > 0 ? await db.batch<Row>(statements) : [];
  for (const [index, { name }] of together.entries()) {
    const rows = results[index]!.results;
    counts[name] = rows.length;
    yield lines(rows);
  }

  for (const paged of READ_IN_PAGES) {
    const table = tables.find(({ name }) => name === paged);
    if (!table) continue;
    const page = db.prepare(
      `${selectRows(table.name, table.columns)} where rowid > ? order by rowid limit ${pageSize}`,
    );
    let rows: Row[] = [];
    let position = 0;
    do {
      ({ results: rows } = await page.bind(position).all<Row>());
      counts[table.name]! += rows.length;
      position = rows.at(-1)?.position ?? position;
      yield lines(rows);
    } while (rows.length === pageSize);
  }

  // Last, because indexes are quicker to build once and triggers would fire.
  for (const { sql } of others) yield `${sql};\n`;
}
