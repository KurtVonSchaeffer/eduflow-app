"use client";

import { useState, useTransition } from "react";
import { cancelInvite, resendInvite, setStaffStatus } from "@/features/staff/actions";
import type { ActionResult } from "@/lib/action-result";
import type { Profile } from "@/lib/roles";

const STATUS_LABEL: Record<Profile["status"], string> = { invited: "Invited", active: "Active", deactivated: "Deactivated" };
const ROLE_LABEL: Record<Profile["role"], string> = { super_admin: "Super admin", admin: "Administrator", teacher: "Teacher", parent: "Parent" };
const btn = "text-xs font-bold uppercase tracking-wider text-primary hover:underline disabled:opacity-50";

export function StaffTable({
  staff,
  currentUserId,
  canChangeStatus,
}: {
  staff: Profile[];
  currentUserId: string;
  canChangeStatus: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function run(action: () => Promise<ActionResult<null>>, success?: string) {
    setMessage(null);
    startTransition(async () => {
      const result = await action();
      setMessage(result.ok ? (success ?? null) : result.error);
    });
  }

  if (staff.length === 0) return <p className="text-sm text-on-surface-variant">No staff yet. Invite your first teacher above.</p>;

  return (
    <div className="space-y-3">
      {message && <p role="status" className="text-sm font-semibold text-on-surface">{message}</p>}
      <table className="w-full text-sm bg-surface-container-lowest rounded-xl overflow-hidden">
        <thead className="text-left text-[11px] uppercase tracking-wider text-on-surface-variant">
          <tr>
            <th className="p-3">Name</th>
            <th className="p-3">Email</th>
            <th className="p-3">Role</th>
            <th className="p-3">Status</th>
            <th className="p-3"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/10">
          {staff.map((p) => (
            <tr key={p.id}>
              <td className="p-3 font-medium text-on-surface">{p.full_name}</td>
              <td className="p-3 text-on-surface-variant">{p.email}</td>
              <td className="p-3">{ROLE_LABEL[p.role]}</td>
              <td className="p-3">{STATUS_LABEL[p.status]}</td>
              <td className="p-3 space-x-4 text-right whitespace-nowrap">
                {p.status === "invited" && (
                  <>
                    <button className={btn} disabled={pending} onClick={() => run(() => resendInvite(p.id), `Invitation re-sent to ${p.email}.`)}>
                      Resend
                    </button>
                    <button className={btn} disabled={pending} onClick={() => run(() => cancelInvite(p.id))}>
                      Cancel invite
                    </button>
                  </>
                )}
                {canChangeStatus && p.id !== currentUserId && p.status === "active" && (
                  <button className={btn} disabled={pending} onClick={() => run(() => setStaffStatus(p.id, "deactivated"))}>
                    Deactivate
                  </button>
                )}
                {canChangeStatus && p.status === "deactivated" && (
                  <button className={btn} disabled={pending} onClick={() => run(() => setStaffStatus(p.id, "active"))}>
                    Reactivate
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
