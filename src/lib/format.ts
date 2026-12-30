import type { Language } from "@/lib/i18n";

/** Display dates in the school's time zone; servers (Vercel) run in UTC. */
export const SCHOOL_TIME_ZONE = "Africa/Johannesburg";

const dateParts = new Intl.DateTimeFormat("en-GB", { timeZone: SCHOOL_TIME_ZONE, day: "numeric", month: "short", year: "numeric" });
const timeParts = new Intl.DateTimeFormat("en-GB", { timeZone: SCHOOL_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

// Our own list, not Intl's: browsers without Afrikaans data would show something else than the server did.
const AFRIKAANS_DATE_WORDS: Record<string, string> = {
  Mon: "Ma", Tue: "Di", Wed: "Wo", Thu: "Do", Fri: "Vr", Sat: "Sa", Sun: "So",
  Mar: "Mrt", May: "Mei", Sept: "Sep", Oct: "Okt", Dec: "Des",
};

/** An English "Mon, 2 Mar 2026" in `language`: "Ma, 2 Mrt 2026". */
export function dateIn(language: Language, date: string): string {
  return language === "af" ? date.replace(/[A-Z][a-z]+/g, (word) => AFRIKAANS_DATE_WORDS[word] ?? word) : date;
}

/** "18 Oct 2026" */
export function formatDate(iso: string | Date, language: Language = "en"): string {
  return dateIn(language, dateParts.format(new Date(iso)));
}

/** "18 Oct 2026, 00:30" */
export function formatDateTime(iso: string | Date, language: Language = "en"): string {
  const d = new Date(iso);
  return `${formatDate(d, language)}, ${timeParts.format(d)}`;
}

const pluralRules = new Intl.PluralRules("en-ZA");

/** "1 student", "3 students" — pass the plural when it isn't word + "s". */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${pluralRules.select(count) === "one" ? one : many}`;
}
