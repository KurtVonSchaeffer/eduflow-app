"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { english, translatorIn, type Language, type Translator } from "./index";

const TranslatorContext = createContext<Translator>(english);

/** The translator for client components; English outside a LanguageProvider (staff and public pages). */
export function useT(): Translator {
  return useContext(TranslatorContext);
}

export function LanguageProvider({ language, children }: { language: Language; children: ReactNode }) {
  // The root layout doesn't know who is signed in, so tell browsers and screen readers here.
  useEffect(() => {
    document.documentElement.lang = language;
    return () => {
      document.documentElement.lang = "en";
    };
  }, [language]);
  return <TranslatorContext value={translatorIn(language)}>{children}</TranslatorContext>;
}
