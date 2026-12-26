import { describe, expect, it } from "vitest";
import { withSecurityHeaders } from "./security-headers";

const visit = async (
  url: string,
  answer: (request: Request) => Response = () => new Response("ok"),
) => {
  let seen: string | null = null;
  const site = withSecurityHeaders({
    fetch: async (request: Request) => {
      seen = request.headers.get("content-security-policy");
      return answer(request);
    },
  });
  const response = await site.fetch(
    new Request(url, {
      headers: { "content-security-policy": "script-src 'nonce-attacker'" },
    }),
    {},
    {},
  );
  return { response, seen };
};

const URL_ = "https://cards.example.com/";

describe("the security headers", () => {
  it("allow only scripts with a code that is new on every visit", async () => {
    const [first, second] = [await visit(URL_), await visit(URL_)];
    const policy = first.response.headers.get("content-security-policy")!;

    expect(policy).toMatch(/script-src 'self' 'nonce-[\w=]+' 'strict-dynamic'/);
    expect(policy).not.toContain("unsafe-");
    expect(first.seen).toBe(policy);
    expect(second.seen).not.toBe(policy);
  });

  it("allow pictures only from us and the card provider", async () => {
    const { response } = await visit(URL_);

    expect(response.headers.get("content-security-policy")).toContain(
      "img-src 'self' data: https://tcgplayer-cdn.tcgplayer.com;",
    );
  });

  it("keep the site out of other sites' frames", async () => {
    const { response } = await visit(URL_);

    expect(response.headers.get("content-security-policy")).toContain(
      "frame-ancestors 'none'",
    );
  });

  it("ask for a secure connection only where there is one", async () => {
    const secure = (await visit(URL_)).response.headers;
    const local = (await visit("http://localhost:8787/")).response.headers;

    expect(secure.get("strict-transport-security")).toBeTruthy();
    expect(local.get("strict-transport-security")).toBeNull();
    expect(local.get("content-security-policy")).not.toContain("upgrade");
  });

  it("leave the answer itself alone", async () => {
    const { response } = await visit(
      URL_,
      () =>
        new Response("gone", {
          status: 302,
          headers: { location: "/sign-in", "set-cookie": "a=1" },
        }),
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/sign-in");
    expect(response.headers.getSetCookie()).toEqual(["a=1"]);
    expect(await response.text()).toBe("gone");
  });
});
