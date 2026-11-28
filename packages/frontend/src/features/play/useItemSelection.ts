import { useState } from "react"
import type { ItemId } from "shared/domain/world/Item.ts"

export function useItemSelection(eligible: readonly ItemId[]): { selected: ItemId[]; toggle: (id: ItemId, checked: boolean) => void } {
  const [draft, setDraft] = useState<ItemId[]>([])
  const selected = eligible.filter((id) => draft.includes(id))
  if (selected.length !== draft.length) {
    setDraft(selected)
  }
  return {
    selected,
    toggle: (id, checked) => {
      setDraft(checked ? [...selected, id] : selected.filter((other) => other !== id))
    },
  }
}
