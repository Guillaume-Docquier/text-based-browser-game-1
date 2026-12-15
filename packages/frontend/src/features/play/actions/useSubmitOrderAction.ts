import type { OrderDetails } from "shared/domain/orders/OrderDetails.ts"
import { useSubmitOrder } from "@/lib/api/useSubmitOrder.ts"
import { useActionTarget } from "./useActionTarget.ts"

export type SubmitOrderAction = {
  submit: (details: OrderDetails) => void
  isPending: boolean
  error: { message: string } | null
}

export function useSubmitOrderAction(): SubmitOrderAction {
  const target = useActionTarget()
  const { mutate, isPending, error } = useSubmitOrder()
  return {
    submit: (details): void => {
      mutate({ ...target, ...details })
    },
    isPending,
    error,
  }
}
