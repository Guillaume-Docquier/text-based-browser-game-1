import { EventEmitter, on } from "node:events"

type Audience<Scope, Snapshot> = {
  scope: Scope
  events: EventEmitter<{ snapshot: [Snapshot] }>
  reading: boolean
  refreshRequested: boolean
}

export class SnapshotSubscriptions<Scope, Snapshot> {
  private readonly audiences = new Map<string, Audience<Scope, Snapshot>>()
  private readonly key: (scope: Scope) => string
  private readonly read: (scope: Scope) => Promise<Snapshot>
  private ready = false

  public constructor(key: (scope: Scope) => string, read: (scope: Scope) => Promise<Snapshot>) {
    this.key = key
    this.read = read
  }

  public async *subscribe(scope: Scope, signal?: AbortSignal): AsyncGenerator<Snapshot> {
    const key = this.key(scope)
    const audience = this.audiences.getOrInsertComputed(key, () => ({
      scope,
      events: new EventEmitter<{ snapshot: [Snapshot] }>().setMaxListeners(0),
      reading: false,
      refreshRequested: false,
    }))

    try {
      const snapshots = on(audience.events, "snapshot", { signal })
      void this.refresh(scope)
      for await (const [snapshot] of snapshots) {
        yield snapshot
      }
    } finally {
      this.removeIfIdle(key, audience)
    }
  }

  public listenerReady(): void {
    this.ready = true
    for (const { scope } of this.audiences.values()) {
      void this.refresh(scope)
    }
  }

  public async refresh(scope: Scope): Promise<void> {
    const key = this.key(scope)
    const audience = this.audiences.get(key)
    if (!this.ready || audience === undefined) {
      return
    }

    audience.refreshRequested = true
    if (audience.reading) {
      return
    }
    audience.reading = true
    try {
      while (audience.refreshRequested && audience.events.listenerCount("snapshot") > 0) {
        audience.refreshRequested = false
        const snapshot = await this.read(scope)
        if (!audience.refreshRequested) {
          audience.events.emit("snapshot", snapshot)
        }
      }
    } finally {
      audience.reading = false
      this.removeIfIdle(key, audience)
    }
  }

  private removeIfIdle(key: string, audience: Audience<Scope, Snapshot>): void {
    if (!audience.reading && audience.events.listenerCount("snapshot") === 0) {
      this.audiences.delete(key)
    }
  }
}
