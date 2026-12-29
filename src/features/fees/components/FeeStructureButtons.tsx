"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import { formatRand } from "@/features/fees/money";
import { chargeFeeStructure, removeFeeItem } from "@/features/fees/structure-actions";
import { plural } from "@/lib/format";

export function RemoveFeeItemButton({ id, name }: { id: string; name: string }) {
  return (
    <ConfirmDialog
      trigger={<IconButton label={`Remove "${name}"`} icon={Trash2} variant="ghost" />}
      title="Remove this fee from the year?"
      description="Nobody has been charged for it yet."
      confirmLabel="Remove"
      tone="danger"
      onConfirm={async () => {
        const result = await removeFeeItem(id);
        toast(result.ok ? { title: "Removed." } : { title: result.error, tone: "danger" });
      }}
    />
  );
}

export function ChargeStructureButton({ id, year, totalCents }: { id: string; year: number; totalCents: number }) {
  return (
    <ConfirmDialog
      trigger={<Button className="self-start">Charge these fees</Button>}
      title={`Charge ${formatRand(totalCents)} for ${year}?`}
      description="Learners are charged for the grade they are in today. Parents see every payment and its due date straight away, and get one email."
      confirmLabel="Charge fees"
      onConfirm={async () => {
        const result = await chargeFeeStructure(id, totalCents);
        toast(result.ok ? { title: `Charged to ${plural(result.data, "learner")}.` } : { title: result.error, tone: "danger" });
      }}
    />
  );
}
