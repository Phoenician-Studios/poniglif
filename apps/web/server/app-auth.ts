import { type Collection, collectionOf } from "@poniglif/db";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createAuth } from "./auth";
import { createBotCheck } from "./bot-check";
import { getDb } from "./db";
import { createEmailSender } from "./email";
import { getPlatform } from "./platform";
import { readSettings } from "./settings";

/** Everything about signing in, set up once for each request. */
export const getAuth = cache(async () => {
  const { env, runLater } = getPlatform();
  // Only counts on a developer's machine. Elsewhere the address is a setting.
  const host = (await headers()).get("host") ?? "";
  const settings = readSettings(env, `http://${host}`);
  const auth = createAuth({
    db: getDb(),
    settings,
    sendEmail: createEmailSender(env),
    isHuman: createBotCheck(
      settings.turnstile.secretKey,
      new URL(settings.appUrl).hostname,
    ),
    runLater,
  });

  return { auth, settings };
});

/** What the pages for signing in need to know, without any secret. */
export const getSignInOptions = async () => {
  const { settings } = await getAuth();
  return {
    siteKey: settings.turnstile.siteKey,
    hasGoogle: Boolean(settings.google),
  };
};

export type Collector = {
  id: string;
  email: string;
  /** Only this collector's cards. The one way to reach them. */
  collection: Collection;
};

/** Who is signed in, or nothing. API routes answer 401 to nobody. */
export const getCollector = cache(async (): Promise<Collector | undefined> => {
  const { auth } = await getAuth();
  const found = await auth.api.getSession({ headers: await headers() });
  if (!found) return undefined;

  const { id, email } = found.user;
  return { id, email, collection: collectionOf(getDb(), id) };
});

/** For pages that need an account. Others go to sign in, and then come back. */
export const requireCollector = async (page: string): Promise<Collector> =>
  (await getCollector()) ??
  redirect(`/sign-in?${new URLSearchParams({ next: page })}`);
