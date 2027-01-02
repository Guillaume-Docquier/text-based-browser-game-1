import { Result } from "@guillaume-docquier/tools-ts"

export function noOrderCancellationValidationNeeded(): Result<void, never> {
  return Result.Success(undefined)
}
