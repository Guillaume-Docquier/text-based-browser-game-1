import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: { alias: { "#shared/turn-planning": process.cwd() } },
  test: { name: "turn-planning", reporters: ["default"] },
})
