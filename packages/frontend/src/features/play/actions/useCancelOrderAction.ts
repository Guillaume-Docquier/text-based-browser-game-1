import type { OrderId } from "shared/domain/orders/OrderId.ts"
import { useCancelOrder } from "@/lib/api/useCancelOrder.ts"
import { useActionTarget } from "./useActionTarget.ts"

export type CancelOrderAction = {
  cancel: (orderId: OrderId) => void
  isPending: boolean
  error: { message: string } | null
}

export function useCancelOrderAction(): CancelOrderAction {
  const target = useActionTarget()
  const { mutate, isPending, error } = useCancelOrder()
  return {
    cancel: (orderId): void => {
      mutate({ ...target, orderId })
    },
    isPending,
    error,
  }
}
