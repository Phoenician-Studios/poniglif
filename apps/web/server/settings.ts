import { z } from "zod";
import type { PlatformEnv } from "./platform";

/** Cloudflare's public test key, which accepts everyone. */
export const TURNSTILE_TEST_SECRET = "1x0000000000000000000000000000000AA";

const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

const settingsSchema = z.object({
  APP_URL: z.url().transform((url) => new URL(url).origin),
  AUTH_SECRET: z.string().min(32),
  TURNSTILE_SITE_KEY: z.string().min(1),
  TURNSTILE_SECRET_KEY: z.string().min(1),
});

export type Settings = {
  /** The site's own address, without a slash at the end. */
  appUrl: string;
  authSecret: string;
  turnstile: { siteKey: string; secretKey: string };
  /** Missing until the Google keys are set, which hides the Google button. */
  google?: { clientId: string; clientSecret: string };
};

const isLocal = (url: string) => LOCAL_HOSTS.includes(new URL(url).hostname);

/**
 * Stops with the names of missing settings, never their values. On a
 * developer's machine the address can be left out, because the port varies.
 */
export const readSettings = (
  env: Omit<PlatformEnv, "DB">,
  requestOrigin: string,
): Settings => {
  const result = settingsSchema.safeParse({
    ...env,
    APP_URL: env.APP_URL ?? (isLocal(requestOrigin) ? requestOrigin : ""),
  });
  if (!result.success) {
    const names = new Set(result.error.issues.map(({ path }) => path[0]));
    throw new Error(`Missing or wrong settings: ${[...names].join(", ")}`);
  }

  const settings = result.data;
  if (
    settings.TURNSTILE_SECRET_KEY === TURNSTILE_TEST_SECRET &&
    !isLocal(settings.APP_URL)
  ) {
    throw new Error("The Turnstile test key only works on your machine.");
  }

  return {
    appUrl: settings.APP_URL,
    authSecret: settings.AUTH_SECRET,
    turnstile: {
      siteKey: settings.TURNSTILE_SITE_KEY,
      secretKey: settings.TURNSTILE_SECRET_KEY,
    },
    ...(env.GOOGLE_CLIENT_ID &&
      env.GOOGLE_CLIENT_SECRET && {
        google: {
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
        },
      }),
  };
};
