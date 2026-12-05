import path from "node:path"
import { Assert, Distance, mulberry32Prng, UnitOfDistance, Rng, type XY } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { Command } from "commander"
import { v5 } from "uuid"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { StarPreset } from "#shared/domain/world/stars/StarPreset.ts"
import { generateGalaxyAttributes } from "#shared/galaxy-creation/attributes/generateGalaxyAttributes.ts"
import { GalaxyCreationSettings } from "#shared/galaxy-creation/GalaxyCreationSettings.ts"
import { addMissingHomeSystems } from "#shared/galaxy-creation/home-planets/addMissingHomeSystems.ts"
import { generateHomePlanets } from "#shared/galaxy-creation/home-planets/generateHomePlanets.ts"
import { galaxyTopologyGenerator } from "#shared/galaxy-creation/topology/galaxyTopologyGenerator.ts"
import { generateSolSystem } from "../sol/generateSolSystem.ts"
import { placeSol } from "../sol/placeSol.ts"
import { createClusterCommand, type ClusterRenderOptions } from "./command-cluster.ts"
import { createSpiralCommand, type SpiralRenderOptions } from "./command-spiral.ts"
import { Parser } from "./Parser.ts"
import { SvgRenderer } from "./SvgRenderer.ts"
import { SystemSvgRenderer } from "./SystemSvgRenderer.ts"

const DEFAULT_CLUSTER_OUTPUT_PATH = Parser.filePath("generated/cluster-galaxy.svg")
const DEFAULT_SPIRAL_OUTPUT_PATH = Parser.filePath("generated/spiral-galaxy.svg")
const NB_SYSTEM_PREVIEWS = 4

type GalaxyOptions = {
  readonly grid?: boolean
  readonly players: number
  readonly systems: boolean
}

export function createGalaxyCommand(): Command {
  const command = new Command("galaxy")
    .description("Generate an SVG preview of galaxyTopologyGenerator output.")
    .option("--players <integer>", "number of home systems", Parser.nonNegativeInteger, 0)
    .option("--grid", "render the galaxy coordinate grid")
    .option("--no-systems", "write only the galaxy overview")

  const galaxyOptions = (): GalaxyOptions => command.opts<GalaxyOptions>()

  return command
    .addCommand(
      createClusterCommand({
        defaultOutputPath: DEFAULT_CLUSTER_OUTPUT_PATH,
        render: async (options) => {
          await renderGalaxy(options, galaxyOptions(), "Cluster", [`Standard deviation: ${SvgRenderer.formatNumber(options.radius / 4)}`])
        },
      }),
    )
    .addCommand(
      createSpiralCommand({
        defaultOutputPath: DEFAULT_SPIRAL_OUTPUT_PATH,
        render: async (options) => {
          await renderGalaxy(options, galaxyOptions(), "Spiral", [
            `Arms: ${options.armCount}`,
            `Arm size: ${SvgRenderer.formatNumber(options.armRadius)}`,
          ])
        },
      }),
    )
}

async function renderGalaxy(
  { output: outputPath, pointsGenerator, requestedPoints, radius, origin, seed }: ClusterRenderOptions | SpiralRenderOptions,
  { grid = false, players, systems }: GalaxyOptions,
  generatorName: string,
  details: readonly string[],
): Promise<void> {
  const size = radius * 2
  let generatedPointCount = 0
  const rng = Rng.create(mulberry32Prng(seed))
  const galaxyTopology = galaxyTopologyGenerator({
    size,
    rng,
    pointsGenerator: () => {
      const points = pointsGenerator({ rng })
      generatedPointCount = points.length
      return points
    },
  })
  const playerIds = Array.from({ length: players }, (_, i) => typedParse(PlayerIdSchema, v5(`player:${i}`, v5.URL)))
  const { topology, sol } = placeSol(galaxyTopology, rng)
  const topologyWithHomeSystems = addMissingHomeSystems(topology, sol, playerIds.length, rng)
  const unownedGalaxy = generateGalaxyAttributes({ galaxyTopology: topologyWithHomeSystems, rng })
  const galaxy = generateHomePlanets({ galaxy: generateSolSystem(unownedGalaxy, sol, rng), center: sol, playerIds, rng })
  const systemPoints = galaxy.systems.map((system) => system.star)
  const planetPoints = galaxy.systems.flatMap((system) => system.planets)
  const planetCountsPerSystem = galaxy.systems.map((system) => system.planets.length)
  const minPlanetsPerSystem = planetCountsPerSystem.length === 0 ? 0 : Math.min(...planetCountsPerSystem)
  const maxPlanetsPerSystem = planetCountsPerSystem.length === 0 ? 0 : Math.max(...planetCountsPerSystem)
  const averagePlanetsPerSystem = systemPoints.length === 0 ? 0 : planetPoints.length / systemPoints.length

  await SvgRenderer.renderToFile({
    outputPath,
    title: `${generatorName} galaxy generator output`,
    text: [
      `${generatorName} galaxy generator (seed: ${seed})`,
      `Systems: ${systemPoints.length} generated from ${generatedPointCount} points (${requestedPoints} requested)`,
      galaxyDensity(systemPoints, size),
      `Planets: ${planetPoints.length} | Per system: ${minPlanetsPerSystem} min / ${maxPlanetsPerSystem} max / ${SvgRenderer.formatNumber(averagePlanetsPerSystem, 2)} avg`,
      `Radius: ${SvgRenderer.formatNumber(radius)} | Origin: (${SvgRenderer.formatNumber(origin.x)}, ${SvgRenderer.formatNumber(origin.y)})`,
      details.join(" | "),
    ],
    summary: metalSummary(planetPoints),
    points: systemPoints,
    sol,
    homes: galaxy.systems.filter(({ planets }) => planets.some((p) => p.ownerPlayerId !== null)).map(({ star }) => star),
    boundary: { shape: "square", size },
    grid: grid ? { size } : undefined,
    origin,
  })

  if (!systems) {
    return
  }

  const solSystem = galaxy.systems.find(({ star }) => star.preset === StarPreset.SOL)
  Assert.isDefined(solSystem)
  const others = galaxy.systems.filter((system) => system !== solSystem)
  const sampledSystems = [solSystem, ...rng.draw(others, Math.min(NB_SYSTEM_PREVIEWS - 1, others.length)).drawn]
  await SystemSvgRenderer.renderToFile({
    outputPath: addFileNameSuffix(outputPath, "-systems"),
    title: `${generatorName} galaxy system samples`,
    systems: sampledSystems.map((system) => ({
      name: system.star.name,
      planets: system.planets.map((planet) => ({
        x: lightYearsToAstronomicalUnits(planet.x - system.star.x),
        y: lightYearsToAstronomicalUnits(planet.y - system.star.y),
        biome: planet.biome,
        size: planet.size,
      })),
    })),
  })
}

function galaxyDensity(stars: readonly XY[], size: number): string {
  const sectorWidth = GalaxyCreationSettings.REGION_SIZE_LIGHT_YEARS
  const columns = Math.ceil(size / sectorWidth)
  const first = Math.max(0, Math.floor(columns / 2) - 2)
  const end = Math.min(columns, first + 4)
  const isInner = (index: number): boolean => index >= first && index < end
  const occupied = new Set<number>()
  let inner = 0
  for (const star of stars) {
    const column = Math.floor(star.x / sectorWidth)
    const row = Math.floor(star.y / sectorWidth)
    occupied.add(row * columns + column)
    if (isInner(column) && isInner(row)) {
      inner++
    }
  }
  const innerCells = (Math.min(Math.ceil(size), end * sectorWidth) - first * sectorWidth) ** 2
  const outerCells = Math.ceil(size) ** 2 - innerCells
  return `${percent(occupied.size, columns ** 2)}% coverage | ${percent(inner, innerCells)}% inner density | ${percent(stars.length - inner, outerCells)}% outer density`
}

function percent(count: number, total: number): string {
  return SvgRenderer.formatNumber(total === 0 ? 0 : (100 * count) / total, 2)
}

function lightYearsToAstronomicalUnits(value: number): number {
  return Distance.in(Distance.create(value, UnitOfDistance.LIGHT_YEARS), UnitOfDistance.ASTRONOMICAL_UNITS)
}

function addFileNameSuffix(filePath: string, suffix: string): string {
  const extension = path.extname(filePath)
  return path.join(path.dirname(filePath), `${path.basename(filePath, extension)}${suffix}${extension}`)
}

function metalSummary(planets: readonly Planet[]): string {
  const deposits = planets.filter((planet) => planet.metalDeposit > 0)
  const percent = (100 * deposits.length) / planets.length
  const total = deposits.reduce((sum, planet) => sum + planet.metalDeposit, 0)
  return `Deposits: ${SvgRenderer.formatNumber(percent, 1)}% | ${total} metal`
}
