# Poniglif

A free website for collectors of English One Piece cards. You'll be able to track your collection, see what it's worth, and build decks.

The app is one TypeScript codebase that runs on Cloudflare Workers. The site and its API are a Next.js app, adapted for Workers with [OpenNext](https://opennext.js.org/cloudflare).

## Run it

You need Node.js 22.19 or later. You don't need a Cloudflare account to run or test the app on your machine.

```sh
npm install
npm run dev
```

Then open http://localhost:3000. The API is under `/api/v1`, and http://localhost:3000/api/v1/health shows whether it's up.

`npm run dev` uses Node.js, which reloads quickly. To see the app as Cloudflare runs it, use `npm run preview` and open http://localhost:8787.

`npm run build` makes the Workers build without starting it.

## The database

The app uses [Cloudflare D1](https://developers.cloudflare.com/d1/), a SQLite database. On your machine it's a local file, so you don't need a Cloudflare account. To create it and fill it with sample data, run:

```sh
npm run db:reset
```

Run the same command whenever you want a fresh start. It deletes everything in your local database first. If the app is running, stop it before you reset and start it again after.

The sample data is all made up: a few cards with several printings, one collector with a collection, and market sales dated over the last couple of months. The sales are dated from the day you reset, so reset again if they get old.

To look at the data, run a query from `apps/web`:

```sh
npx wrangler d1 execute DB --local --command "select * from printing"
```

To change the tables:

1. Edit `packages/db/src/schema.ts`.
2. Run `npm run db:generate -- --name what_changed`. It writes a new SQL migration in `packages/db/migrations`. Never edit a migration that's already merged.
3. Update `packages/db/sample-data.sql` if needed, then run `npm run db:reset`.

## Check your work

```sh
npm run check
```

This runs everything in the table below, plus the Workers build. It needs no Cloudflare account or keys.

On a pull request, GitHub runs only what the change can affect. App changes get everything. Changes to Markdown files, unit tests or lint settings skip the build and the browser tests, and changes to `docs/` or `.claude/` skip every check. `scripts/ci-scope.sh` holds those rules. After a merge, `main` gets the types, code style and unit tests, but not the build or the browser tests.

The browser tests need Chromium, which you install once with `npm run test:e2e:install`.

| Command                | What it does                                                              |
| ---------------------- | ------------------------------------------------------------------------- |
| `npm test`             | Runs the unit tests                                                       |
| `npm run test:e2e`     | Calls the API and opens the page in a browser, at desktop and phone sizes |
| `npm run typecheck`    | Checks the types                                                          |
| `npm run lint`         | Checks the code for mistakes                                              |
| `npm run format:check` | Checks the code style. `npm run format` fixes it                          |

`npm run test:e2e` tests the Workers build. If you run it by itself, run `npm run build` first each time you change the app.
