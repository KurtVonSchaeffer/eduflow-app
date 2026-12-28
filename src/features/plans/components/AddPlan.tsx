"use client";

import { Plus } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, FormError, Input, Select } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { GRADE_OPTIONS } from "@/features/classes/grade";
import { preparePlanUpload, savePlan } from "@/features/plans/actions";
import { PLAN_ACCEPT, PLAN_RULES_TEXT, PLAN_SUBJECT_MAX, PLAN_TITLE_MAX, PLAN_WRONG_TYPE, planMimeType, planSchema, planSizeProblem, TERMS, termLabel } from "@/features/plans/rules";
import { fail, fromZodError, type ActionResult } from "@/lib/action-result";
import { createBrowserSupabase } from "@/lib/supabase/browser";

/** Checks the form, uploads the file and adds the plan. */
async function addPlan(form: FormData): Promise<ActionResult<null>> {
  const parsed = planSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZodError(parsed.error);
  const file = form.get("file");
  const wrongFile = (message: string) => fail(message, { file: [message] });
  if (!(file instanceof File) || !file.name) return wrongFile("Choose a file.");
  const problem = planSizeProblem(file.size);
  if (problem) return wrongFile(problem);
  const mime = planMimeType(new Uint8Array(await file.arrayBuffer()));
  if (!mime) return wrongFile(PLAN_WRONG_TYPE);

  const prepared = await preparePlanUpload(parsed.data, { name: file.name, size: file.size, mime });
  if (!prepared.ok) return prepared;
  // Storage takes the type from the file itself, and some devices leave that empty.
  const typed = new Blob([file], { type: mime });
  const { error } = await createBrowserSupabase().storage.from("learning-plans").upload(prepared.data.path, typed, { contentType: mime, upsert: false });
  if (error) return fail("The file did not upload. Please try again.");
  return savePlan(parsed.data, prepared.data.path, file.name);
}

export function AddPlan({ year }: { year: number }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(async (_prev: ActionResult<null> | null, form: FormData) => {
    const result = await addPlan(form).catch(() => fail("Something went wrong. Please try again."));
    if (result.ok) {
      toast({ title: "Learning plan added." });
      setOpen(false);
    }
    return result;
  }, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button type="button" size="sm">
          <Plus aria-hidden className="size-4" />
          Add plan
        </Button>
      }
      title="Add a learning plan"
      description="Parents never see learning plans."
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        <Field label="File" hint={PLAN_RULES_TEXT} error={errors?.file}>
          <Input name="file" type="file" required accept={PLAN_ACCEPT} className="py-2" />
        </Field>
        <Field label="Name" error={errors?.title}>
          <Input name="title" required maxLength={PLAN_TITLE_MAX} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Subject" error={errors?.subject}>
            <Input name="subject" required maxLength={PLAN_SUBJECT_MAX} />
          </Field>
          <Field label="Grade" error={errors?.grade}>
            <Select name="grade" required defaultValue="">
              <option value="" disabled>Choose a grade</option>
              {GRADE_OPTIONS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
            </Select>
          </Field>
          <Field label="Term" error={errors?.term}>
            <Select name="term" defaultValue="">
              <option value="">{termLabel(null)}</option>
              {TERMS.map((t) => <option key={t} value={t}>{termLabel(t)}</option>)}
            </Select>
          </Field>
          <Field label="Year" error={errors?.year}>
            <Input name="year" type="number" inputMode="numeric" required defaultValue={year} />
          </Field>
        </div>
        <Checkbox name="shared" label="Share with the other teachers at my school" />
        <FormError message={state && !state.ok && !errors ? state.error : undefined} />
        <Button type="submit" loading={pending} className="self-start">Add plan</Button>
      </form>
    </Dialog>
  );
}
