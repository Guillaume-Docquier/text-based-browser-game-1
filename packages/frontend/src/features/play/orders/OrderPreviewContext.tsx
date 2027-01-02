import { Assert } from "@guillaume-docquier/tools-ts"
import { createContext, type PropsWithChildren, type ReactElement, useContext, useLayoutEffect, useState } from "react"
import type { OrderDetails } from "shared/domain/orders/OrderDetails.ts"
import type { Credits } from "shared/domain/players/Credits.ts"

type Draft = { details: OrderDetails; cost: Credits | undefined }
type OrderPreviewContextValue = {
  draft: Draft | undefined
  refund: Credits | undefined
  setRefund: (refund: Credits | undefined) => void
  setDraft: (draft: Draft | undefined) => void
}

const OrderPreviewContext = createContext<OrderPreviewContextValue | undefined>(undefined)

export function OrderPreviewProvider({ children }: PropsWithChildren): ReactElement {
  const [draft, setDraft] = useState<Draft>()
  const [refund, setRefund] = useState<Credits>()
  return <OrderPreviewContext.Provider value={{ draft, setDraft, refund, setRefund }}>{children}</OrderPreviewContext.Provider>
}

function useOrderPreviewContext(): OrderPreviewContextValue {
  const context = useContext(OrderPreviewContext)
  Assert.isDefined(context)
  return context
}

export function useOrderDraft(): Draft | undefined {
  return useOrderPreviewContext().draft
}

export function usePreviewOrder(details: OrderDetails | undefined, cost: Credits | undefined): void {
  const { setDraft } = useOrderPreviewContext()
  useLayoutEffect(() => {
    if (details === undefined) {
      return
    }

    setDraft({ details, cost })
    return (): void => {
      setDraft(undefined)
    }
  }, [details, cost, setDraft])
}

export function usePreviewedCreditChange(): number {
  const { draft, refund } = useOrderPreviewContext()
  const drafted: number = draft?.cost ?? 0
  return refund ?? -drafted
}

export function usePreviewRefund(cost: Credits | undefined): void {
  const { setRefund } = useOrderPreviewContext()
  useLayoutEffect(() => {
    if (cost === undefined || cost === 0) {
      return
    }

    setRefund(cost)
    return (): void => {
      setRefund(undefined)
    }
  }, [cost, setRefund])
}
