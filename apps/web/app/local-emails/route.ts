import { readLatestEmail } from "../../server/email/local";
import { getPlatform } from "../../server/platform";

/**
 * Shows the latest email to an address, on a developer's machine only:
 * /local-emails?to=name@example.com
 */
export const GET = async (request: Request): Promise<Response> => {
  const { LOCAL_EMAILS } = getPlatform().env;
  const to = new URL(request.url).searchParams.get("to");
  const email =
    LOCAL_EMAILS && to ? await readLatestEmail(LOCAL_EMAILS, to) : undefined;
  if (!email) return new Response("Not found", { status: 404 });

  return new Response(email.html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy":
        "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
};
