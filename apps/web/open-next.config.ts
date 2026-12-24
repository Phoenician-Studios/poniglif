import { defineCloudflareConfig } from "@opennextjs/cloudflare";

const openNextConfig = {
  ...defineCloudflareConfig(),
  // `npm run build` builds for Workers, so the adapter must call plain Next.js.
  buildCommand: "npm run build:next",
};

export default openNextConfig;
