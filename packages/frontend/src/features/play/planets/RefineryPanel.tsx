import type { GameDetails } from "@api-types"
import type { ReactElement } from "react"
import type { BuildingId } from "shared/domain/world/buildings/Building.ts"
import { itemName, type Metal, type ItemId } from "shared/domain/world/Item.ts"
import type { RefiningRecipe } from "shared/domain/world/refiningRecipe.ts"
import { OutputOwnershipSchema, type OutputOwnership } from "shared/domain/world/warehouse.ts"
import { Button } from "@/components/button.tsx"
import type { RefineOrder } from "../planPlayerView.ts"
import { useInventoryDraft } from "../useInventoryDraft.ts"
import { HaulHistory } from "./HaulHistory.tsx"

export type RefineryPlanning = {
  metals: readonly Metal[]
  orders: readonly RefineOrder[]
  players: GameDetails["players"]
  open: boolean
  pending: boolean
  error: string | undefined
  submit: (id: BuildingId, ids: ItemId[], output: OutputOwnership) => void
  cancel: (id: string) => void
}
export function RefineryPanel({
  plan,
  id,
  site,
  recipe,
  buildingName = "Refinery",
}: {
  plan: RefineryPlanning
  id: BuildingId
  site: number
  recipe: RefiningRecipe
  buildingName?: string
}): ReactElement {
  const order = plan.orders.find((o) => o.buildingId === id)
  const { choices, selected, toggle, output, setOutput, canSubmit } = useInventoryDraft({ type: "refining", buildingId: id })
  const inputCount = recipe.inputCount
  const metals = plan.metals.filter((metal) => choices.itemIds.includes(metal.id))
  const inputName = itemName(recipe.input)
  const outputName = itemName(recipe.output)
  const inputsLabel = inputName.toLowerCase() + (inputCount === 1 ? "" : "s")
  return (
    <section aria-label={buildingName === "Refinery" ? buildingName : `${buildingName} refining`} className="space-y-3 px-4 py-3 text-sm">
      <h3 className="font-heading font-semibold">
        {buildingName} · Hex {site + 1}
      </h3>
      {order === undefined ? (
        <fieldset disabled={!plan.open || plan.pending} className="space-y-2">
          <legend>
            Choose {inputCount} {inputsLabel} you own in this warehouse
          </legend>
          {metals.map((m) => (
            <div key={m.id}>
              <label className="flex items-start gap-2 break-all">
                <input
                  type="checkbox"
                  aria-label={`Refine ${inputName} ${m.id}`}
                  checked={selected.includes(m.id)}
                  onChange={(e) => {
                    toggle(m.id, e.target.checked)
                  }}
                />
                {inputName} {m.id} {selected.includes(m.id) && <small>Draft</small>}
              </label>
              <span>Producer {plan.players.find((p) => p.id === m.producerPlayerId)?.alias ?? m.producerPlayerId}</span>
              <details>
                <summary>Inspect hauling</summary>
                <HaulHistory legs={m.haulHistory} players={plan.players} />
              </details>
            </div>
          ))}
          <label>
            {outputName} output{" "}
            <select
              className="rounded border bg-background p-1"
              value={output}
              onChange={(e) => {
                setOutput(OutputOwnershipSchema.parse(e.target.value))
              }}
            >
              {choices.outputs.map((option) => (
                <option key={option} value={option}>
                  {option === "public" ? "Public" : "Owned"}
                </option>
              ))}
            </select>
          </label>
          <p>
            {selected.length} of {inputCount} {inputsLabel} selected
          </p>
          <Button
            size="sm"
            disabled={!canSubmit}
            onClick={() => {
              if (output !== undefined) {
                plan.submit(id, selected, output)
              }
            }}
          >
            Refine into {outputName.toLowerCase()}
          </Button>
        </fieldset>
      ) : (
        <PlannedRefinement order={order} site={site} plan={plan} recipe={recipe} />
      )}
      {plan.error !== undefined && <p role="alert">{plan.error}</p>}
    </section>
  )
}

function PlannedRefinement({
  order,
  site,
  plan,
  recipe,
}: {
  order: RefineOrder
  site: number
  plan: RefineryPlanning
  recipe: RefiningRecipe
}): ReactElement {
  return (
    <section aria-label="Planned refinement" className="space-y-2">
      <h4>Planned refinement · Hex {site + 1}</h4>
      <ul>
        {order.itemIds.map((i) => (
          <li className="break-all" key={i}>
            {itemName(recipe.input)} {i}
          </li>
        ))}
      </ul>
      <p>
        {itemName(recipe.output)} output · {order.output === "public" ? "Public" : "Owned"}
      </p>
      <Button
        size="sm"
        disabled={!plan.open || plan.pending}
        onClick={() => {
          plan.cancel(order.id)
        }}
      >
        Cancel refinement
      </Button>
    </section>
  )
}
