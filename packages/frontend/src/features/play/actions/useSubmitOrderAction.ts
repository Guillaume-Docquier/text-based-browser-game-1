import type { OrderDetails } from "shared/domain/orders/OrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { useSubmitOrder } from "@/lib/api/useSubmitOrder.ts"
import { useActionTarget } from "./useActionTarget.ts"

type SubmissionCallbacks = {
  onSuccess: () => void
  onError: (error: { message: string }) => void
}

export type SubmitOrderAction = {
  submit: (details: OrderDetails, callbacks?: SubmissionCallbacks) => void
  isPending: boolean
  error: { message: string } | null
}

export function useSubmitOrderAction(): SubmitOrderAction {
  const target = useActionTarget()
  const { mutate, isPending, error, variables } = useSubmitOrder()
  return {
    submit: (details, callbacks): void => {
      mutate({ ...target, ...details }, callbacks)
    },
    isPending,
    error: variables?.type === OrderType.TRANSFER_CARGO ? null : error,
  }
}
