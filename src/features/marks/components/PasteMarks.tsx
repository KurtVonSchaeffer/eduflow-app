"use client";

import { ClipboardPaste } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Textarea } from "@/components/ui/field";
import { readPastedMarks, type PasteLearner, type PastedMarks } from "@/features/marks/paste";

export function PasteMarks({ title, outOf, learners, onFill }: { title: string; outOf: number; learners: readonly PasteLearner[]; onFill: (result: Extract<PastedMarks, { ok: true }>) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();

  function onOpenChange(next: boolean) {
    setOpen(next);
    setText("");
    setError(undefined);
  }

  function fillIn() {
    const result = readPastedMarks(text, learners, { title, outOf });
    if (!result.ok) return setError(result.error);
    onFill(result);
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        <Button type="button" variant="soft" className="self-start">
          <ClipboardPaste aria-hidden className="size-4" />
          Paste from a spreadsheet
        </Button>
      }
      title="Paste marks"
      description="In Excel or Google Sheets, select the learners and their marks, copy them, and paste them here. You check the marks before they are saved."
    >
      <div className="flex flex-col gap-4">
        <Field label="Learners and marks" hint="Learners can be names or admission numbers, in any order.">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} spellCheck={false} placeholder={"Mokoena, Sipho\t42\nPatel, Aisha\t38"} className="whitespace-pre" />
        </Field>
        <FormError message={error} />
        <Button type="button" onClick={fillIn}>Fill in marks</Button>
      </div>
    </Dialog>
  );
}
