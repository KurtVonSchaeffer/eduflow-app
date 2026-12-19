"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { createAnnouncement, updateAnnouncement } from "@/features/announcements/actions";
import type { Announcement, AudienceOptions } from "@/features/announcements/queries";
import { BODY_MAX, TITLE_MAX, type Audience } from "@/features/announcements/schemas";
import { formatGrade } from "@/features/classes/grade";

/**
 * Create (no `announcement`) or edit an announcement. "Also email parents" is offered
 * only when creating, so parents are never emailed twice about the same announcement.
 */
export function AnnouncementForm({
  options,
  announcement,
  schoolEmailsOn,
}: {
  options: AudienceOptions;
  announcement?: Announcement;
  schoolEmailsOn: boolean;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const action = announcement ? updateAnnouncement.bind(null, announcement.id) : createAnnouncement;
  const [state, formAction, pending] = useActionState(action, null);
  const [audience, setAudience] = useState<Audience>(announcement?.audience ?? "school");

  // After a new announcement is posted, start the next one from "Whole school"
  // (adjusting state while rendering, as React recommends, rather than in the effect).
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state?.ok && !announcement) setAudience("school");
  }

  useEffect(() => {
    if (!state?.ok) return;
    if (announcement) {
      toast({ title: "Announcement saved." });
      router.push("/admin/announcements");
    } else {
      const { emails } = state.data;
      if (emails === "failed") toast({ title: "Announcement posted, but parents could not be emailed.", tone: "danger" });
      else toast({ title: emails === "sending" ? "Announcement posted. Parents are being emailed." : "Announcement posted." });
      formRef.current?.reset();
    }
  }, [state, announcement, router]);

  const fieldError = (name: string) => (state && !state.ok ? state.fieldErrors?.[name]?.[0] : undefined);
  const formError = state && !state.ok ? (state.fieldErrors ? "Please check the highlighted fields." : state.error) : undefined;

  // onSubmit (instead of <form action>) stops React clearing the fields when the server returns an error.
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <Card title={announcement ? undefined : "New announcement"}>
      <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-4" noValidate data-testid="announcement-form">
        <Field label="Title" error={fieldError("title")}>
          <Input name="title" required maxLength={TITLE_MAX} defaultValue={announcement?.title} />
        </Field>
        <Field label="Announcement" hint={`Plain text, up to ${BODY_MAX.toLocaleString("en-ZA")} characters. Line breaks are kept.`} error={fieldError("body")}>
          <Textarea name="body" required maxLength={BODY_MAX} rows={6} defaultValue={announcement?.body} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Who should see this" error={fieldError("audience")}>
            <Select name="audience" value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
              <option value="school">Whole school</option>
              <option value="grade" disabled={options.grades.length === 0}>One grade</option>
              <option value="class" disabled={options.classes.length === 0}>One class</option>
            </Select>
          </Field>
          {audience === "grade" && (
            <Field label="Grade" error={fieldError("grade")}>
              <Select name="grade" required defaultValue={announcement?.grade ?? ""}>
                <option value="" disabled>Choose a grade</option>
                {options.grades.map((g) => (
                  <option key={g} value={g}>{formatGrade(g)}</option>
                ))}
              </Select>
            </Field>
          )}
          {audience === "class" && (
            <Field label="Class" error={fieldError("classId")}>
              <Select name="classId" required defaultValue={announcement?.classId ?? ""}>
                <option value="" disabled>Choose a class</option>
                {options.classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
          )}
        </div>
        <div className="flex flex-col">
          <Checkbox name="pinned" defaultChecked={announcement?.pinned ?? false} label={<span className="font-semibold">Pin to the top</span>} />
          {!announcement && (
            <>
              <Checkbox
                name="emailParents"
                disabled={!schoolEmailsOn}
                label={<span className="font-semibold">Also email parents</span>}
                aria-describedby="email-parents-hint"
              />
              <p id="email-parents-hint" className="pl-8 text-xs text-ink-muted">
                {schoolEmailsOn ? (
                  "Parents get the title and a link to sign in and read it. Parents who have turned email alerts off are not emailed."
                ) : (
                  <>
                    Parent emails are off for your school. Turn them on in <Link href="/admin/settings" className="font-semibold text-ink underline underline-offset-4">Settings</Link>.
                  </>
                )}
              </p>
            </>
          )}
        </div>
        {!announcement && <p className="text-xs text-ink-muted">To add photos or PDFs, post the announcement and then choose Edit.</p>}
        <FormError message={formError} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={pending}>
            {announcement ? "Save changes" : "Post announcement"}
          </Button>
          {announcement && (
            <Button asChild variant="soft">
              <Link href="/admin/announcements">Cancel</Link>
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
