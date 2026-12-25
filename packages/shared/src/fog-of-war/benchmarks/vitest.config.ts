import { defineConfig } from "vitest/config"

export default defineConfig(({ mode }) => ({
  test: {
    benchmark: { include: ["src/fog-of-war/benchmarks/*.bench.ts"] },
    // INTENT: Run the same native TypeScript as the backend without Vite's module wrappers.
    experimental: { viteModuleRunner: false },
    provide: { writeReport: mode === "write" },
    reporters: ["dot"],
  },
}))
