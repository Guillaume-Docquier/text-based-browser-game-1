import type { Order } from "shared/domain/orders/Order.ts"
import { useOrderMutations } from "@/lib/api/useOrderMutations.ts"
import { useActionTarget } from "./useActionTarget.ts"

export function useOrderAction(): {
  submit: (payload: Order, onSuccess?: () => void) => void
  cancel: (orderId: string, onSuccess?: () => void) => void
  isPending: boolean
  error: { message: string } | null
} {
  const target = useActionTarget()
  const { submit, cancel } = useOrderMutations()
  return {
    submit: (payload, onSuccess) => {
      if (target !== null) {
        cancel.reset()
        submit.mutate({ ...target, payload }, { onSuccess })
      }
    },
    cancel: (orderId, onSuccess) => {
      if (target !== null) {
        submit.reset()
        cancel.mutate({ ...target, orderId }, { onSuccess })
      }
    },
    isPending: submit.isPending || cancel.isPending,
    error: submit.error ?? cancel.error,
  }
}
