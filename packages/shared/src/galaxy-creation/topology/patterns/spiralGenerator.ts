import type { Rng, XY } from "@guillaume-docquier/tools-ts"
import { clusterGenerator } from "#shared/galaxy-creation/topology/patterns/clusterGenerator.ts"

const INNER_RADIUS_RATIO = 0.18
const CORNER_RADIUS_RATIO = Math.SQRT2
const CORE_SPREAD_FOR_95_PERCENT_WITHIN_RADIUS = 1 / Math.sqrt(-2 * Math.log(0.05))

export function spiralGenerator({
  origin,
  radius,
  nbPoints,
  rng,
  options: {
    corePointsRatio = 0.09,
    coreRadiusRatio = 0.4,
    armCount = 6,
    armRadius = 12,
    armClusterCount = 16,
    swirlStrength = 0.9 * Math.PI,
  } = {},
}: {
  origin: XY
  radius: number
  nbPoints: number
  rng: Rng
  options?: {
    corePointsRatio?: number | undefined
    coreRadiusRatio?: number | undefined
    armCount?: number | undefined
    armRadius?: number | undefined
    armClusterCount?: number | undefined
    swirlStrength?: number | undefined
  }
}): XY[] {
  const corePoints = Math.round(nbPoints * corePointsRatio)
  const points = clusterGenerator({
    origin,
    radius: radius * coreRadiusRatio,
    nbPoints: corePoints,
    rng,
    options: { spreadFactor: CORE_SPREAD_FOR_95_PERCENT_WITHIN_RADIUS },
  })

  const rotation = rng.normal(0, Math.PI)
  const armSpacing = (2 * Math.PI) / armCount
  const pointsPerCluster = (nbPoints - corePoints) / (armCount * armClusterCount)
  const radialStep = (CORNER_RADIUS_RATIO - INNER_RADIUS_RATIO) / armClusterCount

  for (let arm = 0; arm < armCount; arm++) {
    const armAngle = rotation + armSpacing * rng.normal(arm, 0.06)
    const twist = swirlStrength * rng.normal(1, 0.05)

    for (let cluster = 0; cluster < armClusterCount; cluster++) {
      const clusterStart = INNER_RADIUS_RATIO + radialStep * rng.normal(cluster, 0.12)
      const widthVariation = Math.abs(rng.normal(1, 0.16))
      const count = Math.round(rng.normal(pointsPerCluster, pointsPerCluster * 0.2))

      for (let i = 0; i < count; i++) {
        const fractionAlongCluster = rng.normal(i + 0.5, 0.65) / count
        const radiusRatio = clusterStart + radialStep * fractionAlongCluster
        const distance = radius * radiusRatio
        const angle = armAngle + twist * (1 - radiusRatio)
        const taper = Math.max(0, 1 - radiusRatio / CORNER_RADIUS_RATIO)
        const scatter = armRadius * widthVariation * (0.11 + 0.23 * taper ** 2)
        points.push({
          x: rng.normal(origin.x + distance * Math.cos(angle), scatter),
          y: rng.normal(origin.y + distance * Math.sin(angle), scatter),
        })
      }
    }
  }
  return points
}
