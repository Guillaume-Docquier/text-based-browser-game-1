import { mkdtempDisposable, readdir, readFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { createGalaxyCommand } from "./command-galaxy.ts"

describe("map-gen galaxy", () => {
  it("should write the galaxy to the requested path and the system samples beside it", async () => {
    // Arrange
    await using directory = await mkdtempDisposable(path.join(tmpdir(), "map-gen-"))
    const output = path.join(directory.path, "custom.svg")

    // Act
    await createGalaxyCommand().parseAsync(["spiral", "--grid", "--players", "16", "--seed", "1234", "--output", output], { from: "user" })

    // Assert
    const svg = await readFile(output, "utf8")
    expect(svg.match(/stroke="#ff3333"/g)).toHaveLength(16)
    expect(svg).toContain("% inner density |")
    expect((await readdir(directory.path)).sort()).toStrictEqual(["custom-systems.svg", "custom.svg"])
  })
})
