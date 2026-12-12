import { useMutation } from "@tanstack/react-query"
import { useBackendApiClient } from "./BackendApiClientContext.tsx"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Preserve the inferred tRPC mutation contracts.
export function useConstructionMutations() {
  const api = useBackendApiClient()
  return {
    submit: useMutation(api.gameplay.submitOrder.mutationOptions()),
    cancel: useMutation(api.gameplay.cancelOrder.mutationOptions()),
  }
}
