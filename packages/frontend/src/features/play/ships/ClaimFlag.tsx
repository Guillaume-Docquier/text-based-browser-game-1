import type { ReactElement } from "react"
import { orderStyle } from "../orders/orderStyle.ts"
import type { Claim } from "./stationedShips.ts"

export function ClaimFlag({ state }: { state: Claim["state"] }): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 46" width="100%" height="100%">
      <path
        d="M2 42V6 Q7 0 18 4 T34 4 Q38 2 38 7 V29 Q32 35 22 31 T8 30 V42 A3 3 0 0 1 2 42Z"
        fill={orderStyle[state].color}
        stroke="#05080f"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}
