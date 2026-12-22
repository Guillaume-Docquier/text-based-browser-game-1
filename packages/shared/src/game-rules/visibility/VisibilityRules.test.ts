import { describe, expect, it } from "vitest"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { createPlanetObservationStub } from "#shared/domain/observations/PlanetObservation.stub.ts"
import { createStarObservationStub } from "#shared/domain/observations/StarObservation.stub.ts"
import { ObservationState, VisibilityRules } from "./VisibilityRules.ts"

describe("VisibilityRules.state", () => {
  it.each([
    { description: "no observation", observation: undefined, expected: ObservationState.UNKNOWN },
    { description: "no stored observation", observation: null, expected: ObservationState.UNKNOWN },
    {
      description: "currently in vision",
      observation: createStarObservationStub({ observedTurn: 14, visibleAtObservation: true }),
      expected: ObservationState.VISIBLE,
    },
    {
      description: "survey only",
      observation: createPlanetObservationStub({ observedTurn: 14, visibleAtObservation: false }),
      expected: ObservationState.EXPLORED,
    },
    {
      description: "left vision",
      observation: createPlanetObservationStub({ observedTurn: 4, visibleAtObservation: true }),
      expected: ObservationState.EXPLORED,
    },
    {
      description: "previous survey",
      observation: createStarObservationStub({ observedTurn: 4, visibleAtObservation: false }),
      expected: ObservationState.EXPLORED,
    },
  ])("should return $expected for $description", ({ observation, expected }) => {
    // Arrange
    const turn = TurnNumber.create(14)
    // Act
    const state = VisibilityRules.state(observation, turn)
    // Assert
    expect(state).toBe(expected)
  })
})

describe("VisibilityRules.age", () => {
  it.each([
    { observedTurn: 14, age: 0 },
    { observedTurn: 4, age: 10 },
  ])("should count $age elapsed turns since turn $observedTurn", ({ observedTurn, age }) => {
    // Arrange
    const turn = TurnNumber.create(14)
    // Act
    const elapsed = VisibilityRules.age(TurnNumber.create(observedTurn), turn)
    // Assert
    expect(elapsed).toBe(age)
  })
})
