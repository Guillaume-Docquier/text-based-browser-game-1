import type { BuildStructureOrderDetails } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import type { OrderId } from "shared/domain/orders/OrderId.ts"
import { useConstructionMutations } from "@/lib/api/useConstructionMutations.ts"
import { useActionTarget } from "./useActionTarget.ts"

export type ConstructionActions = {
  submit: (order: BuildStructureOrderDetails, onSuccess: () => void) => void
  cancel: (id: OrderId) => void
  pending: boolean
  error: string | undefined
}

export function useConstructionActions(): ConstructionActions {
  const target = useActionTarget()
  const { submit, cancel } = useConstructionMutations()
  return {
    submit: (order, onSuccess): void => {
      cancel.reset()
      submit.mutate({ ...target, ...order }, { onSuccess })
    },
    cancel: (orderId): void => {
      submit.reset()
      cancel.mutate({ ...target, orderId })
    },
    pending: submit.isPending || cancel.isPending,
    error: submit.error?.message ?? cancel.error?.message,
  }
}
