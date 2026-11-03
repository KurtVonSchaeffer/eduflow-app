"use client";

import { Download, FileUp, RotateCcw } from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { Field, FormError, Input } from "@/components/ui/field";
import { StatCard } from "@/components/ui/stat-card";
import { formatGrade } from "@/features/classes/grade";
import { confirmStudentImport, previewStudentImport, type ImportResult } from "@/features/roster/import/actions";
import type { ImportPreview, PreviewRow, RowAction } from "@/features/roster/import/classify";
import { plural } from "@/lib/format";

const ACTION_CHIP: Record<RowAction, { label: string; tone: "success" | "sky" | "neutral" | "danger" }> = {
  new: { label: "New", tone: "success" },
  update: { label: "Update", tone: "sky" },
  unchanged: { label: "No change", tone: "neutral" },
  error: { label: "Error", tone: "danger" },
};

/** Upload → preview → confirm. "Choose another file" remounts the flow to clear both action states. */
export function StudentImport() {
  const [attempt, setAttempt] = useState(0);
  return <ImportFlow key={attempt} onRestart={() => setAttempt((n) => n + 1)} />;
}

function ImportFlow({ onRestart }: { onRestart: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  // Keep the submitted file so Confirm can send the same file again (the server re-checks it).
  const [previewState, previewAction, previewing] = useActionState(
    (prev: Awaited<ReturnType<typeof previewStudentImport>> | null, form: FormData) => {
      const submitted = form.get("file");
      setFile(submitted instanceof File ? submitted : null);
      return previewStudentImport(prev, form);
    },
    null,
  );
  const [result, confirmAction, importing] = useActionState(confirmStudentImport, null);

  if (result?.ok) return <ImportDone result={result.data} />;

  if (previewState?.ok && file) {
    const confirm = () => {
      const form = new FormData();
      form.set("file", file);
      startTransition(() => confirmAction(form));
    };
    return (
      <PreviewStep
        fileName={previewState.data.fileName}
        preview={previewState.data.preview}
        onConfirm={confirm}
        onRestart={onRestart}
        importing={importing}
        error={result && !result.ok ? result.error : undefined}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Card title="Use the template">
        <div className="flex flex-col gap-4 text-sm text-ink-muted">
          <p>
            Put one learner on each row. Admission number, first name and last name are required. Date of birth (as
            YYYY-MM-DD), class and grade (R or 1 to 12) are optional.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Learners already on EduFlow are matched by admission number and updated.</li>
            <li>A blank date of birth or class keeps what is already saved.</li>
            <li>Classes that don&apos;t exist yet are created with the grade in the file.</li>
            <li>Withdrawn learners stay withdrawn.</li>
          </ul>
          <div>
            <Button asChild variant="soft">
              <a href="/admin/students/import/template" download>
                <Download aria-hidden className="size-4" />
                Download template
              </a>
            </Button>
          </div>
        </div>
      </Card>

      <form action={previewAction} className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card sm:p-6">
        <Field label="CSV file" hint="Up to 1 MB and 2 000 learners. You can check the file before anything is saved.">
          <Input
            type="file"
            name="file"
            accept=".csv,text/csv"
            required
            className="py-2.5 file:mr-3 file:rounded-full file:border-0 file:bg-surface file:px-3 file:py-1 file:text-sm file:font-semibold file:text-ink"
          />
        </Field>
        <FormError message={previewState && !previewState.ok ? previewState.error : undefined} />
        <div>
          <Button type="submit" loading={previewing}>
            <FileUp aria-hidden className="size-4" />
            Check file
          </Button>
        </div>
      </form>
    </div>
  );
}

function PreviewStep({
  fileName,
  preview,
  onConfirm,
  onRestart,
  importing,
  error,
}: {
  fileName: string;
  preview: ImportPreview;
  onConfirm: () => void;
  onRestart: () => void;
  importing: boolean;
  error?: string;
}) {
  const { counts, rows, newClasses } = preview;
  const hasErrors = counts.errors > 0;
  const errorRows = rows.filter((r) => r.action === "error");
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-ink-muted">
        Checked <span className="font-semibold text-ink [overflow-wrap:anywhere]">{fileName}</span>: {plural(rows.length, "row")}. Nothing has been saved yet.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="mint" label="New learners" value={counts.new} testId="import-count-new" />
        <StatCard tone="sky" label="Updated" value={counts.updated} testId="import-count-updated" />
        <StatCard tone="lavender" label="No change" value={counts.unchanged} testId="import-count-unchanged" />
        <StatCard tone="rose" label="Errors" value={counts.errors} testId="import-count-errors" />
      </div>

      {hasErrors && (
        <Card title="Fix these rows first">
          <p className="mb-3 text-sm text-ink-muted">Correct the file and upload it again. Nothing is imported while any row has an error.</p>
          <ul className="flex flex-col gap-2 text-sm text-ink" data-testid="import-errors">
            {errorRows.map((r) => (
              <li key={r.line} className="[overflow-wrap:anywhere]">
                <span className="font-semibold">Row {r.line}:</span> {r.errors.join(" ")}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {newClasses.length > 0 && (
        <p className="text-sm text-ink-muted [overflow-wrap:anywhere]">
          {newClasses.length === 1 ? "New class" : "New classes"}: <span className="font-semibold text-ink">{newClasses.join(", ")}</span>
        </p>
      )}

      <FormError message={error} />
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onConfirm} disabled={hasErrors} loading={importing}>
          Confirm import
        </Button>
        <Button type="button" variant="soft" onClick={onRestart} disabled={importing}>
          <RotateCcw aria-hidden className="size-4" />
          Choose another file
        </Button>
      </div>

      <DataTable
        caption="Learners in the file"
        rows={rows}
        rowKey={(r) => String(r.line)}
        empty={null}
        columns={[
          { key: "row", header: "Row", cell: (r) => r.line },
          { key: "admission", header: "Admission no.", cell: (r) => <span className="font-mono text-ink-muted">{r.admissionNumber || "—"}</span> },
          { key: "name", header: "Name", cell: (r) => [r.lastName, r.firstName].filter(Boolean).join(", ") || "—" },
          { key: "class", header: "Class", cell: (r) => <ClassCell row={r} /> },
          {
            key: "action",
            header: "Action",
            cell: (r) => (
              <span className="inline-flex flex-wrap justify-end gap-1.5 md:justify-start">
                <Chip tone={ACTION_CHIP[r.action].tone}>{ACTION_CHIP[r.action].label}</Chip>
                {r.withdrawn && r.action !== "error" && <Chip>Stays withdrawn</Chip>}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}

function ClassCell({ row }: { row: PreviewRow }) {
  if (!row.className) return <>—</>;
  const grade = formatGrade(row.grade);
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-1.5 md:justify-start">
      <span>{row.className}</span>
      {row.newClass && <Chip tone="peach">{grade ? `New class, ${grade}` : "New class"}</Chip>}
    </span>
  );
}

function ImportDone({ result }: { result: ImportResult }) {
  const parts = [
    `${plural(result.created, "learner")} added`,
    `${result.updated} updated`,
    `${result.unchanged} unchanged`,
  ];
  return (
    <Card title="Import complete">
      <p role="status" className="mb-4 text-sm text-ink" data-testid="import-result">
        {parts.join(", ")}.
        {result.classesCreated > 0 && ` ${plural(result.classesCreated, "class", "classes")} created.`}
      </p>
      <Button asChild>
        <Link href="/admin/students">Back to students</Link>
      </Button>
    </Card>
  );
}
