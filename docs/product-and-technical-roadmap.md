# One Piece: Product and Technical Roadmap

Status: proposed, for team review. Written December 24, 2026, and last updated December 26, 2026 with what's been decided and built since.

This plan covers stage one: everything needed to reach a private test in late March 2027, and the fast-follow work right after it. Work items are the `OP-` tickets in Jira, and Jira stays the place where ticket status lives. The designs were chosen on December 24, 2026, and are on the One Piece Designs page in the team's Confluence space.

## 1. Summary

We're building a free website, for phones and computers, where a collector of English One Piece cards can:

- find any card and tell its parallels apart
- record what they own and what they paid
- see a daily Current Price, the sales behind it, and their profit or loss
- build legal decks and see which cards they still need

It will be one TypeScript codebase running on Cloudflare: a Next.js site, a separate worker for daily jobs, a D1 database and R2 file storage. Sign-in is Google plus email and password, using Better Auth with our own database.

Running it should cost about $5 a month, plus about $37 a month for card and sales data to start, capped at $100. The data comes from two providers chosen in OP-24: CompsAPI for eBay sales, and TCGPriceAPI for the card list, images and a reference price. The data is still the biggest unknown. We have to match each sale to the right parallel ourselves, and neither provider has confirmed in writing that we may show its data.

## 2. Scope

**In stage one**

- Accounts, including account recovery and deletion
- Card catalog and search
- Purchases, Holdings, Disposals and CSV import
- Daily eBay sales, Current Price and sale history
- Profit and loss
- Deck building, as a fast-follow once the private test starts: create, edit, check against the rules, compare with my collection

**Not in stage one**

- Social feed, tournaments, marketplace, price alerts
- Graded cards, Japanese cards, camera scanning
- Phone apps
- A public launch

**Decided**

| Question | Decision |
| --- | --- |
| Sign-in (OP-2) | Google, and email with password |
| Hosting, database, sign-in data, files (OP-25) | Cloudflare, in a separate account for this app |
| Domain (OP-35) | Chosen and bought |
| Email service (OP-33, OP-35) | Plunk |
| Cloudflare setup | Written as code with OpenTofu, in a separate private repository |
| Stack | Similar to the team's existing Cloudflare apps |
| Tickets | Full-stack. One ticket covers a feature's data, API and screen |
| Deck building (OP-1) | In scope, as a fast-follow once the private test starts |
| Language and condition | English, raw cards only. Each Printing still stores a language |
| Data budget | At most $100 a month during the private test |
| Card and sales data (OP-24) | CompsAPI for eBay sales. TCGPriceAPI for the card list, images and a reference price |

## 3. Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Language | TypeScript 5.9, strict mode | Set by OP-8. One language front to back |
| Web framework | Next.js 16 (App Router) and React 19 | Same as the team's other apps. Server-rendered card pages load fast on phones |
| Running Next.js on Cloudflare | OpenNext adapter (`@opennextjs/cloudflare`) | Already proven in the team's other apps. See the note below |
| Styling | Tailwind CSS 4, with design tokens as CSS variables | Changing a main color means editing one place (OP-20) |
| Hosting | Cloudflare Workers | One account and one bill |
| Database | Cloudflare D1 (SQLite) | Included in the $5 plan, with 30 days of point-in-time restore |
| Database access | Drizzle ORM and drizzle-kit | Typed queries, and migrations committed as SQL |
| Sign-in | Better Auth, storing users and sessions in D1 | Supports Google and passwords. No outside sign-in service |
| Bot protection | Cloudflare Turnstile | On sign-up, sign-in and password reset |
| Files | Cloudflare R2, private buckets | Card images if we may store them, and backups |
| Daily jobs | Cron Triggers and Queues, in their own worker | A slow or failing import can't slow the site down |
| Email | Plunk, behind a small `EmailSender` interface | Used in the team's other apps. See the note below |
| Input checks | Zod 4 | The same schema checks forms, API requests and provider data |
| Tests | Vitest, Testing Library, Playwright | Rules, API and full journeys |
| Code quality | ESLint, Prettier, `tsc` | Run on every pull request (OP-13) |
| CI and deploys | GitHub Actions and Wrangler 4 | Checks, migrations and releases |
| Infrastructure | OpenTofu, in a separate private repository | Creates the databases, buckets, queues, DNS records and private sign-in. Other projects can reuse the code |
| Tooling | Node.js 22 or later, npm workspaces | Matches the other apps |

### Three choices to know about

**Sign-in "on Cloudflare" means Better Auth.** Cloudflare Access protects internal sites for a team and isn't meant for public sign-up. Better Auth runs inside our own worker and keeps accounts in our own D1 database, so everything still lives on Cloudflare.

**OpenNext, not vinext.** Cloudflare's docs now point new Next.js projects to vinext, but it's in beta. We'll use OpenNext because the team already runs it. To keep a later move cheap, only the adapter's config files may import from it.

**Plunk is the one service outside Cloudflare.** We need email for address confirmation and password resets. Cloudflare Email Sending could do it and includes 3,000 emails a month on the paid plan, but it's also in beta. A lost reset email locks someone out, so we'll start with Plunk and swap when Cloudflare's service leaves beta. Only one file changes.

## 4. Hosting and database comparison (OP-25)

| | A. Cloudflare (chosen) | B. Vercel and Supabase | C. Cloudflare with outside Postgres |
| --- | --- | --- | --- |
| Monthly base cost | $5 per account | About $45: $20 per Vercel seat and $25 for Supabase | $5, plus the Postgres host (about $25 on Supabase) |
| Daily jobs | Cron Triggers and Queues, included | Available, set up across two services | Same as A |
| Backups | Restore to any minute in the last 30 days, plus our own nightly export | Supabase's own backups | Postgres host's backups |
| Fit with the starting app | Strong. Same tools as the other apps | Strong for Next.js, but new to run here | Good, with one more service |
| Main weakness | 10 GB limit per database, and no row-level security | Highest cost, two vendors | Two vendors |

The Vercel and Supabase prices come from third-party pages, so check them before relying on them. Cloudflare prices come from its own docs.

**Why A.** It's the cheapest, it does the daily jobs without extra services, and the team already knows it.

**What we give up.** D1 can't enforce "you can only see your own rows" inside the database. Our code must do that, so section 8 makes it a single shared layer with tests that block a merge.

**Fallback.** Option C. If we outgrow D1 or need row-level security, we move only the database to Postgres, connect through Cloudflare Hyperdrive, and leave the rest alone. Drizzle supports both, but the schema and any SQLite-specific SQL would need porting. We'd consider moving when the database passes 5 GB.

### Expected monthly cost for the private test

| Item | Expected | Notes |
| --- | --- | --- |
| Workers Paid plan | $5 | Minimum per Cloudflare account. This app has its own account |
| D1 | $0 | First 25 billion rows read, 50 million written and 5 GB included |
| R2 | $0 | First 10 GB a month free |
| Queues and Cron Triggers | $0 | First million queue operations included |
| Cloudflare Access | $0 | Free for up to 50 people |
| Email | $0 | Plunk's free tier is 1,000 emails a month, with a Plunk footer. After that, about $1 per 1,000 |
| Card and sales data | $37 to $87 | CompsAPI at $29 or $79, plus TCGPriceAPI at $7.99. Capped at $100. No plan is bought yet |
| **Total** | **$42 to $92** | Plus a domain name, billed yearly |

The free Workers plan won't do. It allows 10 ms of processing per request, which is too little for safe password hashing. We'll also set a Workers spending alert.

## 5. How it fits together

```
 Phone or computer
        |
        v
 +-----------------------------+        +---------------------+
 | web worker (Next.js)        |        | jobs worker         |
 |  pages                      |        |  daily schedule     |
 |  /api/v1  JSON API          |        |  queue consumers    |
 |  /api/auth  Better Auth     |        |  nightly backup     |
 +-------------+---------------+        +----+-----------+----+
               |                             |           |
               v                             v           v
        +--------------+              +----------+   card and sales
        | D1 database  |<-------------| Queues   |   data provider
        +--------------+              +----------+
               |
               v
        +--------------+
        | R2 (private) |  images we may store, backups
        +--------------+
```

Pages and the API call the same service functions, so a rule exists once. Tests go through `/api/v1`, as OP-1 proposes.

### Repository layout

```
apps/web/            Next.js site and API
workers/jobs/        Schedules, queues, imports, backups
packages/core/       Pure rules: price, profit and loss, deck legality
packages/db/         Drizzle schema, migrations, sample data
packages/providers/  Card and price sources, real and made-up
docs/                This plan and the runbooks
```

`packages/core` has no database, network or clock. It takes values and returns values, so the price rule (part of OP-6), the profit and loss calculation (part of OP-7) and the deck rule check (part of OP-29) don't depend on any other ticket.

## 6. Data model

Money is stored as whole cents in US dollars. Dates a collector enters are plain dates; times we record are UTC.

OP-14 built the `user` table and the tables from `card_set` to `market_sale`. The rest come with the tickets that need them.

| Table | What it holds | Key rules |
| --- | --- | --- |
| `user`, `session`, `account`, `verification` | Better Auth's own tables | Passwords are stored only as hashes |
| `card_set` | Set code, name, release date | |
| `card` | Card number, name, type, colors, cost, power, counter, attribute, traits, effect text, block number | One row per card number |
| `printing` | Card, set, rarity, variant, language, image reference, provider's id | Unique on provider and provider id |
| `purchase` | User, Printing, quantity, remaining quantity, Cost per copy, date | Cost may be empty (unknown) or 0. Remaining can't go below 0 |
| `disposal` | User, Printing, quantity, price per copy, fees, date | |
| `disposal_allocation` | Which Purchases a Disposal used, and how many copies | Records oldest-first or the collector's pick |
| `market_sale` | Printing, price, shipping, sold date, title, provider's id | Unique on provider and provider id |
| `unmatched_sale` | Sales we couldn't match, with the reason | Never guessed |
| `reference_price` | What each Printing roughly sells for on TCGplayer | Only used to match sales, never shown |
| `sales_check` | The last day each card's sales were gathered | Its prices are worked out for that day |
| `job_run`, `provider_usage` | What each job did, and what it spent | Drives the budget stop |
| `import_batch` | User, file fingerprint, row counts | Powers the duplicate-file warning |
| `deck`, `deck_card` | User, name, Leader, format, cards and quantities | Points at a Card, not a Printing |
| `format_rule`, `card_restriction`, `card_deck_rule` | Legal block numbers, banned and restricted cards, banned pairs, and cards that change deck rules | Each has a start date and an optional end date |

A **Holding** isn't a table. It's the sum of a collector's Purchases of one Printing that still have copies left, so it can't drift out of step.

**Overselling.** `remaining_quantity` has a database check that keeps it at 0 or more. A Disposal and its deductions are written in one D1 batch, which fully succeeds or fully fails. Two sales submitted together can't both take the last copy.

**Size.** At a guess of 5,000 sales a day, sales would add roughly half a gigabyte a year. That's well inside D1's 10 GB limit, and we'll measure it once real data flows.

## 7. Features

### Accounts (OP-2)

- Google sign-in, or email with password. New email accounts must confirm their address.
- Password reset by email. The page gives the same answer whether or not the address exists.
- Someone who signs up by email and later uses Google with the same address isn't merged silently. They sign in the first way, then connect Google in settings.
- Sessions last 7 days in a secure cookie that page scripts can't read.
- Sign-up, sign-in and reset are rate limited and protected by Turnstile.
- Deleting an account removes the collection, decks, imports and sessions. Copies in backups expire within 30 days, and a restore must re-apply deletions made since.

### Catalog and search (OP-3, OP-16)

- Search by card number or part of a name, ignoring capitals. Results list every Printing separately.
- Anyone can search. Only signed-in collectors see a collection.
- A set loads as a repeatable job that updates existing rows instead of duplicating them. Adding a set needs no code change.
- A Printing that disappears from the provider is hidden, not deleted, if someone owns it.

### Collection (OP-4, OP-5, OP-23)

- Several Purchases per Printing, each with quantity, Cost and date.
- CSV import happens in two steps: upload and preview, then confirm. Nothing is saved before confirm.
- Rows that don't match exactly one Printing are reported with a reason.
- Files are limited in size and rows, and read in the browser or in batches.

### Prices (OP-6, OP-18)

The rule, from OP-6: take sales from the last 30 days, find the median, drop sales more than 50% away from it, and average the rest. With one or two sales, nothing is dropped and the price is low data. If every sale would be dropped, all are kept and the price is low data.

The daily job:

1. Count each request before it's sent, and stop at the plan's limit. No allowed choice of plans costs more than $100 a month together.
2. Ask CompsAPI for new sales by card number, in small batches through a queue. Cards in people's collections are checked daily, and the rest weekly.
3. Drop graded cards, Japanese cards and lots. Match the rest to exactly one Printing by title and price, using TCGPriceAPI's reference price, or set them aside.
4. Save the card's sales together with the day of the check. Prices aren't stored. Each page works them out from the sales, for the day of the last check, so they stay the same with their date while a provider is down.
5. Record the run, so the team can be told if it failed.

Every provider sits behind one interface. A made-up source with the same interface is used in development and tests, and a setting picks which one runs.

### Profit and loss (OP-7)

- Oldest copy sold first, unless the collector picks another.
- Realized profit is the sale price minus fees and the Cost of the copies sold. Unrealized profit is Current Price minus Cost for copies still owned.
- Copies without a Cost or a price are left out of the totals, and the screen says how many.

Two details the tickets didn't settle, and what we built:

- **A sale that mixes known and unknown Costs:** split the fees evenly per copy, and leave out only the copies without a Cost.
- **Adding an older Purchase after a sale:** past sales keep the copies they were matched to. Otherwise old profit figures would change without warning.

### Deck building (OP-29 to OP-32, fast-follow)

**Builder**

- Pick a Leader, then add cards from a list already narrowed to the Leader's colors.
- Live count out of 50, cost curve, color and type breakdown.
- Each card shows how many copies the collector owns, across all its Printings, and how many are missing.
- The price of the missing copies uses the cheapest Printing that has a Current Price.
- Decks can be unfinished. They save at any time and show what's still wrong.

**Rules checked**

| Rule | Source |
| --- | --- |
| 1 Leader, a 50-card main deck and a 10-card DON!! deck | Comprehensive Rules |
| Only cards in the Leader's colors | Comprehensive Rules |
| At most 4 copies of a card number, counting alternate art together | Comprehensive Rules |
| Banned cards, cards limited to 1 copy, and banned pairs | Official restriction list |
| Standard allows block 2 and higher from April 2026, and block 3 and higher from April 2027. Extra Regulation has no block limit | [Official block number notice](https://en.onepiece-cardgame.com/topics/013.php) |
| Some cards count as block 4 or are always allowed in Standard, whatever block is printed on them | [Official block number updates](https://en.onepiece-cardgame.com/news/blockicon-card.html) |
| Cards that change the rules, such as a Leader that bans cards above a certain cost | Card text and official Q&A |

Bandai changes these lists several times a year: one card was banned from October 12, 2026. So restrictions are data with start and end dates, kept in a reviewed file in the repo and loaded on deploy. Updating them needs no code change. We read the official English rules directly on December 26, 2026 (Comprehensive Rules 1.2.2), and they match this table. The app doesn't track the DON!! deck, so it doesn't check it.

The card providers we chose don't supply block numbers. Until the catalog has them, the app says it can't check a card's block instead of calling the deck legal.

**Deck generator (optional)**

The generator is simple and explainable, with no AI. We built this proposal on December 26, 2026. The method, the play styles and the wording are still ours to confirm:

1. The collector picks a Leader and, if they like, "only cards I own" or a budget, and a play style: fast, balanced or late game.
2. The app scores each legal card on shared traits with the Leader, cost curve, counter value and copies owned.
3. It fills 50 slots, checks the result with the same rules as the builder, and says why each card was chosen.
4. If it can't make a legal deck, it says what's missing.

It makes a legal and sensible starting point, not a tournament-winning list.

## 8. Security and privacy

- **One gate for private data.** Every read or write of a collector's data goes through functions that require the signed-in user's id. Pages and routes can't query those tables directly, and a lint rule enforces it.
- **Proof.** For each private resource, a test signs in as collector B and tries to read, change and delete collector A's data. These tests block a merge.
- **No secrets in the repo.** It's public. Keys live in Wrangler secrets, and locally in `.dev.vars`, which Git ignores. Secret scanning runs on every push.
- **Clean logs.** Logs carry a request id, page and error type. They never carry emails, passwords, session tokens or provider keys. A test checks this. Page addresses are logged without the part after `?`, so a secret must never be part of the path.
- **Browser protections.** Strict content security policy, secure cookies, and origin checks on every change request.
- **Limited data.** We store an email, an optional name and the collection. No payment details and no address.
- **Sample data is made up.** That includes card art, because the repo is public.

## 9. Environments and releases

| | Local | Test site (staging) | Production |
| --- | --- | --- | --- |
| Data | Made-up, on the developer's machine | Made-up now, the chosen providers later | Real |
| Updated by | The developer | Every merge to `main` | A person approving a release |
| Who can open it | The developer | The team and invited testers, through Cloudflare Access | Invited testers through Access, until public launch |

Each has its own worker, database, buckets, queues and secrets. The test site is live. Production's database, buckets and queues exist, but nothing deploys there yet.

**Keeping the test site private.** Cloudflare Access asks for an approved email before anything loads. The automatic `workers.dev` and preview addresses are turned off, since they'd bypass Access. After each deploy, a check confirms that an outsider is refused.

**Release steps**

1. A pull request runs types, lint, tests, a production build and browser tests, skipping what the change can't affect. `npm run check` runs all of it locally.
2. Merging to `main` applies database migrations, then deploys the test site.
3. An automatic check confirms that outsiders can't open the site. A check that the database responds is still to be added.
4. A person promotes the same version to production. This step isn't built yet.

**Undoing a release.** Workers can return to the previous version. Migrations only move forward, so each one must work with both the old and new code: add first, remove in a later release.

## 10. Backups and monitoring

- D1 can be restored to any minute in the last 30 days.
- A nightly job also exports the database to a private R2 bucket and keeps 30 days. It protects us if the database itself is deleted.
- [Restore the database](restore-the-database.md) has the steps. Restoring also deletes the accounts again that people deleted after the backup.
- Workers logs are on, with errors searchable by time and page (OP-15).
- The team gets a message when a daily job fails, prices are more than 48 hours old, or data spend passes 80% of the cap.

## 11. Testing

| Level | What it covers |
| --- | --- |
| Rules (`packages/core`) | Every worked example in OP-6 and OP-7, and each deck rule in OP-29 |
| API | Each acceptance criterion, run against a local D1 with the made-up price source |
| Privacy | Collector B against collector A, for each private resource |
| Jobs | Running twice, provider failure partway, budget stop |
| Full journeys (Playwright) | Sign up, search, add a card, sell it, build a deck. Phone and desktop sizes |
| Accessibility | Automatic checks on each page, plus a keyboard and screen reader pass by a person |

## 12. Schedule

These dates work back from a private test in late March 2027. They're a proposal and don't account for how many hours each person has.

**Where we are on December 26, 2026.** The build is ahead of these dates, which haven't been moved.

- **Phase 0:** OP-25 is done, and OP-35 is nearly done. OP-24 has chosen the providers and is waiting for their written permission. Bandai hasn't been asked yet (OP-26).
- **Phase 1:** OP-8, OP-13, OP-14 and OP-15 are done, and OP-20's code is merged. Merges now reach the private test site by themselves.
- **Phase 2:** OP-2 and OP-3 are done. OP-33 still needs a check in an Outlook inbox. OP-16 has started.
- **Phase 3:** OP-4, OP-6, OP-7 and OP-23 are done. OP-5 is built and waits for a real Collectr export. OP-18 has started.
- **Phase 5:** OP-29, OP-30 and OP-34 have started early.

Real cards and real prices still need a paid plan and written permission from both providers.

| Phase | Dates | Work | Done when |
| --- | --- | --- | --- |
| 0. Decide | Now to Jan 8 | Agree this plan. OP-25. OP-35 for the Cloudflare, Google sign-in, email and domain accounts. Start OP-24 and OP-26 | Plan agreed, provider trials running |
| 1. Foundation | Jan 4 to Jan 22 | OP-8, then OP-13, OP-14, OP-15, OP-20. The price rule in OP-6 and the calculation in OP-7 can start alongside | A merge reaches the private test site by itself |
| 2. Accounts and catalog | Jan 25 to Feb 12 | OP-2 with OP-33, OP-16, OP-3 | A person can sign up and find any card in two real sets |
| 3. Collection and prices | Feb 15 to Mar 5 | OP-4, OP-23, OP-7, OP-18, OP-6, OP-5 | A collector sees value and profit from real sales |
| 4. Private test | Mar 8 to Mar 26 | Finish what's open, privacy review, accessibility pass, invite testers | Testers are in |
| 5. Fast-follow | From Mar 29 | OP-29 to OP-32, OP-34 | A collector builds a legal deck and sees missing cards |

**What waits for what**

- OP-2 needs Google sign-in from OP-35, and OP-33 needs its email domain.
- The deck rule check in OP-29 needs only `packages/core`, so it doesn't wait for another ticket. The builder (OP-30) needs OP-2, OP-3 and OP-16, and OP-29 shows its results there.
- OP-16 and OP-18 can be built now that OP-24 has chosen the providers. **Have the paid plans and written permission by January 22**, or real prices slip.
- OP-23 shows quantity and Cost first, and prices once OP-18 lands.
- Every screen has a design, so build each one to match the Designs page from the start. The deck screens still have gaps, which are listed in OP-29 to OP-32.

**If we run late,** first drop the CSV import from Collectr and keep our own template. Among the fast-follow tickets, the deck generator goes last and can be dropped.

### Fast-follow tickets

These carry the `fast-follow` label in Jira.

| Ticket | What it covers | Under |
| --- | --- | --- |
| OP-29 | Check a deck against the rules, with the official restrictions kept as dated data | Features |
| OP-30 | Build and edit a deck, including the card details that decks need | Features |
| OP-31 | Show owned and missing cards for a deck | Features |
| OP-32 | Generate a starting deck (optional) | Features |
| OP-34 | Nightly backup and a practiced restore | Infrastructure |

**Backups (OP-34).** The private test can start without this, because D1 already restores to any minute in the last 30 days. Until it's done, we have no copy if the database itself is deleted.

**Account emails (OP-33)** are not a fast-follow. They're built with sign-in in phase 2, because password resets and address confirmation need them. The email service and sending domain are set up in OP-35.

## 13. Risks

| Risk | What we do |
| --- | --- |
| Sales are matched to the wrong parallel | CompsAPI doesn't say which Printing was sold, and sellers often call the regular card "Alt Art". Check the title and the price against TCGPriceAPI's reference price, and set unclear sales aside |
| A provider isn't allowed to supply eBay data, or stops | Get permission in writing. Providers are swappable, and last known prices stay visible. Flipzi is the fallback, but costs more |
| The chosen providers lack deck details, such as counter or traits | Build the deck screens with made-up values (OP-30), and find a source before real decks. None of the three providers tested has block numbers |
| Bandai refuses the use of card images | The card tile already works without a picture (OP-3), so images can be turned off with a setting |
| One collector sees another's data | Single gate, plus tests that block a merge |
| Deck restrictions go out of date | Show the date they were last checked on every deck |
| The Next.js adapter falls behind | Keep it isolated, and build for Workers on every app change, which CI already does |
| Deck building squeezes the core tracker | It's a fast-follow, so the private test doesn't wait for it |

## 14. Open questions

| Question | Proposed answer | Ticket |
| --- | --- | --- |
| Does Cost include shipping and tax? | Yes, whatever the collector paid in total per copy | OP-4 |
| Do we record a card's condition? | Yes, optional, Near Mint by default. Prices don't use it yet | OP-4 |
| What date does an imported Purchase get when the file has none? | The import date, marked as assumed | OP-5 |
| Does a sale's price include shipping? | No. Store shipping separately if the provider gives it | OP-18 |
| Are the deck generator's method, play styles and wording right? | Keep the simple version in section 7, which is built, and adjust its points after trying it | OP-32 |
| Can someone send a real Collectr export? | Needed before import work starts | OP-5 |

## 15. Sources

Checked in December 2026.

- Cloudflare: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/), [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [Queues pricing](https://developers.cloudflare.com/queues/platform/pricing/)
- Email: [Plunk billing](https://docs.useplunk.com/concepts/billing)
- Deck rules: [Comprehensive Rules](https://en.onepiece-cardgame.com/pdf/rule_comprehensive.pdf), [restriction list](https://en.onepiece-cardgame.com/rules/restriction/), [October 2026 notice](https://en.onepiece-cardgame.com/news/restriction-261001.html), [regulations and block numbers](https://en.onepiece-cardgame.com/topics/025.php), [OP12 Q&A](https://en.onepiece-cardgame.com/pdf/qa_op12.pdf)

The Plunk pages, the OP12 Q&A, and the Vercel and Supabase prices, were read through search results rather than opened directly.
