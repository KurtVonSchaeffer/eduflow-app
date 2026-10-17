"use client";

import { useState, useTransition } from "react";
import { unlinkGuardian } from "@/features/guardians/actions";
import type { Guardian } from "@/features/guardians/queries";
import { cardClass, linkButtonClass } from "@/components/ui/form-styles";

export function GuardianList({ studentId, guardians }: { studentId: string; guardians: Guardian[] }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <section className={`${cardClass} space-y-3`}>
      <h2 className="font-headline font-bold text-lg text-on-surface">Parents &amp; guardians</h2>
      {guardians.length === 0 ? (
        <p className="text-sm text-on-surface-variant">No parents linked yet. Generate a link code and send it home.</p>
      ) : (
        <ul className="divide-y divide-outline-variant/10">
          {guardians.map((g) => (
            <li key={g.parentId} className="flex items-center justify-between py-3">
              <div>
                <p className="font-medium text-on-surface">{g.fullName}{g.relationship ? ` · ${g.relationship}` : ""}</p>
                <p className="text-xs text-on-surface-variant">{g.email}</p>
              </div>
              <button
                className={linkButtonClass}
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await unlinkGuardian(g.parentId, studentId);
                    setError(r.ok ? null : r.error);
                  })
                }
              >
                Unlink
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-sm font-semibold text-[#93000a]">{error}</p>}
    </section>
  );
}
