import { useMutation } from "@tanstack/react-query"
import { useBackendApiClient } from "@/lib/api/BackendApiClientContext.tsx"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let tRPC infer the mutation contract.
export function useSetMineOutput() {
  const api = useBackendApiClient()
  return useMutation(api.gameplay.setMineOutput.mutationOptions())
}
