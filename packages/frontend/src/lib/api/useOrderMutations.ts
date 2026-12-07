import { useMutation } from "@tanstack/react-query"
import { useBackendApiClient } from "./BackendApiClientContext.tsx"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let tRPC infer both mutation contracts.
export function useOrderMutations() {
  const api = useBackendApiClient()
  const submit = useMutation(api.gameplay.submitOrder.mutationOptions())
  const cancel = useMutation(api.gameplay.cancelOrder.mutationOptions())
  return { submit, cancel }
}
