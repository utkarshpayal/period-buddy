/**
 * Telling a real notification tap from an ordinary app launch. Pure,
 * unit-tested (lib/__tests__/notificationTap.test.ts).
 *
 * On Android, expo-notifications reports *any* extras on the launch intent as
 * a tapped notification, and some launchers, the Play Store and dev tools add
 * extras of their own. Those have no message id and none of our fields.
 * Recents can also start the app again with the intent of a tap that was
 * already opened.
 */

/** How many opened taps to remember, so one isn't opened again on a later launch. */
const MAX_REMEMBERED = 20;

const text = (value: unknown): string | null => (typeof value === "string" && value ? value : null);

/** Whether this was a notification being tapped, not just the app being opened. */
export function isNotificationTap(identifier: unknown, data: Record<string, unknown>): boolean {
  // Every push from the backend carries a message id (FCM); `notificationId`
  // and `type` are ours (period-buddy-be's models/Notification.js).
  return Boolean(text(identifier) ?? text(data.notificationId) ?? text(data.type));
}

/** What identifies this tap across launches, or null if nothing does. */
export function notificationTapId(identifier: unknown, data: Record<string, unknown>): string | null {
  return text(identifier) ?? text(data.notificationId);
}

/** The remembered ids from storage; anything unreadable counts as none. */
export function parseOpenedTaps(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function rememberOpenedTap(opened: string[], id: string): string[] {
  return [...opened.filter((other) => other !== id), id].slice(-MAX_REMEMBERED);
}
