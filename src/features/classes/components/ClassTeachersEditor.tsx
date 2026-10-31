"use client";

import { useState, useTransition } from "react";
import { setClassTeachers } from "@/features/classes/actions";
import type { TeacherOption } from "@/features/classes/queries";
import { cardClass, primaryButtonClass } from "@/components/ui/form-styles";

export function ClassTeachersEditor({ classId, teachers, assigned }: { classId: string; teachers: TeacherOption[]; assigned: string[] }) {
  const [selected, setSelected] = useState(new Set(assigned));
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function toggle(id: string, on: boolean) {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    setSelected(next);
  }

  return (
    <section className={`${cardClass} space-y-3`}>
      <h2 className="font-headline font-bold text-lg text-on-surface">Teachers</h2>
      {teachers.length === 0 ? (
        <p className="text-sm text-on-surface-variant">No active teachers yet. Invite staff first.</p>
      ) : (
        <ul className="space-y-2">
          {teachers.map((t) => (
            <li key={t.id}>
              <label className="flex items-center gap-3 text-sm text-on-surface">
                <input type="checkbox" checked={selected.has(t.id)} onChange={(e) => toggle(t.id, e.target.checked)} />
                {t.fullName}
              </label>
            </li>
          ))}
        </ul>
      )}
      {message && (
        <p role="status" className={`text-sm font-semibold ${message.ok ? "text-primary" : "text-[#93000a]"}`}>{message.text}</p>
      )}
      <button
        type="button"
        disabled={pending}
        className={primaryButtonClass}
        onClick={() => {
          setMessage(null);
          start(async () => {
            const r = await setClassTeachers(classId, [...selected]);
            setMessage(r.ok ? { ok: true, text: "Teachers saved." } : { ok: false, text: r.error });
          });
        }}
      >
        {pending ? "Saving…" : "Save teachers"}
      </button>
    </section>
  );
}
