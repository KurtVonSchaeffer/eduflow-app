"use client";

import { useActionState } from "react";
import { addChild } from "@/features/guardians/actions";

export function AddChildForm() {
  const [state, formAction, pending] = useActionState(addChild, null);
  const message = state?.ok
    ? `${state.data.studentName} is now linked to your account.`
    : state
      ? (state.fieldErrors ? Object.values(state.fieldErrors)[0]?.[0] : undefined) ?? state.error
      : null;

  return (
    <form action={formAction} className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-6 space-y-4">
      <label htmlFor="code" className="block text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
        Student link code
      </label>
      <input
        id="code"
        name="code"
        required
        placeholder="SJA-000-000"
        className="w-full bg-[#f2f4f6] border-none rounded-lg px-4 py-3 font-mono tracking-widest text-sm focus:ring-1 focus:ring-black/20 focus:bg-white"
      />
      {message && (
        <p role="status" className={`text-sm font-semibold ${state?.ok ? "text-primary" : "text-[#93000a]"}`}>
          {message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full bg-gradient-to-br from-black to-[#131b2e] disabled:opacity-70 text-white font-headline font-bold py-3 rounded-xl"
      >
        {pending ? "Linking…" : "Add child"}
      </button>
    </form>
  );
}
