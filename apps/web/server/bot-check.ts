import { TURNSTILE_TEST_SECRET } from "./settings";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
/** What Cloudflare's test widget sends. */
const TEST_ANSWER = "XXXX.DUMMY.TOKEN.XXXX";

export type IsHuman = (answer: string, ip?: string) => Promise<boolean>;

/** Asks Cloudflare Turnstile whether a form was sent by a person. */
export const createBotCheck =
  (secret: string, hostname: string): IsHuman =>
  async (answer, ip) => {
    // Works offline, so running the app and its tests needs no network.
    if (secret === TURNSTILE_TEST_SECRET) return answer === TEST_ANSWER;

    try {
      const response = await fetch(VERIFY_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ secret, response: answer, remoteip: ip }),
        signal: AbortSignal.timeout(10_000),
      });
      const result = (await response.json()) as {
        success?: boolean;
        hostname?: string;
      };
      return result.success === true && result.hostname === hostname;
    } catch (error) {
      console.error("Turnstile didn't answer.", error);
      return false;
    }
  };
