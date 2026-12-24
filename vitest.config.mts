import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["{apps,packages,workers}/**/*.test.{ts,tsx}"],
    exclude: ["**/node_modules/**", "**/.next/**", "**/.open-next/**"],
  },
});
