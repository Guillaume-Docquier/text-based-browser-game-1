import { Assert, type Rng, type XY } from "@guillaume-docquier/tools-ts"
import { galaxyCenter, radius } from "../home-planets/homeDistance.ts"
import { freeCells, nearestStarDistance } from "../topology/freeCells.ts"
import type { GalaxyTopology } from "../topology/galaxyTopologyGenerator.ts"

export function placeSol(topology: GalaxyTopology, rng: Rng): { topology: GalaxyTopology; sol: XY } {
  const center = galaxyCenter(topology)
  const eligible = (point: XY): boolean => {
    const distance = radius(point, center)
    return distance >= 5 && distance <= 7
  }
  const candidates = topology.systems.filter(({ star }) => eligible(star))
  if (candidates.length > 0) {
    const [system] = rng.draw(candidates, 1).drawn
    Assert.isDefined(system)
    system.planets = []
    return { topology, sol: system.star }
  }
  const cells = rng.shuffle(freeCells(topology, center, 7).filter(eligible))
  const [closest] = cells
    .map((point) => ({ point, distance: nearestStarDistance(point, topology) }))
    .sort((a, b) => a.distance - b.distance)
  Assert.isDefined(closest)
  const sol = closest.point
  return { topology: { ...topology, systems: [...topology.systems, { star: sol, planets: [] }] }, sol }
}
