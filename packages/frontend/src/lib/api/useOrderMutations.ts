import { useMutation } from "@tanstack/react-query"
import { useBackendApiClient } from "@/lib/api/BackendApiClientContext.tsx"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Preserve the inferred API mutation contracts.
export function useOrderMutations() {
  const api = useBackendApiClient()
  return {
    submitOrder: useMutation(api.gameplay.submitOrder.mutationOptions()),
    cancelOrder: useMutation(api.gameplay.cancelOrder.mutationOptions()),
  }
}
