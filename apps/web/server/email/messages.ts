import type { EmailMessage } from "./email";

type Content = {
  subject: string;
  title: string;
  intro: string;
  button: string;
  link: string;
  ending: string;
};

const escapeHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const FONT = "font-family:Onest,'Helvetica Neue',Arial,sans-serif";
const HEADING = "font-family:'Dela Gothic One','Arial Black',Arial,sans-serif";

// Tables and inline styles, because Outlook ignores most other ways.
const render = (content: Content): EmailMessage => ({
  subject: content.subject,
  html: `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${escapeHtml(content.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#F6F5F2">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F5F2">
<tr><td align="center" style="padding:28px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:544px;background:#FFFFFF;border-radius:28px;overflow:hidden">
<tr><td style="padding:22px 32px;background:#1C2433;color:#FFFFFF;font-size:22px;${HEADING}">Poniglif</td></tr>
<tr><td style="padding:32px;color:#1C2433;font-size:16px;line-height:1.45;${FONT}">
<h1 style="margin:0 0 18px;font-size:30px;line-height:1.1;font-weight:400;${HEADING}">${escapeHtml(content.title)}</h1>
<p style="margin:0 0 22px">${escapeHtml(content.intro)}</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:99px;background:#B8443F">
<a href="${escapeHtml(content.link)}" style="display:inline-block;padding:16px 26px;color:#FFFFFF;font-size:17px;font-weight:800;text-decoration:none;${FONT}">${escapeHtml(content.button)}</a>
</td></tr></table>
<p style="margin:22px 0 18px">The link works once and expires in 1 hour.</p>
<p style="margin:0;padding-top:16px;border-top:2px solid #EFEEEA;color:#5A6272;font-size:15px">${escapeHtml(content.ending)}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`,
});

export const confirmEmailMessage = (link: string): EmailMessage =>
  render({
    subject: "Confirm your email for Poniglif",
    title: "Confirm your email",
    intro:
      "You’re almost done. Confirm this address to start saving your collection.",
    button: "Confirm my email",
    link,
    ending:
      "If you didn’t create an account, ignore this email and nothing happens.",
  });

export const resetPasswordMessage = (link: string): EmailMessage =>
  render({
    subject: "Reset your Poniglif password",
    title: "Reset your password",
    intro:
      "Someone asked to reset the password for this address. If it was you, choose a new one here.",
    button: "Choose a new password",
    link,
    ending:
      "If it wasn’t you, ignore this email. Your password stays the same.",
  });
