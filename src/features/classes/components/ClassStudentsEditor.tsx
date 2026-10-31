"use client";

import { useState, useTransition } from "react";
import { assignStudents, removeStudentFromClass } from "@/features/classes/actions";
import type { StudentSummary } from "@/features/classes/queries";
import { cardClass, linkButtonClass, primaryButtonClass } from "@/components/ui/form-styles";

export function ClassStudentsEditor({
  classId,
  students,
  candidates,
}: {
  classId: string;
  students: StudentSummary[];
  candidates: StudentSummary[];
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => ReturnType<typeof assignStudents>, after?: () => void) {
    start(async () => {
      const r = await fn();
      setError(r.ok ? null : r.error);
      if (r.ok) after?.();
    });
  }

  return (
    <section className={`${cardClass} space-y-4`}>
      <h2 className="font-headline font-bold text-lg text-on-surface">Students ({students.length})</h2>
      <ul data-testid="class-students" className="divide-y divide-outline-variant/10">
        {students.length === 0 && <li className="py-2 text-sm text-on-surface-variant">No students in this class yet.</li>}
        {students.map((s) => (
          <li key={s.id} className="flex items-center justify-between py-2 text-sm">
            <span>
              {s.lastName}, {s.firstName} <span className="font-mono text-on-surface-variant">{s.admissionNumber}</span>
            </span>
            <button className={linkButtonClass} disabled={pending} onClick={() => run(() => removeStudentFromClass(s.id))}>
              Remove
            </button>
          </li>
        ))}
      </ul>

      {candidates.length > 0 && (
        <details open className="space-y-3">
          <summary className="cursor-pointer text-sm font-semibold text-on-surface">Add students</summary>
          <ul className="max-h-72 overflow-y-auto space-y-1 pt-2">
            {candidates.map((s) => (
              <li key={s.id}>
                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={selected.has(s.id)}
                    onChange={(e) => {
                      const next = new Set(selected);
                      if (e.target.checked) next.add(s.id);
                      else next.delete(s.id);
                      setSelected(next);
                    }}
                  />
                  {s.lastName}, {s.firstName} ({s.admissionNumber}){s.classId ? " · moves from another class" : ""}
                </label>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={pending || selected.size === 0}
            className={primaryButtonClass}
            onClick={() => run(() => assignStudents(classId, [...selected]), () => setSelected(new Set()))}
          >
            Add selected
          </button>
        </details>
      )}
      {error && <p role="alert" className="text-sm font-semibold text-[#93000a]">{error}</p>}
    </section>
  );
}
