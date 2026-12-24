// What Cloudflare runs: the built site, with logs that are safe to keep.
import openNext from "./.open-next/worker.js";
import { logSafely, withRequestLog } from "./server/request-log.ts";

export * from "./.open-next/worker.js";
export default withRequestLog(openNext, logSafely(console));
