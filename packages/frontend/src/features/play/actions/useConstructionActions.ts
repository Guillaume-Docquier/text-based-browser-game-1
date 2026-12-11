import type { BuildStructureOrderDetails } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import type { OrderId } from "shared/domain/orders/OrderId.ts"
import { useOrderMutations } from "@/lib/api/useOrderMutations.ts"
import { useActionTarget } from "./useActionTarget.ts"

export function useConstructionActions(): {
  submit: (order: BuildStructureOrderDetails, onSuccess: () => void) => void
  cancel: (orderId: OrderId) => void
  isPending: boolean
  error: { message: string } | null
} {
  const target = useActionTarget()
  const { submitOrder, cancelOrder } = useOrderMutations()
  return {
    submit: (order, onSuccess): void => {
      submitOrder.mutate({ ...target, ...order }, { onSuccess })
    },
    cancel: (orderId): void => {
      cancelOrder.mutate({ ...target, orderId })
    },
    isPending: submitOrder.isPending || cancelOrder.isPending,
    error: submitOrder.error ?? cancelOrder.error,
  }
}
