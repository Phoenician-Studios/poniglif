export type EmailMessage = { subject: string; html: string };

/** Sends one email, or throws `EmailNotSent`. */
export type SendEmail = (to: string, message: EmailMessage) => Promise<void>;

/** The reason ends up in logs, so it never has the address or the message. */
export class EmailNotSent extends Error {
  constructor(readonly reason: string) {
    super(`Email not sent: ${reason}`);
    this.name = "EmailNotSent";
  }
}
