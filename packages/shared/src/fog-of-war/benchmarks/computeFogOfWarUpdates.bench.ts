import assert from "node:assert/strict"
import { writeFileSync } from "node:fs"
import { inject, it } from "vitest"
import { computeFogOfWarUpdates, type PlayerFogOfWarUpdate } from "#shared/fog-of-war/computeFogOfWarUpdates.ts"
import { createBenchmarkScenarios, type BenchmarkCase } from "./createBenchmarkScenarios.ts"
import { formatPerformanceReport } from "./formatPerformanceReport.ts"

declare module "vitest" {
  interface ProvidedContext {
    writeReport: boolean
  }
}

it("measures computeFogOfWarUpdates across five galaxies", async ({ bench }) => {
  const galaxies = createBenchmarkScenarios()
  const expected = warmUp(galaxies)
  const samples = new Map<BenchmarkCase, number[]>()
  // INTENT: Measure one call at a time so Vitest preserves the rotation across all scenarios and seeds.
  for (const input of schedule(galaxies)) {
    const { seed, scenario, state, movements } = input
    let updates: readonly PlayerFogOfWarUpdate[] = []
    const result = await bench(`${scenario.name} / ${seed}`, { async: false }, () => {
      updates = computeFogOfWarUpdates(state, movements)
    }).run({ iterations: 1, time: 0, warmup: false })
    assert.deepEqual(counts(updates), expected.get(input))
    const times = samples.get(input) ?? []
    times.push(result.latency.mean)
    samples.set(input, times)
  }

  const report = formatPerformanceReport(samples)
  process.stdout.write(report.terminal)
  if (inject("writeReport")) {
    writeFileSync(new URL("../PERFORMANCE.md", import.meta.url), report.markdown)
  }
})

function counts(updates: readonly PlayerFogOfWarUpdate[]): number[] {
  return updates.flatMap((update) => [update.starObservations.length, update.planetObservations.length, update.visibleShipIds.length])
}

function warmUp(galaxies: BenchmarkCase[][]): Map<BenchmarkCase, number[]> {
  const [early, late] = galaxies[0] ?? []
  assert.ok(early !== undefined && late !== undefined)
  for (let i = 0; i < 8; i++) {
    computeFogOfWarUpdates(early.state, early.movements)
  }
  for (let i = 0; i < 3; i++) {
    computeFogOfWarUpdates(late.state, late.movements)
  }
  return new Map(
    galaxies.flat().map((input) => {
      const updates = computeFogOfWarUpdates(input.state, input.movements)
      assert.equal(updates.length, input.state.players.length)
      assert.ok(updates.reduce((sum, u) => sum + u.visibleShipIds.length, 0) >= input.scenario.ships)
      assert.ok(updates.reduce((sum, u) => sum + u.planetObservations.length, 0) >= input.scenario.owned)
      return [input, counts(updates)]
    }),
  )
}

// INTENT: Rotate both seed and scenario so no scenario always runs first or last.
function* schedule(galaxies: BenchmarkCase[][]): Generator<BenchmarkCase> {
  for (let round = 0; round < 8; round++) {
    for (let i = 0; i < galaxies.length; i++) {
      const group = galaxies[(i + round) % galaxies.length]
      assert.ok(group !== undefined)
      for (let j = 0; j < group.length; j++) {
        const input: BenchmarkCase | undefined = group[(j + round + i) % group.length]
        assert.ok(input !== undefined)
        yield input
      }
    }
  }
}
