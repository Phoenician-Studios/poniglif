import type { PlatformEnv } from "../platform";
import { EmailNotSent, type SendEmail } from "./email";
import { createLocalSender } from "./local";
import { createPlunkSender } from "./plunk";

type EmailEnv = Pick<
  PlatformEnv,
  "LOCAL_EMAILS" | "PLUNK_SECRET_KEY" | "EMAIL_FROM"
>;

/** Local storage wins, so a developer's machine can never send a real email. */
export const createEmailSender = (env: EmailEnv): SendEmail => {
  if (env.LOCAL_EMAILS) return createLocalSender(env.LOCAL_EMAILS);
  if (env.PLUNK_SECRET_KEY && env.EMAIL_FROM) {
    return createPlunkSender({
      secretKey: env.PLUNK_SECRET_KEY,
      from: env.EMAIL_FROM,
    });
  }
  return async () => {
    throw new EmailNotSent("the email service has no keys yet");
  };
};
