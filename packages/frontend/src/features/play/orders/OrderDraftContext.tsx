import { Assert } from "@guillaume-docquier/tools-ts"
import { createContext, type PropsWithChildren, type ReactElement, useContext, useLayoutEffect, useState } from "react"
import type { OrderDetails } from "shared/domain/orders/OrderDetails.ts"
import type { Credits } from "shared/domain/players/Credits.ts"

type Draft = { details: OrderDetails; cost: Credits }
type OrderDraftContextValue = {
  draft: Draft | undefined
  setDraft: (draft: Draft | undefined) => void
}

const OrderDraftContext = createContext<OrderDraftContextValue | undefined>(undefined)

export function OrderDraftProvider({ children }: PropsWithChildren): ReactElement {
  const [draft, setDraft] = useState<Draft>()
  return <OrderDraftContext.Provider value={{ draft, setDraft }}>{children}</OrderDraftContext.Provider>
}

function useOrderDraftContext(): OrderDraftContextValue {
  const context = useContext(OrderDraftContext)
  Assert.isDefined(context)
  return context
}

export function useOrderDraft(): Draft | undefined {
  return useOrderDraftContext().draft
}

export function usePreviewOrder(details: OrderDetails | undefined, cost: Credits | undefined): void {
  const { setDraft } = useOrderDraftContext()
  useLayoutEffect(() => {
    if (details === undefined || cost === undefined) {
      return
    }

    setDraft({ details, cost })
    return (): void => {
      setDraft(undefined)
    }
  }, [details, cost, setDraft])
}
