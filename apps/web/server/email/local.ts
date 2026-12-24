import type { EmailMessage, SendEmail } from "./email";

/** Wrangler's local storage. The test site and the real site don't have it. */
export type LocalMailbox = {
  get: (key: string) => Promise<string | null>;
  put: (key: string, value: string) => Promise<void>;
};

/** Keeps the latest email to each address, so nothing leaves your machine. */
export const createLocalSender =
  (mailbox: LocalMailbox): SendEmail =>
  (to, message) =>
    mailbox.put(to, JSON.stringify(message));

export const readLatestEmail = async (
  mailbox: LocalMailbox,
  to: string,
): Promise<EmailMessage | undefined> => {
  const saved = await mailbox.get(to);
  return saved ? (JSON.parse(saved) as EmailMessage) : undefined;
};
