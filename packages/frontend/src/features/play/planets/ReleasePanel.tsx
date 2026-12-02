import { useState, type ReactElement } from "react"
import { itemName, type Item, type ItemId } from "shared/domain/world/Item.ts"
import type { ReleaseOrder } from "shared/domain/world/ReleaseOrder.ts"
import { Button } from "@/components/button.tsx"

export type ReleasePanelProps = {
  colony: string
  dropOff: readonly Item[]
  orders: readonly ReleaseOrder[]
  open: boolean
  pending: boolean
  error?: string
  submit: (ids: ItemId[], onSuccess: () => void) => void
  cancel: (id: string) => void
}

export function ReleasePanel({ colony, dropOff, orders, open, pending, error, submit, cancel }: ReleasePanelProps): ReactElement {
  const [draft, setDraft] = useState<ItemId[]>([])
  const committed = new Set(orders.flatMap((order) => order.itemIds))
  const available = dropOff.filter((item) => !committed.has(item.id))
  const selected = available.filter((item) => draft.includes(item.id)).map((item) => item.id)
  if (selected.length !== draft.length) {
    setDraft(selected)
  }
  return (
    <section aria-label="Release items" className="min-w-0 space-y-3 rounded-xl border border-border/70 bg-card px-5 py-4">
      <h2 className="font-heading text-lg font-semibold">Release items</h2>
      {available.length > 0 && (
        <fieldset disabled={!open || pending} className="space-y-2">
          <legend className="mb-2 text-sm">Choose items from private drop-off</legend>
          {available.map((item) => (
            <label key={item.id} className="flex items-start gap-2 break-all text-sm">
              <input
                type="checkbox"
                className="mt-1"
                aria-label={`Release ${itemName(item.type)} ${item.id}`}
                checked={selected.includes(item.id)}
                onChange={(e) => {
                  setDraft(e.target.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id))
                }}
              />
              {itemName(item.type)} {item.id}
            </label>
          ))}
          <Button
            size="sm"
            disabled={selected.length === 0}
            onClick={() => {
              submit(selected, () => {
                setDraft([])
              })
            }}
          >
            Release to public pickup
          </Button>
        </fieldset>
      )}
      {available.length === 0 && <p className="text-sm text-muted-foreground">No uncommitted items in private drop-off.</p>}
      {orders.map((order) => (
        <section key={order.id} aria-label="Planned release" className="space-y-2 rounded-md border border-border p-3">
          <h3 className="text-sm font-semibold">Planned release</h3>
          <p className="text-sm">{colony} · Private drop-off → Public pickup</p>
          <ul className="space-y-1 break-all text-sm">
            {order.itemIds.map((id) => (
              <li key={id}>
                {itemName(dropOff.find((i) => i.id === id)?.type ?? "METAL")} {id}
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            variant="outline"
            disabled={!open || pending}
            onClick={() => {
              cancel(order.id)
            }}
          >
            Cancel release
          </Button>
        </section>
      ))}
      {error !== undefined && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  )
}
