import type { NotificationListener } from "#lib/db/PostgresNotificationListener.ts"

export function interceptNotifications(
  listener: NotificationListener,
  channel: string,
  intercept: NotificationListener["listen"],
): NotificationListener {
  return {
    listen(requested, handlers) {
      if (requested === channel) {
        intercept(requested, handlers)
      } else {
        listener.listen(requested, handlers)
      }
    },
  }
}
