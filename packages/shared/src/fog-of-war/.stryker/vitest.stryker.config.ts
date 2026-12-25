import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: { alias: { "#shared/fog-of-war": process.cwd() } },
  test: { name: "fog-of-war", reporters: ["default"] },
})
