import { useState, type ReactElement } from "react"
import type { Order } from "shared/domain/orders/Order.ts"
import { Button } from "@/components/button.tsx"
import type { CancelOrderAction } from "../actions/useCancelOrderAction.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { usePreviewRefund } from "./OrderPreviewContext.tsx"

export function CancelOrderButton({
  order,
  action,
  children,
}: {
  order: Order
  action: CancelOrderAction
  children: string
}): ReactElement {
  const { canChangeOrders } = usePlayGameContext()
  const disabled = !canChangeOrders || action.isPending
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  usePreviewRefund(!disabled && (hovered || focused) ? order.cost : undefined)

  return (
    <Button
      variant="outline"
      className="h-auto min-h-9 w-full whitespace-normal"
      disabled={disabled}
      onMouseEnter={() => {
        setHovered(true)
      }}
      onMouseLeave={() => {
        setHovered(false)
      }}
      onFocus={() => {
        setFocused(true)
      }}
      onBlur={() => {
        setFocused(false)
      }}
      onClick={() => {
        action.cancel(order.id)
      }}
    >
      {children}
    </Button>
  )
}
