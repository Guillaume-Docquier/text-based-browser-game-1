import { useState } from "react"
import type { InventoryChoices, InventoryOrder } from "shared/domain/orders/inventoryRules.ts"
import type { ItemId } from "shared/domain/world/Item.ts"
import type { OutputOwnership } from "shared/domain/world/warehouse.ts"
import { useEditorDraft, usePlayGameContext } from "./PlayContext.tsx"

type Source<T> = T extends InventoryOrder ? Omit<T, "itemIds" | "output"> : never

export function useInventoryDraft(source: Source<InventoryOrder>): {
  selected: ItemId[]
  choices: InventoryChoices
  output: OutputOwnership | undefined
  canSubmit: boolean
  toggle: (id: ItemId, checked: boolean) => void
  setOutput: (value: OutputOwnership) => void
} {
  const { planning } = usePlayGameContext()
  const { order, publish } = useEditorDraft()
  const [preference, setPreference] = useState<OutputOwnership>("owner")
  const selected = order !== undefined && "itemIds" in order ? order.itemIds : []
  const choices = planning.inventoryChoices({ ...source, itemIds: selected })
  const output = choices.outputs.includes(preference) ? preference : choices.outputs[0]

  function update(ids: ItemId[], ownership: OutputOwnership | undefined): void {
    if (ids.length === 0) {
      publish(undefined)
    } else if (source.type === "refining" || source.type === "unload") {
      if (ownership !== undefined) {
        publish({ ...source, itemIds: ids, output: ownership })
      }
    } else {
      publish({ ...source, itemIds: ids })
    }
  }

  return {
    selected: choices.selectedItemIds,
    choices,
    output,
    canSubmit: order !== undefined && order === planning.draft?.order,
    toggle: (id, checked) => {
      update(checked ? [...selected, id] : selected.filter((other) => other !== id), output)
    },
    setOutput: (value) => {
      setPreference(value)
      update(selected, value)
    },
  }
}
