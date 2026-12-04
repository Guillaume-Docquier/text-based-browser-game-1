import { execFileSync } from "node:child_process"
import path from "node:path"

const additionalSeeds = [1, 2, 3, 4, 5, 6, 7, 8]
const spiralGalaxy = ["galaxy", "spiral", "--grid", "--players", "16"]
const previews = [
  { args: ["cluster"], seed: 1234, name: "cluster" },
  { args: ["spiral"], seed: 1234, name: "spiral" },
  { args: ["galaxy", "cluster", "--grid", "--players", "16"], seed: 1234, name: "cluster-galaxy" },
  { args: spiralGalaxy, seed: 1234, name: "spiral-galaxy" },
  ...additionalSeeds.map((seed) => ({
    args: [...spiralGalaxy, "--no-systems"],
    seed,
    name: `spiral-galaxy-${seed}`,
  })),
]

for (const { args, seed, name } of previews) {
  const output = path.join(import.meta.dirname, "../previews", `${name}.svg`)
  execFileSync(process.execPath, [path.join(import.meta.dirname, "program.ts"), ...args, "--seed", String(seed), "--output", output], {
    stdio: "inherit",
  })
}
