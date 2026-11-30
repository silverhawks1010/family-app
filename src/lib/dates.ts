export const TIME_ZONE = "Europe/Paris";

/** Today's date (YYYY-MM-DD) in the family's time zone. */
export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
}

function toDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`);
}

export function addDays(iso: string, days: number): string {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing `iso`. */
export function mondayOf(iso: string): string {
  const day = toDate(iso).getUTCDay(); // 0 = Sunday
  return addDays(iso, day === 0 ? -6 : 1 - day);
}

export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function isISODate(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(toDate(v).getTime());
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: "UTC" });
export const formatWeekday = (iso: string) => fmt({ weekday: "short" }).format(toDate(iso)).replace(".", "");
export const formatDayNumber = (iso: string) => fmt({ day: "numeric" }).format(toDate(iso));
export const formatLong = (iso: string) => fmt({ weekday: "long", day: "numeric", month: "long" }).format(toDate(iso));
export const formatShort = (iso: string) => fmt({ day: "numeric", month: "short" }).format(toDate(iso));
