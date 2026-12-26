type Handler<Env, Context> = {
  fetch: (request: Request, env: Env, context: Context) => Promise<Response>;
};

/** Where TCGPriceAPI's card pictures are. */
const CARD_PICTURES = "https://tcgplayer-cdn.tcgplayer.com";

const TURNSTILE = "https://challenges.cloudflare.com";

const createPolicy = (nonce: string, isSecure: boolean) =>
  [
    "default-src 'self'",
    // Next.js puts the nonce on its own scripts, and they may load Turnstile.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${TURNSTILE}`,
    `style-src 'self' 'nonce-${nonce}'`,
    `img-src 'self' data: ${CARD_PICTURES}`,
    `frame-src ${TURNSTILE}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isSecure ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

/**
 * Tells browsers to run only our own scripts and to keep the site out of other
 * sites' frames. Next.js reads the nonce from the request.
 */
export const withSecurityHeaders = <Env, Context>(
  handler: Handler<Env, Context>,
): Handler<Env, Context> => ({
  fetch: async (request, env, context) => {
    const isSecure = new URL(request.url).protocol === "https:";
    const policy = createPolicy(btoa(crypto.randomUUID()), isSecure);
    const headers = new Headers(request.headers);
    headers.set("content-security-policy", policy);

    const answer = await handler.fetch(
      new Request(request, { headers }),
      env,
      context,
    );
    const response = new Response(answer.body, answer);
    if (!response.headers.has("content-security-policy")) {
      response.headers.set("content-security-policy", policy);
    }
    response.headers.set("x-content-type-options", "nosniff");
    // Addresses can hold the secret from an email link.
    response.headers.set("referrer-policy", "strict-origin-when-cross-origin");
    if (isSecure) {
      response.headers.set("strict-transport-security", "max-age=31536000");
    }
    return response;
  },
});
