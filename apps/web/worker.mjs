// What Cloudflare runs: the built site, with logs that are safe to keep
// and headers that protect visitors.
import openNext from "./.open-next/worker.js";
import { logSafely, withRequestLog } from "./server/request-log.ts";
import { withSecurityHeaders } from "./server/security-headers.ts";

export * from "./.open-next/worker.js";
export default withRequestLog(
  withSecurityHeaders(openNext),
  logSafely(console),
);
