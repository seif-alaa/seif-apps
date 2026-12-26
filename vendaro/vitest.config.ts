import { join } from "node:path";
import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@brand": join(import.meta.dirname, "brand"), "@": join(import.meta.dirname, "src") } },
  test: { include: ["tests/unit/**/*.test.ts"] },
});
