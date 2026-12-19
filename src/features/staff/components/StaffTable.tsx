"use client";

import { useState, useTransition } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { cancelInvite, resendInvite, resetTwoFactor, setStaffStatus } from "@/features/staff/actions";
import type { ActionResult } from "@/lib/action-result";
import type { Profile } from "@/lib/roles";

const STATUS_LABEL: Record<Profile["status"], string> = { invited: "Invited", active: "Active", deactivated: "Deactivated" };
const STATUS_TONE = { invited: "sky", active: "mint", deactivated: "neutral" } as const satisfies Record<Profile["status"], string>;
const ROLE_LABEL: Record<Profile["role"], string> = { super_admin: "Super admin", admin: "Administrator", teacher: "Teacher", parent: "Parent" };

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

  function actions(p: Profile) {
    return (
      <div className="flex flex-wrap justify-end gap-2 md:justify-start">
        {p.status === "invited" && (
          <>
            <Button size="sm" variant="soft" disabled={pending} onClick={() => run(() => resendInvite(p.id), `Invitation re-sent to ${p.email}.`)}>
              Resend
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => cancelInvite(p.id))}>
              Cancel invite
            </Button>
          </>
        )}
        {p.role === "admin" && p.id !== currentUserId && p.status === "active" && (
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              if (!window.confirm(`Reset two-factor sign-in for ${p.full_name}? Only do this if you know they lost their phone.`)) return;
              run(() => resetTwoFactor(p.id), `${p.full_name} will set up two-factor sign-in again next time they sign in.`);
            }}
          >
            Reset two-factor
          </Button>
        )}
        {canChangeStatus && p.id !== currentUserId && p.status === "active" && (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setStaffStatus(p.id, "deactivated"))}>
            Deactivate
          </Button>
        )}
        {canChangeStatus && p.status === "deactivated" && (
          <Button size="sm" variant="soft" disabled={pending} onClick={() => run(() => setStaffStatus(p.id, "active"))}>
            Reactivate
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {message && <p role="status" className="text-sm font-semibold text-ink">{message}</p>}
      <DataTable
        caption="Staff"
        rows={staff}
        rowKey={(p) => p.id}
        empty={<EmptyState illustration="folder" title="No staff yet" body="Invite your first teacher above." />}
        columns={[
          {
            key: "name",
            header: "Name",
            cell: (p) => (
              <span className="inline-flex items-center gap-3">
                <Avatar name={p.full_name} size="sm" />
                <span className="font-semibold text-ink">{p.full_name}</span>
              </span>
            ),
          },
          { key: "email", header: "Email", cell: (p) => <span className="text-ink-muted">{p.email}</span> },
          { key: "role", header: "Role", cell: (p) => ROLE_LABEL[p.role] },
          { key: "status", header: "Status", cell: (p) => <Chip tone={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</Chip> },
          { key: "actions", header: "Actions", cell: actions },
        ]}
      />
    </div>
  );
}
