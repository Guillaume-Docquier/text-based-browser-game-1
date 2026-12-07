import type { GameDetails, PlayerView } from "@api-types"
import { Link } from "@tanstack/react-router"
import { Rocket } from "lucide-react"
import { useState, type ReactElement } from "react"
import type { OrderEffect } from "shared/domain/orders/orderRules.ts"
import { SHIP_NAMES, type ShipType, type ShipId } from "shared/domain/world/ships/Ship.ts"
import type { TravelBody } from "shared/domain/world/ships/travel.ts"
import { Button, buttonVariants } from "@/components/button.tsx"
import type { InventoryProjection } from "../inventoryProjection.ts"
import type { PlayerPlanning } from "../planPlayerView.ts"
import { CargoManifest } from "./CargoManifest.tsx"
import { ShipClaim } from "./ShipClaim.tsx"
import { ShipLoad } from "./ShipLoad.tsx"
import { ShipUnload } from "./ShipUnload.tsx"

export function StationedShips({
  body,
  ships,
  players,
  moveFor,
  launches,
  consumptions,
  inventory,
}: {
  inventory?: InventoryProjection
  body: Pick<TravelBody, "kind" | "id" | "name" | "coordinates">
  consumptions?: ReadonlyArray<{ shipId: ShipId; status: "Draft" | "Planned" }>
  launches?: ReadonlyArray<Extract<OrderEffect, { type: "launchShip" }> & { status: "Draft" | "Planned" }>
  ships: ReadonlyArray<
    Pick<
      PlayerView["ships"][number],
      | "id"
      | "type"
      | "planetId"
      | "starId"
      | "ownerPlayerId"
      | "currentSpeed"
      | "thrust"
      | "emptyMass"
      | "cargoSize"
      | "occupiedSlots"
      | "cargo"
    >
  >
  moveFor?: {
    gameId: GameDetails["id"]
    playerId: PlayerView["player"]["id"]
    claimOrders?: PlayerPlanning["claimOrders"]
    loadOrders?: PlayerPlanning["loadOrders"]
    unloadOrders?: PlayerPlanning["unloadOrders"]
  }
  players: GameDetails["players"]
}): ReactElement | null {
  const [selectedId, setSelectedId] = useState<ShipId>()
  const label = `Ships at this ${body.kind}`
  const stationed = ships.filter((ship) => (body.kind === "star" ? ship.starId : ship.planetId) === body.id)
  if (stationed.length === 0 && (launches?.length ?? 0) === 0) {
    return null
  }
  const selected = stationed.find((ship) => ship.id === selectedId)
  const owner = players.find((player) => player.id === selected?.ownerPlayerId)
  return (
    <section aria-label={label} className="rounded-xl border border-border/70 bg-card px-5 py-4">
      <h2 className="font-heading text-lg font-semibold">{label}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {stationed.map((ship) => (
          <Button
            key={ship.id}
            variant={ship.id === selectedId ? "secondary" : "outline"}
            size="sm"
            aria-pressed={ship.id === selectedId}
            onClick={() => {
              setSelectedId(ship.id)
            }}
          >
            <ShipLabel type={ship.type} /> {ship.id}
            {consumptions
              ?.filter((effect) => effect.shipId === ship.id)
              .map(({ status }) => (
                <span key={status} className="text-xs font-normal">
                  {status} · Consumed if claim succeeds
                </span>
              ))}
          </Button>
        ))}
        {launches?.map(({ buildingId, shipType, status }) => (
          <span
            key={buildingId}
            role="group"
            aria-label={`${status} ${SHIP_NAMES[shipType].toLowerCase()}`}
            className={buttonVariants({ variant: "outline", size: "sm", className: "cursor-default border-dashed" })}
          >
            <ShipLabel type={shipType} />
            <span className="text-xs font-normal text-muted-foreground">{status}</span>
          </span>
        ))}
      </div>
      {selected !== undefined && (
        <section key={selected.id} aria-label="Ship details" className="mt-4 border-t border-border/60 pt-3">
          <h3 className="font-heading font-semibold">
            {SHIP_NAMES[selected.type]} {selected.id}
          </h3>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSelectedId(undefined)
            }}
          >
            Close ship details
          </Button>
          <dl className="mt-1 divide-y divide-border/50">
            {[
              ["Owner", owner?.alias ?? selected.ownerPlayerId],
              ["Location", `${body.name} · ${body.coordinates}`],
              ["Type", SHIP_NAMES[selected.type]],
              ["Thrust", selected.thrust],
              ["Empty mass", selected.emptyMass],
              ["Current speed", `${Number(selected.currentSpeed.toFixed(2))} LY/turn`],
              ["Cargo capacity", `${selected.cargoSize} ${selected.cargoSize === 1 ? "slot" : "slots"}`],
              [
                "Cargo",
                selected.occupiedSlots === 0
                  ? "Empty"
                  : `${selected.occupiedSlots} ${selected.occupiedSlots === 1 ? "slot" : "slots"} occupied`,
              ],
            ].map(([name, value]) => (
              <div key={name} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
                <dt className="text-muted-foreground">{name}</dt>
                <dd className="break-words text-right font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {moveFor !== undefined && selected.ownerPlayerId === moveFor.playerId && selected.cargo.length > 0 && (
            <ShipUnload shipId={selected.id} body={body} />
          )}
          <CargoManifest
            rows={inventory?.({ kind: "cargo", shipId: selected.id }) ?? selected.cargo.map((item) => ({ item }))}
            players={players}
          />
          {moveFor !== undefined && selected.ownerPlayerId === moveFor.playerId && selected.planetId !== null && (
            <ShipLoad shipId={selected.id} planetId={selected.planetId} />
          )}
          {moveFor !== undefined &&
            selected.ownerPlayerId === moveFor.playerId &&
            selected.type === "COLONY_SHIP" &&
            selected.planetId !== null && <ShipClaim shipId={selected.id} planetId={selected.planetId} />}
          {moveFor !== undefined &&
            selected.ownerPlayerId === moveFor.playerId &&
            moveFor.claimOrders?.some((order) => order.shipId === selected.id) !== true &&
            moveFor.loadOrders?.some((o) => o.shipId === selected.id) !== true &&
            moveFor.unloadOrders?.some((o) => o.shipId === selected.id) !== true && (
              <Link
                to="/games/$gameId/play/ships"
                params={{ gameId: moveFor.gameId }}
                search={{ shipId: selected.id }}
                className={buttonVariants({ size: "sm", variant: "outline", className: "mt-3" })}
              >
                Move
              </Link>
            )}
        </section>
      )}
    </section>
  )
}

function ShipLabel({ type }: { type: ShipType }): ReactElement {
  return (
    <>
      <Rocket aria-hidden="true" />
      {SHIP_NAMES[type]}
    </>
  )
}
