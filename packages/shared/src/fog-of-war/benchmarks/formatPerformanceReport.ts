import assert from "node:assert/strict"
import { cpus } from "node:os"
import { scenarios, type BenchmarkCase } from "./createBenchmarkScenarios.ts"

const metrics = ["Min", "Median", "Average", "P95", "Max"]

export function formatPerformanceReport(samples: ReadonlyMap<BenchmarkCase, number[]>): { terminal: string; markdown: string } {
  const inputs = [...samples.keys()]
  const rows = scenarios.map((scenario) => {
    const times = inputs.filter((input) => input.scenario === scenario).flatMap((input) => samples.get(input) ?? [])
    const { name, owned, ships, moving } = scenario
    return [name, String(owned), String(ships), String(moving), String(times.length), ...statistics(times)]
  })
  const galaxies = inputs
    .filter((input) => input.scenario === scenarios[0])
    .map(({ seed, state }) => `| ${seed} | ${state.stars.length} | ${state.planets.length} |`)

  const markdown = `# Fog of War performance

Milliseconds per call to \`computeFogOfWarUpdates\` for all 16 players. P95 uses the nearest rank. Lower times are faster.

| Scenario | Owned planets | Ships | Movements | Samples | ${metrics.join(" | ")} |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
${rows.map((row) => `| ${row.join(" | ")} |`).join("\n")}

## Workload

Five galaxies from \`createGalaxy\` with the default settings. Each player expands from their home planet. Each owned planet has two buildings. Early game uses transports on their first step. Late game and Stress test use mixed fleets at different points in their trips.

| Seed | Stars | Planets |
| ---: | ---: | ---: |
${galaxies.join("\n")}

Vitest runs eight rounds after warmup, rotating the seed and scenario order. Galaxy generation, setup and result checks are outside the timed calls.

Node ${process.version} on ${process.platform} ${process.arch}, ${cpus()[0]?.model}.

Run \`pnpm bench:fow\` to print the report or \`pnpm bench:fow:write\` to update this file.
`
  return { terminal: formatTerminal(rows, galaxies.length), markdown }
}

function formatTerminal(rows: string[][], galaxyCount: number): string {
  const headers = ["Scenario", "Colonies", "Ships", "Moves", "Runs", ...metrics]
  const widths = headers.map((label, i) => Math.max(label.length, ...rows.map((row) => row[i]?.length ?? 0)))
  const line = (cells: string[]): string =>
    cells
      .map((cell, i) => {
        const width = widths[i] ?? 0
        return i === 0 ? cell.padEnd(width) : cell.padStart(width)
      })
      .join("  ")
  const heading = line(headers)
  return [
    `Fog of War  ·  16 players  ·  ${galaxyCount} galaxies  ·  Time per update (ms)`,
    "",
    heading,
    "─".repeat(heading.length),
    ...rows.map(line),
    "",
  ].join("\n")
}

function statistics(times: number[]): string[] {
  const sorted = times.toSorted((a, b) => a - b)
  const n = sorted.length
  const low = sorted[Math.floor((n - 1) / 2)]
  const high = sorted[Math.floor(n / 2)]
  const p95 = sorted[Math.ceil(0.95 * n) - 1]
  assert.ok(low !== undefined && high !== undefined && p95 !== undefined)
  const mean = sorted.reduce((sum, time) => sum + time, 0) / n
  return [Math.min(...sorted), (low + high) / 2, mean, p95, Math.max(...sorted)].map((value) => value.toFixed(3))
}
