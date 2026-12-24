import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { createDb } from "@poniglif/db";
import type { LocalMailbox } from "./email/local";

/** What wrangler.jsonc, Wrangler secrets and .dev.vars give the app. */
export type PlatformEnv = {
  DB: Parameters<typeof createDb>[0];
  /** Only on a developer's machine. */
  LOCAL_EMAILS?: LocalMailbox;
  APP_URL?: string;
  AUTH_SECRET?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  PLUNK_SECRET_KEY?: string;
  EMAIL_FROM?: string;
};

export type Platform = {
  env: PlatformEnv;
  /** Lets work finish after the answer is sent. */
  runLater: (work: Promise<unknown>) => void;
};

/** The one place the app touches OpenNext, so changing adapter stays cheap. */
export const getPlatform = (): Platform => {
  const { env, ctx } = getCloudflareContext();
  return {
    env: env as unknown as PlatformEnv,
    runLater: (work) => ctx.waitUntil(work),
  };
};
