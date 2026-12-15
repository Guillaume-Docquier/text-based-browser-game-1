import { useMutation } from "@tanstack/react-query"
import { useBackendApiClient } from "./BackendApiClientContext.tsx"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let tRPC and TanStack Query infer the mutation result.
export function useSubmitOrder() {
  const api = useBackendApiClient()
  return useMutation(api.gameplay.submitOrder.mutationOptions())
}
