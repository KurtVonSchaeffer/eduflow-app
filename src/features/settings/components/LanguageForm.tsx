"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError, Select } from "@/components/ui/field";
import { updateMyLanguage } from "@/features/settings/actions";
import { LANGUAGES, type Language } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";

/** Parents choose their language. Saving redraws the page in it, so there is no "saved" message. */
export function LanguageForm({ language }: { language: Language }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(updateMyLanguage, null);
  return (
    <Card>
      <form
        data-testid="my-language"
        className="flex flex-col gap-4"
        // onSubmit (instead of <form action>) stops React resetting the choice after saving.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        {/* In both languages, so anyone can find it. */}
        <Field label="Language / Taal" hint={t("Choose the language for EduFlow and its emails. What teachers and the school write stays in the language they wrote it in.")}>
          <Select name="language" defaultValue={language}>
            {LANGUAGES.map((l) => <option key={l.value} value={l.value} lang={l.value}>{l.label}</option>)}
          </Select>
        </Field>
        <FormError message={state && !state.ok ? t.message(state.error) : undefined} />
        <Button type="submit" loading={pending} className="self-start">{t("Save")}</Button>
      </form>
    </Card>
  );
}
