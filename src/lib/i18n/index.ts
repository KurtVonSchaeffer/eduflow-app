import { af } from "./af";

/** English text that has a translation; it is also the key in af.ts. */
export type Phrase = keyof typeof af;
export type Language = "en" | "af";

export const LANGUAGES: readonly { value: Language; label: string }[] = [
  { value: "en", label: "English" },
  { value: "af", label: "Afrikaans" },
];

/** The names in braces in a phrase: "Hello {name}" needs `name`. */
type Vars<P extends string> = P extends `${string}{${infer V}}${infer Rest}` ? V | Vars<Rest> : never;
/** A phrase with nothing to fill in, for labels kept in a list. */
export type Label = { [P in Phrase]: [Vars<P>] extends [never] ? P : never }[Phrase];
type Values<P extends string> = [Vars<P>] extends [never] ? [] : [values: Record<Vars<P>, string | number>];

export interface Translator {
  /** `phrase` in this language, with its {names} filled in. */
  <P extends Phrase>(phrase: P, ...values: Values<P>): string;
  language: Language;
  /** Text only known when the page runs, such as an error from a server action. Stays English when it has no translation. */
  message: (text: string) => string;
}

function fill(text: string, values: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}

function createTranslator(language: Language): Translator {
  const message = (text: string) => (language === "af" && Object.hasOwn(af, text) ? af[text as Phrase] : text);
  return Object.assign((phrase: Phrase, values?: Record<string, string | number>) => fill(message(phrase), values), { language, message });
}

export const english = createTranslator("en");
const afrikaans = createTranslator("af");

/** The translator for a stored language; English for anything unknown. */
export function translatorIn(language: string | null | undefined): Translator {
  return language === "af" ? afrikaans : english;
}

/** Only parents have a choice of language: staff screens are in English. */
export function translatorOf(profile: { role: string; language: string } | null | undefined): Translator {
  return translatorIn(profile?.role === "parent" ? profile.language : "en");
}
