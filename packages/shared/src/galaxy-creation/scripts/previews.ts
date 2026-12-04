import { execFileSync } from "node:child_process"
import path from "node:path"

const seeds = [1234, 1, 2, 3, 4, 5, 6, 7, 8]
const previews = [
  { args: ["cluster"], seed: 1234, name: "cluster" },
  { args: ["spiral"], seed: 1234, name: "spiral" },
  { args: ["galaxy", "cluster", "--grid", "--players", "16"], seed: 1234, name: "cluster-galaxy" },
  ...seeds.map((seed) => ({
    args: ["galaxy", "spiral", "--grid", "--players", "16"],
    seed,
    name: seed === 1234 ? "spiral-galaxy" : `spiral-galaxy-${seed}`,
  })),
]

for (const { args, seed, name } of previews) {
  const output = path.join(import.meta.dirname, "../previews", `${name}.svg`)
  execFileSync(process.execPath, [path.join(import.meta.dirname, "program.ts"), ...args, "--seed", String(seed), "--output", output], {
    stdio: "inherit",
  })
}
