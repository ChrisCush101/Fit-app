import { Capacitor } from "@capacitor/core";

/** True only inside the iPhone app. On the website every helper below quietly does nothing. */
export const isNative = () => typeof window !== "undefined" && Capacitor.isNativePlatform();

const REST_ID = 4201;

/** Ask once, in plain terms, before iOS shows its own permission prompt. Returns whether notifications are allowed. */
export async function ensureNotifyPermission(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const cur = await LocalNotifications.checkPermissions();
    if (cur.display === "granted") return true;
    if (cur.display === "denied") return false;
    return (await LocalNotifications.requestPermissions()).display === "granted";
  } catch { return false; }
}

export async function notifyAllowed(): Promise<"granted" | "denied" | "prompt" | "n/a"> {
  if (!isNative()) return "n/a";
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const d = (await LocalNotifications.checkPermissions()).display;
    return d === "granted" ? "granted" : d === "denied" ? "denied" : "prompt";
  } catch { return "n/a"; }
}

/** Schedule (or move) the rest-over notification so it rings even with the screen locked. */
export async function scheduleRestEnd(endMs: number) {
  if (!isNative() || endMs <= Date.now()) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    if ((await LocalNotifications.checkPermissions()).display !== "granted") return;
    await LocalNotifications.cancel({ notifications: [{ id: REST_ID }] });
    await LocalNotifications.schedule({
      notifications: [{ id: REST_ID, title: "Rest is over", body: "Time for your next set.", schedule: { at: new Date(endMs), allowWhileIdle: true }, sound: "bell.wav" }],
    });
  } catch { /* the in-app timer still works */ }
}

export async function cancelRestEnd() {
  if (!isNative()) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    await LocalNotifications.cancel({ notifications: [{ id: REST_ID }] });
  } catch { /* nothing to cancel */ }
}

type Kind = "tap" | "success" | "warn";
export async function haptic(kind: Kind = "tap") {
  if (!isNative()) return;
  try {
    const { Haptics, ImpactStyle, NotificationType } = await import("@capacitor/haptics");
    if (kind === "tap") await Haptics.impact({ style: ImpactStyle.Light });
    else await Haptics.notification({ type: kind === "success" ? NotificationType.Success : NotificationType.Warning });
  } catch { /* no haptics */ }
}
