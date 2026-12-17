import { v5 } from "uuid"

export function makeDeterministicId(ref: string): string {
  return v5(ref, v5.URL)
}
