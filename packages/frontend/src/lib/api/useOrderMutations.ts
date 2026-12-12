import { useMutation } from "@tanstack/react-query"
import { useBackendApiClient } from "@/lib/api/BackendApiClientContext.tsx"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let tRPC and TanStack Query infer the work.
export function useOrderMutations() {
  const api = useBackendApiClient()
  return {
    submit: useMutation(api.gameplay.submitOrder.mutationOptions()),
    cancel: useMutation(api.gameplay.cancelOrder.mutationOptions()),
  }
}
