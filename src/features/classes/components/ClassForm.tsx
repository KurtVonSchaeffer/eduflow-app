"use client";

import { useActionState } from "react";
import { createClass, updateClass } from "@/features/classes/actions";
import type { ClassRecord, TeacherOption } from "@/features/classes/queries";
import { GRADE_OPTIONS, type GradeOption } from "@/features/classes/grade";
import { cardClass, fieldClass, firstError, labelClass, primaryButtonClass } from "@/components/ui/form-styles";

export function ClassForm({
  teachers,
  cls,
  gradeOptions = GRADE_OPTIONS,
}: {
  teachers: TeacherOption[];
  cls?: ClassRecord;
  gradeOptions?: GradeOption[];
}) {
  const action = cls ? updateClass.bind(null, cls.id) : createClass;
  const [state, formAction, pending] = useActionState(action, null);
  const error = firstError(state);
  return (
    // React resets a submitted form to its defaults; keying on the saved row makes those the new values.
    <form key={cls ? JSON.stringify(cls) : undefined} action={formAction} className={`${cardClass} space-y-4`}>
      {!cls && <h2 className="font-headline font-bold text-lg text-ink">New class</h2>}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="class-name" className={labelClass}>Name</label>
          <input id="class-name" name="name" required defaultValue={cls?.name} placeholder="e.g. Grade 4B" className={fieldClass} />
        </div>
        <div>
          <label htmlFor="class-year" className={labelClass}>Academic year</label>
          <input id="class-year" name="academicYear" required defaultValue={cls?.academic_year ?? ""} placeholder="2026-2027" className={fieldClass} />
        </div>
        <div>
          <label htmlFor="class-grade" className={labelClass}>Grade</label>
          <select id="class-grade" name="grade" defaultValue={cls?.grade ?? ""} className={fieldClass}>
            <option value="">Not set</option>
            {gradeOptions.map((g) => (
              <option key={g.value} value={g.value}>{g.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="class-homeroom" className={labelClass}>Homeroom teacher</label>
          <select id="class-homeroom" name="homeroomTeacherId" defaultValue={cls?.homeroom_teacher_id ?? ""} className={fieldClass}>
            <option value="">None</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>{t.fullName}</option>
            ))}
          </select>
        </div>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
      {state?.ok && <p role="status" className="text-sm font-semibold text-ink">{cls ? "Saved." : "Class created."}</p>}
      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Saving…" : cls ? "Save class" : "Create class"}
      </button>
    </form>
  );
}
