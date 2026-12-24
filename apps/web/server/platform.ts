import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { createDb } from "@poniglif/db";

/** What wrangler.jsonc gives the app. */
export type PlatformEnv = {
  DB: Parameters<typeof createDb>[0];
};

export type Platform = {
  env: PlatformEnv;
};

/** The one place the app touches OpenNext, so changing adapter stays cheap. */
export const getPlatform = (): Platform => {
  const { env } = getCloudflareContext();
  return { env: env as unknown as PlatformEnv };
};
