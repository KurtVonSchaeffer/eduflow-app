"use client";

import { startTransition, useActionState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { saveComments } from "@/features/marks/actions";
import { COMMENT_MAX, type Term } from "@/features/marks/logic";

export type CommentLearner = { id: string; name: string; results: string; comment: string };

export function CommentsForm({ classId, term, learners, readOnly }: { classId: string; term: Term; learners: CommentLearner[]; readOnly: boolean }) {
  const [state, formAction, pending] = useActionState(saveComments.bind(null, classId, term), null);
  useEffect(() => {
    if (state?.ok) toast({ title: "Comments saved." });
  }, [state]);

  return (
    <Card>
      <form
        noValidate
        data-testid="comments-form"
        // onSubmit (instead of <form action>) stops React clearing the fields after saving.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-5">
          {learners.map((l) => (
            <Field key={l.id} label={l.name} hint={l.results || "No marks yet this term."}>
              <Textarea name={`comment-${l.id}`} rows={2} maxLength={COMMENT_MAX} defaultValue={l.comment} />
            </Field>
          ))}
          <FormError message={state && !state.ok ? state.error : undefined} />
          {!readOnly && <Button type="submit" loading={pending} className="self-start">Save comments</Button>}
        </fieldset>
      </form>
    </Card>
  );
}
