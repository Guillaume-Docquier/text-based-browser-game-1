import { mkdtempDisposable, readdir, readFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { createGalaxyCommand } from "./command-galaxy.ts"

describe("map-gen galaxy", () => {
  it.each([
    { mode: "default", flags: [], files: ["custom-systems.svg", "custom.svg"] },
    { mode: "overview only", flags: ["--no-systems"], files: ["custom.svg"] },
  ])("should write the requested previews in $mode mode", async ({ flags, files }) => {
    // Arrange
    await using directory = await mkdtempDisposable(path.join(tmpdir(), "map-gen-"))
    const output = path.join(directory.path, "custom.svg")

    // Act
    await createGalaxyCommand().parseAsync(["spiral", ...flags, "--grid", "--players", "16", "--seed", "1234", "--output", output], {
      from: "user",
    })

    // Assert
    const svg = await readFile(output, "utf8")
    expect(svg.match(/<polygon aria-label="Sol"[^>]+fill="#ff3333"/g)).toHaveLength(1)
    expect(svg.match(/stroke="#ff3333"/g)).toHaveLength(16)
    expect(svg).toContain("% inner density |")
    expect(svg).toContain("Deposits: 28.4% | 12905 metal")
    expect((await readdir(directory.path)).sort()).toStrictEqual(files)
  })

  it("should preview Sol first and sample three other systems", async () => {
    // Arrange
    await using directory = await mkdtempDisposable(path.join(tmpdir(), "map-gen-"))
    const output = path.join(directory.path, "custom.svg")

    // Act
    await createGalaxyCommand().parseAsync(["cluster", "--seed", "1234", "--output", output], { from: "user" })

    // Assert
    const svg = await readFile(path.join(directory.path, "custom-systems.svg"), "utf8")
    const panels = Array.from(svg.matchAll(/>([^<]+) \| \d+ planets<\/text>/g), (match) => match[1])
    expect(panels).toHaveLength(4)
    expect(panels[0]).toBe("Sol")
    expect(new Set(panels).size).toBe(4)
    expect(svg).toContain("Sol | 8 planets")
  })
})
