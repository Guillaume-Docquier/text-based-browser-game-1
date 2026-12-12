import type { BuildStructureOrderDetails } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import type { OrderId } from "shared/domain/orders/OrderId.ts"
import { useOrderMutations } from "@/lib/api/useOrderMutations.ts"
import { useActionTarget } from "./useActionTarget.ts"

export function useConstructionActions(): {
  submit: (details: BuildStructureOrderDetails, onSuccess: () => void) => void
  cancel: (id: OrderId) => void
  clearError: () => void
  isPending: boolean
  error: string | undefined
} {
  const target = useActionTarget()
  const { submit, cancel } = useOrderMutations()

  return {
    submit: (details, onSuccess): void => {
      cancel.reset()
      submit.mutate({ ...target, ...details }, { onSuccess })
    },
    cancel: (orderId): void => {
      submit.reset()
      cancel.mutate({ ...target, orderId })
    },
    clearError: (): void => {
      submit.reset()
      cancel.reset()
    },
    isPending: submit.isPending || cancel.isPending,
    error: submit.error?.message ?? cancel.error?.message,
  }
}
