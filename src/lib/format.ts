/** Display dates in the school's time zone; servers (Vercel) run in UTC. */
export const SCHOOL_TIME_ZONE = "Africa/Johannesburg";

const dateParts = new Intl.DateTimeFormat("en-GB", { timeZone: SCHOOL_TIME_ZONE, day: "numeric", month: "short", year: "numeric" });
const timeParts = new Intl.DateTimeFormat("en-GB", { timeZone: SCHOOL_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "18 Oct 2026" */
export function formatDate(iso: string | Date): string {
  return dateParts.format(new Date(iso));
}

/** "18 Oct 2026, 00:30" */
export function formatDateTime(iso: string | Date): string {
  const d = new Date(iso);
  return `${dateParts.format(d)}, ${timeParts.format(d)}`;
}

const pluralRules = new Intl.PluralRules("en-ZA");

/** "1 student", "3 students" — pass the plural when it isn't word + "s". */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${pluralRules.select(count) === "one" ? one : many}`;
}
