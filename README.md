# Poniglif

A free website for collectors of English One Piece cards. You'll be able to track your collection, see what it's worth, and build decks.

The app is one TypeScript codebase that runs on Cloudflare Workers. The site and its API are a Next.js app, adapted for Workers with [OpenNext](https://opennext.js.org/cloudflare).

## Run it

You need Node.js 22.19 or later. You don't need a Cloudflare account to run or test the app on your machine.

```sh
npm install
npm run db:reset
npm run dev
```

`npm run db:reset` creates a local database with sample cards. [The database](#the-database) says more.

Then open http://localhost:3000. The API is under `/api/v1`:

- `/api/v1/health` shows whether it's up.
- `/api/v1/printings?q=tobin` searches the catalog by card number or part of a name, like the Search page does. Every printing of a card is listed separately, 60 at a time. Add `&page=2` for the next ones.
- `/api/v1/printings/tobin-regular` gives one printing with its price, its sales and its price on each of the last 90 days.
- `/api/v1/collection` lists the cards you own once you're signed in, with their cost, value and gain, 60 at a time, and your total value and profit. Add `?sort=gain`, `newest` or `name` for another order, and `page=2` for the next ones.
- `/api/v1/purchases` lists your own purchases once you're signed in, and adds one with `POST`. `/api/v1/purchases/<id>` reads, replaces (`PUT`) or removes (`DELETE`) one. Send JSON.
- `/api/v1/disposals` does the same for your sales. Each one says which purchases its copies came from, and its profit. `?printingId=tobin-regular` lists one printing's sales.
- `/api/v1/imports/preview` finds the card for each row of a file, and `/api/v1/imports` saves the rows. Both take `POST`.

`npm run dev` uses Node.js, which reloads quickly. To see the app as Cloudflare runs it, use `npm run preview` and open http://localhost:8787.

`npm run build` makes the Workers build without starting it.

## Pages and shared pieces

Pages with the menu go in `apps/web/app/(site)`. They get the page frame, the "something went wrong" message and "page not found" without any extra code. For the loading message, copy `collection/loading.tsx` into the page's folder. Search leaves it out, so that it works without JavaScript.

- `apps/web/app/globals.css` holds every color, font and size of the page frame. Change a color there and it changes everywhere.
- `apps/web/components` holds the shared pieces: the menu, buttons, page headings, and the messages for loading, nothing here yet and something went wrong. Each page gives the messages its own words.
- `CardTile` shows one printing of a card. Give it a quantity or a price and it shows them too. It links to the card's page.
- `Sheet` is the pop-up for a short task. It sits in the middle of the screen, and at the bottom on phones. `Modal` is the plain layer under it, for pop-ups that fill the screen.
- `CardFrame` is the layout of every page about one card: the back button, the picture and the white box beside it.
- Link to other pages with `AppLink` or `ButtonLink`, so the stripes play between pages.

To see each message, open http://localhost:3000/examples. The test site has that page too, but the public site won't. `SHOW_EXAMPLES` in `apps/web/wrangler.jsonc` controls it.

## Accounts

People sign in with an email and password, or with Google. [Better Auth](https://better-auth.com) does the work, and `apps/web/server/auth.ts` holds every rule about it.

On your machine, sign-up works without any keys. No email is sent. To read the emails for an address, open http://localhost:3000/local-emails?to=mika@example.com (or port 8787 with `npm run preview`) and follow the link there. The bot check always passes.

"Continue with Google" shows once its keys exist. To try it, copy `apps/web/.dev.vars.example` to `apps/web/.dev.vars` and fill it in. Git ignores that file.

### Private data

Each collector's purchases, sales and decks are private. In a page, `requireCollector("/this-page")` sends visitors to sign in. In an API route, `getCollector()` gives nothing when nobody is signed in. Both give you `collection`, which only reaches that collector's rows. The lint check stops pages, routes and jobs from using the private tables in any other way.

### Settings and keys

The test site and the public site need these. Those marked secret are [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/), never in this repository.

| Name                                       | What it is                                                                        | Where             |
| ------------------------------------------ | --------------------------------------------------------------------------------- | ----------------- |
| `APP_URL`                                  | The site's address, used in emails                                                | Set by the deploy |
| `AUTH_SECRET`                              | At least 32 random characters. Changing it signs everyone out                     | Secret            |
| `TURNSTILE_SITE_KEY`                       | The public half of the bot check                                                  | `wrangler.jsonc`  |
| `TURNSTILE_SECRET_KEY`                     | The private half                                                                  | Secret            |
| `EMAIL_FROM`                               | The address emails come from                                                      | `wrangler.jsonc`  |
| `PLUNK_SECRET_KEY`                         | Sends the emails with [Plunk](https://www.useplunk.com). Without it, none is sent | Secret            |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in. Without them, its button is hidden                                | Secret            |

To use another email service, replace `apps/web/server/email/plunk.ts` and its settings.

## Purchases

A purchase holds a number of copies, the cost of each copy, a date and a condition. The cost is in whole cents and includes shipping and tax. Zero means the card was free, and `null` means the collector doesn't know. `apps/web/server/purchase-rules.ts` holds these rules, and both the forms and the API use them.

What someone holds isn't stored. `holdingOf` in `packages/core` adds it up from their purchases, less the copies they sold. If one of those costs is unknown, so is the total.

Copies that were already sold stay put: a purchase can't get fewer copies than were sold from it, move to a day after its first sale, or be removed. The database checks this in the same step as the change, so two changes at once can't get around it.

## Sales and profit

The code calls a collector's own sale a disposal, because "sale" already means one on the market that sets a price. It holds a number of copies, the price of each copy, the total fees and a date. `apps/web/server/sale-rules.ts` holds these rules, and both the form and the API use them.

The oldest copies are sold first, unless the collector picks another purchase to start with. Then the rest come from the oldest. A sale that changes keeps its copies, unless the number or that pick changes. The copies a sale took are stored with it, so adding an older purchase later doesn't change past profit. Nobody can sell more copies than they own, or sell a copy before they bought it. The database checks this in the same step as the change.

`packages/core/src/profit.ts` works out profit:

- Realized profit is what the sale brought in, less its fees and the cost of the copies sold.
- Unrealized profit is the Current Price less the cost, for copies still owned.
- Copies without a cost or a Current Price are left out and counted. If only some of a sale's copies have no cost, the fees are split evenly per copy and only those copies are left out.

## Importing a file

At `/collection/import`, a collector chooses a CSV file, checks what we found in it, and then saves it. Until then nothing is saved.

- The browser reads the file, in `apps/web/components/import/read-file.ts`. It takes our template, a Collectr export, or any list with similar column names. The file itself never leaves the browser. It can be 5 MB, with 2,000 One Piece cards.
- The server finds the cards, in `apps/web/server/import-rules.ts`. A row must match exactly one printing. If it doesn't, the collector sees why, and we never pick one for them.
- Cards from other games, graded cards and cards that aren't in English are skipped and counted.
- An empty cost is saved as unknown. So is a zero from Collectr, which may only mean that nobody entered one. In our template, zero means free.
- A row without a date gets the day of the import.
- `import_batch` keeps a fingerprint of each imported file, so importing it again shows a warning first. All rows are saved together, or none.

Collectr doesn't publish its format. The column names come from other tools that read it, so check them when you get a real export.

## My collection

`apps/web/server/collection-details.ts` loads everything a collector owns, with prices, for both the page and the API. A card's value is its Current Price times the copies owned, and its gain is the value minus the cost. A card with no price or an unknown cost has no gain, and comes last when sorting by it. A card without a Current Price isn't part of the total.

The order and the page are in the address, so they survive a reload and work without JavaScript. "Newest" goes by when copies were added to the site, not by their purchase date.

## Decks

A collector builds a deck at `/decks`: a Leader and up to 50 cards. Decks are saved by card number, because any printing of a card can be played. They can be saved unfinished, and they can break the game's rules. The builder checks the deck against [the official rules](#the-official-deck-rules) after every change, lists everything that's wrong with a button to fix it, and stops at 4 copies unless the card allows more. The server only refuses more than 50 cards, unknown cards, and cards of a type that can't go there.

Changes count once the collector presses "Save deck". Until then the browser keeps them, so a reload or the back button doesn't lose them. If the deck was saved somewhere else in the meantime, the kept changes are dropped.

- `packages/core/src/deck.ts` has the types that everything about decks shares, and `deck-summary.ts` counts cards by play cost, color and type.
- `collection.decks` reads and changes the signed-in collector's decks, and no one else's.
- `/api/v1/decks` does everything the pages do. `PUT /api/v1/decks/{id}` replaces the whole deck, `PATCH` only renames it, and `POST /api/v1/decks/{id}/copies` copies it.
- `GET /api/v1/decks/{id}/check` compares a saved deck with the official rules. `verdict` is `ready`, `draft`, `not-legal`, or `unchecked` when nothing is wrong but a detail is missing, such as a block number. Only `ready` means that a deck can be played.
- `/api/v1/cards` finds cards for a deck, one per card number. `/api/v1/printings` lists every printing instead. With `owned=true`, `/api/v1/cards` only finds cards that the signed-in collector owns.

### Owned and missing cards

The builder compares the deck with the collection, also before it's saved. Every printing of a card counts as owned, and sold copies don't. Each deck is compared with the whole collection, so one owned copy counts for every deck that uses the card. That's our assumption for now.

A missing copy costs what the cheapest printing with a Current Price costs. Copies of cards without a price are left out of the total and counted next to it.

- `packages/core/src/missing-cards.ts` works out what a deck needs, for the builder and the API.
- `GET /api/v1/decks/{id}/missing-cards` gives the missing cards of a saved deck and their cost.
- `GET /api/v1/collection/cards?number=TS01-001,TS01-002` gives the copies owned and the price of up to 100 cards. The builder uses it for cards that didn't come with the page, and again when someone returns to the tab.

### Suggested decks

`/decks/generate` suggests a legal deck for a Leader. A collector picks a play style, and whether it can use only cards they own or others too, up to a budget. Nothing is saved until they press "Save and edit". The choices are in the address, so the same address gives the same deck, as long as the cards, prices, rules and collection stay the same. "Try another" adds a number to it.

There's no AI in it. `packages/core/src/deck-suggestion.ts` fills the deck one copy at a time, each time with the copy that has the most points. Copies get points for a play cost that the style still wants, for being owned, for a trait of the Leader, for their counter, and for a card that's in the deck already. Two tables at the top of that file hold the points and the play costs of each style. Change a number there to change the decks.

It uses the same rule check as the builder, and only gives decks that are `ready`. If there is a legal deck within the choices, it finds one. If not, it says what's missing. A card with a detail that we can't check, such as an unknown block number, is left out. So is a card without a price when there's a budget. A Leader without a price is allowed, and the page says that the total leaves it out.

`GET /api/v1/decks/suggestion?leader=TS01-001&style=fast&budget=60` does the same. Send its `deck` to `POST /api/v1/decks` to save it.

### Card details

Decks need more about a card than its name: its type, colors, cost, power, counter, attribute, traits, effect and block number. A new card starts with the type `unknown`, and the builder leaves it out until its details are loaded.

`saveCardDetails` in `packages/db/src/card-details.ts` loads them, from any source. It only changes cards that are already in the catalog, stores a detail that a card doesn't have as empty, and changes nothing when the same details are loaded again.

**No source of real details is chosen yet.** The card data providers we picked don't have them, so only the made-up sample cards work in the builder today. Whichever source is picked has to give all nine details above. Once it's there, compare 20 cards, with at least one of each type, against the official card list.

## Prices

`packages/core/src/price.ts` holds the price rule. The Current Price is the average of the last 30 days' sales, without the ones more than 50% away from the median. It's low data when fewer than three sales count, or when they're so far apart that the rule would leave out all of them.

Prices are worked out from the sales each time a page is opened, so nothing has to store them. They're worked out for the last day the card's sales were gathered, which the page shows as "Updated". If a provider is down, the price and its date stay as they were. Days are UTC days. If nothing sold in the last 30 days, the page shows the price from the day of the last sale, with its date.

A page lists the last 120 days of sales. That's enough for 90 days of price history, because the first of those days needs the 30 before it. A few days more are read but not listed, so the oldest sales are compared with the ones around them too.

## The database

The app uses [Cloudflare D1](https://developers.cloudflare.com/d1/), a SQLite database. On your machine it's a local file, so you don't need a Cloudflare account. To create it and fill it with sample data, run:

```sh
npm run db:reset
```

Run the same command whenever you want a fresh start. It deletes everything in your local database first. If the app is running, stop it before you reset and start it again after.

The sample data is all made up, and so are its pictures in `apps/web/public/sample-cards`. This repository is public, so never add real card art. There are a few cards with several printings, one collector with a collection, and market sales dated over the last couple of months. The sales are dated from the day you reset, so reset again if they get old.

To look at the data, run a query from `apps/web`:

```sh
npx wrangler d1 execute DB --local --command "select * from printing"
```

To change the tables:

1. Edit `packages/db/src/schema.ts`.
2. Run `npm run db:generate -- --name what_changed`. It writes a new SQL migration in `packages/db/migrations`. Never edit a migration that's already merged.
3. Update `packages/db/sample-data.sql` if needed, then run `npm run db:reset`.

### The official deck rules

`packages/db/deck-rules.json` holds what Bandai's official site says about decks: banned cards, limited cards, banned pairs, the block numbers each format allows, and cards with deck rules of their own. `checkDeck` in `packages/core` compares a deck with them. Every deploy loads the file into the database, and so does `npm run db:reset`.

To update it when Bandai changes something:

1. Read the [restriction list](https://en.onepiece-cardgame.com/rules/restriction/), the [block number updates](https://en.onepiece-cardgame.com/news/blockicon-card.html) and the [card list](https://en.onepiece-cardgame.com/cardlist/), for new cards that say "Under the rules of this game" or have block icon X. Only use the official English site.
2. Add an entry with the day it starts and a link to the notice. It has no effect before that day. When a rule ends, set `endsOn` to its last day instead of removing it.
3. Set `checkedOn` to today, even if nothing changed. Decks show this date.

`npm run db:reset` also adds a few made-up rules for the sample cards, from `sample-data.sql`, so that you can see what a banned card looks like.

Loading the file names every card number that isn't in the catalog. On a deploy that's a warning on the run, and it doesn't stop the deploy.

## Background jobs

`workers/jobs` is a second worker, for work that no visitor should wait for. It has no address. Cloudflare starts it on a schedule, and the schedule puts messages in a queue. The worker then takes them one at a time.

- A message is `{ "job": "a-name", ... }`. `src/jobs.ts` lists the jobs by name, and what starts at what time (UTC). The same times go in `wrangler.jsonc`.
- If a job throws, its message is tried again later, up to 8 times. It waits as long as a provider asks, or 30 seconds at first and then twice as long each time. After the last try, `giveUp` runs and the message moves to the dead-letter queue.
- Cloudflare can deliver a message twice, so doing the same one again must be harmless.
- `startJobRun` and `finishJobRun` in `packages/db` record each run in the `job_run` table, with the error's type but never its message.

To run it on your machine, use `npm run jobs`. It shares the database of `npm run dev`, and has its own local queue. Start a schedule by opening `http://localhost:8788/__scheduled?cron=`, followed by its time with `+` for each space.

### Daily sales

Every day at 06:15 UTC, `daily-sales` gathers what sold on eBay since the last time. The code is in `workers/jobs/src/sales`.

- Cards that someone owns are checked every day, and the rest once a week. If the day's requests run out first, the cards that waited longest go first the next day.
- `packages/core/src/sale-matching.ts` decides which printing a sale was of. Graded cards, lots and cards that aren't in English are left out. Many sellers call the regular card "Alt Art", so the title and the price both have to fit. The price is compared with a reference price from TCGplayer, which is never shown.
- A sale that doesn't fit exactly one printing goes to `unmatched_sale` with the reason, and is tried again at the next check. It never counts in a price.
- Each sale has the provider's id, so running the job again adds nothing twice. Shipping is stored next to the price and isn't part of it.
- A check reads at most 1,200 sales of a card. If there are more, or the day's requests run out, `sales_check` remembers which days are left for the next check.
- A card's sales and the date of its check are saved together. If anything fails, neither changes.
- The run is in `job_run` as `daily-sales`. It's marked as failed if any card couldn't be checked, or if the month's budget is used up.

These settings are in `workers/jobs/wrangler.jsonc`, except for the two keys, which are Worker secrets:

| Name                                | What it is                                                                                                                                             |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SALES_SOURCE`                      | `sample` makes up sales, for the made-up cards only. `compsapi` gets real ones, for the cards that came from TCGPriceAPI, and needs the settings below |
| `COMPSAPI_PLAN`, `TCGPRICEAPI_PLAN` | The plans we pay for, such as `growth` and `starter`. Without them, `free`                                                                             |
| `COMPSAPI_KEY`, `TCGPRICEAPI_KEY`   | The providers' keys                                                                                                                                    |

`packages/providers/src/plans.ts` holds what each plan costs and allows. The job spreads a plan's requests over the month and stops at its limit, and a test checks that the plans can't cost more than $100 a month together. Leave "auto upgrade" and "top up searches" off at CompsAPI, because those can cost more.

To try it on your machine, start `npm run jobs`, open `http://localhost:8788/__scheduled?cron=15+6+*+*+*`, and look at a sample card's page.

### Backups

`workers/backup` is a worker of its own, so the code that can read every backup does nothing else. Every night it copies the database to private storage, which keeps it for 30 days. It writes SQL that fills an empty database, and records the run in `job_run`.

Someone who deletes their account must stay deleted after a restore. A trigger keeps the ids of deleted accounts in `deleted_account`, and the worker copies them to the same storage every five minutes. `scripts/restore-database.mjs` uses that list.

A new table is in the backup without any extra work. If its rows could let someone in, such as tokens, add it to `EMPTY_IN_BACKUP` in `workers/backup/src/dump.ts`. If it can grow large and holds nothing private, add it to `READ_IN_PAGES`.

[Restore the database](docs/restore-the-database.md) has the steps.

The deploy key can update this worker but not create it, because Wrangler first looks for the bucket and the key can't read storage. The test site's worker was created once through Cloudflare's API with the same two bindings. Do the same before the first production deploy.

### When a job fails

Every day, `.github/workflows/check-jobs.yml` opens a GitHub issue if a job's last run failed or is late. To watch another job, add it to `JOBS` in `scripts/check-jobs.mjs`. The repository is public, so an issue only has the job's name, a time and the type of error.

### Data providers

Cards and sales come from outside providers. `packages/providers` holds one interface for each, `CatalogSource` and `SalesSource`, so a provider can be replaced without touching the jobs. `createAskProvider` sends the requests, checks the shape of the answers and turns a "too many requests" answer into an error that says how long to wait. Its errors never repeat an answer or a key.

`reserveRequest` in `packages/db` counts a request before it's sent, and says no once a provider's limit for the month is reached.

### Loading the catalog

The `load-catalog` job loads sets and their printings every night. It finds new sets by itself. A day's run takes the sets that were never loaded first, then the ones loaded longest ago, until it reaches `CATALOG_CARDS_PER_DAY`. So the first full load takes many days, and after that each set is checked again in turn.

- Each printing is found again by the provider's own id, so loading a set twice adds nothing, and a correction keeps everyone's collection.
- A big set can be more than a day's cards. The load then waits, and goes on with the next page after midnight UTC.
- If the provider fails, everything loaded so far stays, and the job tries the same page again later.
- A printing the provider no longer lists is hidden from search, but its page and collections keep it. If more than half of a set is gone, the load fails instead and hides nothing.
- Products without a card number, such as booster boxes, are left out and counted in `job_run`.
- The provider gives no card type, colors or other details for decks. A new card gets the type `unknown`, and the load never changes these details.

The settings are in `workers/jobs/wrangler.jsonc`:

| Setting                  | What it does                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------- |
| `CATALOG_SOURCE`         | `made-up` needs no key and loads one sample set. `tcgpriceapi` loads the real cards                |
| `CATALOG_CARDS_PER_DAY`  | How much of the provider's daily card limit the load may use. The price update needs the rest      |
| `TCGPRICEAPI_PLAN`       | The plan we pay for, as for prices. Both jobs count towards its monthly limit                      |
| `SHOW_PROVIDER_PICTURES` | `true` shows the provider's pictures. Keep it `false` until the provider has allowed it in writing |

`tcgpriceapi` also needs the secret `TCGPRICEAPI_KEY`. The free plan is only for personal use, so the site needs a paid one.

To try the load on your machine, run `npm run jobs` and open `http://localhost:8788/__scheduled?cron=15+3+*+*+*`. Then search for "TS10" on the site.

## The test site

Merging to `main` updates the database and deploys the private test site. `.github/workflows/deploy.yml` does it, then checks that someone outside the team can't open the site. Changes to docs or tests alone don't deploy. To deploy without a merge, run the "Deploy the test site" workflow on `main`.

The private infrastructure repository creates everything the deploy needs, so nothing is set up by hand here:

- the database, and the team sign-in in front of the site
- this repository's `staging` environment, which only `main` can use, with the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets
- the `STAGING_HOSTNAME` variable, which holds the site's address. Without it, every deploy is skipped.
- the `DEPLOY_JOBS` variable. The background jobs are deployed only when it's `true`.

The test site's database already has the sample data. Deploys never add or reset it.

### Logs

In Cloudflare, open the `poniglif-web-staging` worker and then its logs. Each request has a line with its time, page, status and request id. Errors have the same page and request id, with their type and where in the code they happened.

Emails, keys, error messages and everything after `?` in an address are left out, because they can hold private details. `packages/logging` does this for everything written to the console. It can't recognize a password inside plain text, so never log one. Cloudflare also adds the page's address to each line, without the part after `?`, so never put a secret in the path of an address.

## Check your work

```sh
npm run check
```

This runs everything in the table below, plus the Workers build. It needs no Cloudflare account or keys.

On a pull request, GitHub runs only what the change can affect. App changes get everything. Changes to Markdown files, unit tests or lint settings skip the build and the browser tests, and changes to `docs/` or `.claude/` skip every check. `scripts/ci-scope.sh` holds those rules. After a merge, `main` gets the types, code style and unit tests, but not the build or the browser tests.

The browser tests need Chromium, which you install once with `npm run test:e2e:install`.

| Command                | What it does                                                               |
| ---------------------- | -------------------------------------------------------------------------- |
| `npm test`             | Runs the unit tests                                                        |
| `npm run test:e2e`     | Calls the API and opens the pages in a browser, at desktop and phone sizes |
| `npm run typecheck`    | Checks the types                                                           |
| `npm run lint`         | Checks the code for mistakes                                               |
| `npm run format:check` | Checks the code style. `npm run format` fixes it                           |

`npm run test:e2e` tests the Workers build, with its own copy of the sample data, so your local database stays as it is. If you run it by itself, run `npm run build` first each time you change the app.
