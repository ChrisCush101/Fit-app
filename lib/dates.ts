function fmt(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

function parseDay(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Today's date in the user's local time zone, as YYYY-MM-DD. */
export function todayLocal(): string {
  return fmt(new Date());
}

export function addDays(s: string, n: number): string {
  const d = parseDay(s);
  d.setDate(d.getDate() + n);
  return fmt(d);
}

/** 0 = Sunday ... 6 = Saturday */
export function weekdayOf(s: string): number {
  return parseDay(s).getDay();
}

export function dayLetter(s: string): string {
  return ["S", "M", "T", "W", "T", "F", "S"][weekdayOf(s)];
}

/** Local calendar day of an ISO timestamp. */
export function localDayOf(iso: string): string {
  return fmt(new Date(iso));
}

export function longDate(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}
