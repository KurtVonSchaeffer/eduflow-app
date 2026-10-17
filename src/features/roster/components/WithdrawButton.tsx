"use client";

import { useState, useTransition } from "react";
import { reinstateStudent, withdrawStudent } from "@/features/roster/actions";
import { linkButtonClass } from "@/components/ui/form-styles";

export function WithdrawButton({ studentId, status }: { studentId: string; status: "active" | "withdrawn" }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const withdraw = status === "active";
  return (
    <span className="space-x-3">
      <button
        className={linkButtonClass}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await (withdraw ? withdrawStudent(studentId) : reinstateStudent(studentId));
            setError(r.ok ? null : r.error);
          })
        }
      >
        {withdraw ? "Withdraw student" : "Reinstate student"}
      </button>
      {error && <span role="alert" className="text-xs font-semibold text-[#93000a]">{error}</span>}
    </span>
  );
}
