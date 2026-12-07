import { Assert } from "@guillaume-docquier/tools-ts"

type Observer<T> = { onData: (data: T) => void; onError: (error: unknown) => void }
export type SubscriptionReader<T> = Disposable & { next: () => Promise<T> }

export function subscriptionReader<T>(subscribe: (observer: Observer<T>) => { unsubscribe: () => void }): SubscriptionReader<T> {
  let subscription: { unsubscribe: () => void }
  const snapshots = new ReadableStream<T>({
    start(controller): void {
      subscription = subscribe({
        onData: (snapshot) => {
          controller.enqueue(snapshot)
        },
        onError: (error) => {
          controller.error(error)
        },
      })
    },
  })
  const reader = snapshots.getReader()
  return {
    next: async () => {
      const snapshot = await reader.read()
      Assert.isDefined(snapshot.value)
      return snapshot.value
    },
    [Symbol.dispose]() {
      subscription.unsubscribe()
    },
  }
}
