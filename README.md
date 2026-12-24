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

## Test it

| Command                | What it does                                                              |
| ---------------------- | ------------------------------------------------------------------------- |
| `npm test`             | Runs the unit tests                                                       |
| `npm run test:e2e`     | Calls the API and opens the page in a browser, at desktop and phone sizes |
| `npm run typecheck`    | Checks the types                                                          |
| `npm run lint`         | Checks the code for mistakes                                              |
| `npm run format:check` | Checks the code style. `npm run format` fixes it                          |

`npm run test:e2e` tests the Workers build, so run `npm run build` before it each time you change the app. It also needs a browser, which you install once with `npx playwright install chromium`.

## Where things go

| Folder               | What's in it                                                         |
| -------------------- | -------------------------------------------------------------------- |
| `apps/web`           | The site and its API                                                 |
| `packages/core`      | Pure rules, such as prices and profit. No database, network or clock |
| `workers/jobs`       | Daily jobs, imports and backups. Not created yet                     |
| `packages/db`        | Database schema, migrations and sample data. Not created yet         |
| `packages/providers` | Card and price sources, real and made-up. Not created yet            |

Only `apps/web/open-next.config.ts` and `next.config.ts` may import from `@opennextjs/cloudflare`, so that we can change adapters later without touching the app.

This repository is public. Keep secrets in `apps/web/.dev.vars`, which Git ignores.
