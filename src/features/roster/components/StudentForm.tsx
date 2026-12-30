"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createStudent, updateStudent } from "@/features/roster/actions";
import type { ClassOption, Student } from "@/features/roster/queries";
import { cardClass, fieldClass, firstError, labelClass, primaryButtonClass } from "@/components/ui/form-styles";

export function StudentForm({ classes, student, consentOnFile = false }: { classes: ClassOption[]; student?: Student; consentOnFile?: boolean }) {
  const router = useRouter();
  const action = student ? updateStudent.bind(null, student.id) : createStudent;
  const [state, formAction, pending] = useActionState(action, null);

  useEffect(() => {
    if (state?.ok && !student) router.push(`/admin/students/${state.data.id}`);
  }, [state, student, router]);

  const error = firstError(state);
  return (
    // React resets a submitted form to its defaults; keying on the saved row makes those the new values.
    <form key={student ? JSON.stringify(student) : undefined} action={formAction} className={`${cardClass} space-y-4`}>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="firstName" className={labelClass}>First name</label>
          <input id="firstName" name="firstName" required defaultValue={student?.first_name} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="lastName" className={labelClass}>Last name</label>
          <input id="lastName" name="lastName" required defaultValue={student?.last_name} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="admissionNumber" className={labelClass}>Admission number</label>
          <input id="admissionNumber" name="admissionNumber" required defaultValue={student?.admission_number} className={`${fieldClass} uppercase`} />
        </div>
        <div>
          <label htmlFor="dateOfBirth" className={labelClass}>Date of birth</label>
          <input id="dateOfBirth" name="dateOfBirth" type="date" defaultValue={student?.date_of_birth ?? ""} className={fieldClass} disabled={!consentOnFile} />
          {!consentOnFile && <p className="mt-1 text-xs text-ink-muted">Date of birth can be stored after a parent records consent.</p>}
        </div>
        <div className="md:col-span-2">
          <label htmlFor="classId" className={labelClass}>Class</label>
          <select id="classId" name="classId" defaultValue={student?.class_id ?? ""} className={fieldClass}>
            <option value="">No class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}{c.academicYear ? ` (${c.academicYear})` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
      {state?.ok && student && <p role="status" className="text-sm font-semibold text-ink">Saved.</p>}
      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Saving…" : "Save student"}
      </button>
    </form>
  );
}
