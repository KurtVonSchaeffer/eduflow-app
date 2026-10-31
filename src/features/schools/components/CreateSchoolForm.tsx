"use client";

import { useActionState } from "react";
import { createSchool } from "@/features/schools/actions";

const field =
  "w-full bg-[#f2f4f6] border-none rounded-lg px-4 py-3 text-sm text-on-surface focus:ring-1 focus:ring-black/20 focus:bg-white";
const label = "block text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider mb-2";

export function CreateSchoolForm({ defaultName }: { defaultName?: string }) {
  const [state, formAction, pending] = useActionState(createSchool, null);
  const error = state && !state.ok ? (state.fieldErrors ? Object.values(state.fieldErrors)[0]?.[0] : undefined) ?? state.error : null;
  return (
    <form action={formAction} className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-6 space-y-4">
      <h2 className="font-headline font-bold text-lg text-on-surface">Add a school</h2>
      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="school-name" className={label}>Name</label>
          <input id="school-name" name="name" required defaultValue={defaultName} placeholder="e.g. Saint Jude's Academy" className={field} />
        </div>
        <div>
          <label htmlFor="school-slug" className={label}>Short name</label>
          <input id="school-slug" name="slug" required placeholder="e.g. saint-judes" className={field} />
        </div>
        <div>
          <label htmlFor="school-prefix" className={label}>Link code prefix</label>
          <input id="school-prefix" name="linkCodePrefix" required placeholder="e.g. SJA" className={`${field} uppercase`} />
        </div>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-[#93000a]">{error}</p>}
      <button type="submit" disabled={pending} className="bg-gradient-to-br from-black to-[#131b2e] disabled:opacity-70 text-white font-headline font-bold py-3 px-6 rounded-xl">
        {pending ? "Creating…" : "Create school"}
      </button>
    </form>
  );
}
