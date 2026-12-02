// A copy of the last data loaded from the server, kept on this phone so the app opens and shows history with no signal.
// It is wiped on sign-out and account deletion.
const PREFIX = "t4g_cache_";

export function readCache<T>(key: string): T | null {
  try { const v = localStorage.getItem(PREFIX + key); return v ? (JSON.parse(v) as T) : null; } catch { return null; }
}
export function writeCache(key: string, value: unknown) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* storage full: skip */ }
}
export function clearCaches() {
  try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch { /* nothing */ }
}
