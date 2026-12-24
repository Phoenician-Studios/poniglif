// Run on every request, so the answer reflects the live server and not the build.
export const dynamic = "force-dynamic";

export const GET = (): Response => Response.json({ status: "ok" });
