import { EventEmitter, on } from "node:events"
const SNAPSHOT_EVENT = "snapshot"

type SnapshotEvents<T> = { [SNAPSHOT_EVENT]: [T] }
type SubscriptionGroup<T> = {
  events: EventEmitter<SnapshotEvents<T>>
  read: () => Promise<T>
  reading: boolean
  refreshRequested: boolean
}

export class SnapshotSubscriptions<Key, T> {
  private readonly subscriptions = new Map<Key, SubscriptionGroup<T>>()
  private ready = false

  public async *subscribe(key: Key, read: () => Promise<T>, signal?: AbortSignal): AsyncGenerator<T> {
    const group = this.subscriptions.getOrInsertComputed(key, () => ({
      events: new EventEmitter<SnapshotEvents<T>>().setMaxListeners(0),
      read,
      reading: false,
      refreshRequested: false,
    }))

    try {
      const snapshots = on(group.events, SNAPSHOT_EVENT, { signal })
      void this.refresh(key)
      for await (const [snapshot] of snapshots) {
        yield snapshot
      }
    } finally {
      this.removeIfIdle(key)
    }
  }

  public listenerReady(): void {
    this.ready = true
    this.refreshMatching(() => true)
  }

  public refreshMatching(matches: (key: Key) => boolean): void {
    for (const key of this.subscriptions.keys()) {
      if (matches(key)) {
        void this.refresh(key)
      }
    }
  }

  public async refresh(key: Key): Promise<void> {
    const group = this.subscriptions.get(key)
    if (!this.ready || group === undefined) {
      return
    }

    group.refreshRequested = true
    if (group.reading) {
      return
    }

    group.reading = true
    try {
      while (group.refreshRequested && group.events.listenerCount(SNAPSHOT_EVENT) > 0) {
        group.refreshRequested = false
        const snapshot = await group.read()
        group.events.emit(SNAPSHOT_EVENT, snapshot)
      }
    } finally {
      group.reading = false
      this.removeIfIdle(key)
    }
  }

  private removeIfIdle(key: Key): void {
    const group = this.subscriptions.get(key)
    if (group?.reading === false && group.events.listenerCount(SNAPSHOT_EVENT) === 0) {
      this.subscriptions.delete(key)
    }
  }
}
