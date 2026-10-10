"use client";

import { useActionState } from "react";
import { inviteStaff } from "@/features/staff/actions";

const field =
  "w-full bg-[#f2f4f6] border-none rounded-lg px-4 py-3 text-sm text-on-surface focus:ring-1 focus:ring-black/20 focus:bg-white";
const label = "block text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider mb-2";

/** Invite a teacher or admin. `schoolId` is only sent by the super-admin school page; admins never send one. */
export function InviteStaffForm({ schoolId, defaultRole = "teacher" }: { schoolId?: string; defaultRole?: "teacher" | "admin" }) {
  const [state, formAction, pending] = useActionState(inviteStaff, null);
  const error = state && !state.ok ? (state.fieldErrors ? Object.values(state.fieldErrors)[0]?.[0] : undefined) ?? state.error : null;

  return (
    <form id="invite-staff" action={formAction} className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-6 space-y-4">
      <h2 className="font-headline font-bold text-lg text-on-surface">Invite staff</h2>
      {schoolId && <input type="hidden" name="schoolId" value={schoolId} />}
      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="invite-name" className={label}>Full name</label>
          <input id="invite-name" name="fullName" required className={field} />
        </div>
        <div>
          <label htmlFor="invite-email" className={label}>Email</label>
          <input id="invite-email" name="email" type="email" required className={field} />
        </div>
        <div>
          <label htmlFor="invite-role" className={label}>Role</label>
          <select id="invite-role" name="role" defaultValue={defaultRole} className={field}>
            <option value="teacher">Teacher</option>
            <option value="admin">Administrator</option>
          </select>
        </div>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-[#93000a]">{error}</p>}
      {state?.ok && <p role="status" className="text-sm font-semibold text-primary">Invitation sent to {state.data.email}.</p>}
      <button type="submit" disabled={pending} className="bg-gradient-to-br from-black to-[#131b2e] disabled:opacity-70 text-white font-headline font-bold py-3 px-6 rounded-xl">
        {pending ? "Sending…" : "Send invite"}
      </button>
    </form>
  );
}
