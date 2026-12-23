"use client";

import { ArrowLeft, ArrowRight, CalendarRange, GraduationCap, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { GradientCard } from "@/components/ui/gradient-card";
import { StatCard } from "@/components/ui/stat-card";
import { GRADE_OPTIONS, formatGrade, type GradeOption } from "@/features/classes/grade";
import { confirmRollover, type RolloverResult } from "@/features/rollover/actions";
import {
  MAX_CLASS_NAME,
  buildRolloverPayload,
  isValidAcademicYear,
  suggestTarget,
  summariseRollover,
  type RolloverClass,
  type RolloverTarget,
} from "@/features/rollover/logic";
import { plural } from "@/lib/format";

type Draft = { leaving: boolean; name: string; grade: number | null };
type Step = "year" | "classes" | "preview";

function initialDrafts(classes: RolloverClass[]): Record<string, Draft> {
  const drafts: Record<string, Draft> = {};
  for (const c of classes) {
    const t = suggestTarget(c);
    drafts[c.id] = t.leaving ? { leaving: true, name: c.name, grade: c.grade } : { leaving: false, name: t.name, grade: t.grade };
  }
  return drafts;
}

const toTarget = (classId: string, d: Draft): RolloverTarget =>
  d.leaving ? { classId, leaving: true } : { classId, leaving: false, name: d.name, grade: d.grade };

/** Pick year → choose where each class goes → preview and confirm → next steps. */
export function RolloverWizard({
  classes,
  defaultYear,
  gradeOptions = GRADE_OPTIONS,
}: {
  classes: RolloverClass[];
  defaultYear: string;
  gradeOptions?: GradeOption[];
}) {
  const [step, setStep] = useState<Step>("year");
  const [year, setYear] = useState(defaultYear);
  const [yearError, setYearError] = useState<string>();
  const [drafts, setDrafts] = useState(() => initialDrafts(classes));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string>();
  const [result, setResult] = useState<RolloverResult | null>(null);

  const trimmedYear = year.trim();
  // Classes from an earlier year (or none) move on; classes already in the new year stay as they are.
  const eligible = useMemo(() => classes.filter((c) => !c.academicYear || c.academicYear < trimmedYear), [classes, trimmedYear]);
  const existingInYear = useMemo(() => classes.filter((c) => c.academicYear === trimmedYear).map((c) => c.name), [classes, trimmedYear]);
  const targets = eligible.map((c) => toTarget(c.id, drafts[c.id]));

  if (result) return <RolloverDone result={result} />;

  const goToClasses = () => {
    if (!isValidAcademicYear(trimmedYear)) {
      setYearError("Enter two consecutive years, like 2027-2028.");
      return;
    }
    if (eligible.length === 0) {
      setYearError(`There are no classes from before ${trimmedYear} to move on.`);
      return;
    }
    setYearError(undefined);
    setStep("classes");
  };

  const goToPreview = () => {
    const built = buildRolloverPayload(trimmedYear, eligible, targets);
    if (!built.ok) {
      setErrors(built.errors);
      return;
    }
    setErrors({});
    setSubmitError(undefined);
    setStep("preview");
  };

  const update = (id: string, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  if (step === "year") {
    return (
      <Card title="Step 1 of 3: the new school year">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            goToClasses();
          }}
        >
          <p className="text-sm text-ink-muted">
            Every class moves on to the new year. Learners move up to their new class, learners in their last year leave
            school, and the old classes are archived so their history stays.
          </p>
          <Field label="New school year" hint="Two consecutive years, like 2027-2028." error={yearError}>
            <Input name="academicYear" value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" autoComplete="off" maxLength={9} />
          </Field>
          <div>
            <Button type="submit">
              Next
              <ArrowRight aria-hidden className="size-4" />
            </Button>
          </div>
        </form>
      </Card>
    );
  }

  if (step === "classes") {
    return (
      <div className="flex flex-col gap-5">
        <p className="text-sm text-ink-muted">
          Step 2 of 3: choose where each class goes in <span className="font-semibold text-ink">{trimmedYear}</span>. Classes
          with the same new name are combined into one class.
        </p>
        <FormError message={errors[""]} />
        <ul className="flex flex-col gap-3" aria-label="Classes">
          {eligible.map((c) => {
            const d = drafts[c.id];
            const grade = formatGrade(c.grade);
            return (
              <li key={c.id} className="rounded-card bg-surface p-4 shadow-card sm:p-5" data-testid={`rollover-class-${c.id}`}>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <h2 className="mr-auto min-w-0 font-headline text-lg font-extrabold break-words text-ink">{c.name}</h2>
                  {grade && <Chip tone="lavender">{grade}</Chip>}
                  <Chip tone="sky" icon={Users}>
                    {plural(c.learnerCount, "learner")}
                  </Chip>
                </div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)]">
                  <Field label="Next year">
                    <Select value={d.leaving ? "leaving" : "move"} onChange={(e) => update(c.id, { leaving: e.target.value === "leaving" })}>
                      <option value="move">Move to a class</option>
                      <option value="leaving">Leaving school</option>
                    </Select>
                  </Field>
                  {!d.leaving && (
                    <>
                      <Field label="New class name" error={errors[c.id]}>
                        <Input value={d.name} maxLength={MAX_CLASS_NAME} onChange={(e) => update(c.id, { name: e.target.value })} autoComplete="off" />
                      </Field>
                      <Field label="New grade">
                        <Select
                          value={d.grade === null ? "" : String(d.grade)}
                          onChange={(e) => update(c.id, { grade: e.target.value === "" ? null : Number(e.target.value) })}
                        >
                          <option value="">No grade</option>
                          {gradeOptions.map((g) => (
                            <option key={g.value} value={g.value}>
                              {g.label}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    </>
                  )}
                  {d.leaving && (
                    <p className="self-end pb-2.5 text-sm text-ink-muted sm:col-span-2">
                      {c.learnerCount > 0
                        ? `${plural(c.learnerCount, "learner")} will be withdrawn and their parent link codes cancelled.`
                        : "No learners to withdraw."}
                      {errors[c.id] && <span className="mt-1 block text-xs font-medium text-danger">{errors[c.id]}</span>}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={goToPreview}>
            Preview
            <ArrowRight aria-hidden className="size-4" />
          </Button>
          <Button type="button" variant="soft" onClick={() => setStep("year")}>
            <ArrowLeft aria-hidden className="size-4" />
            Back
          </Button>
        </div>
      </div>
    );
  }

  const summary = summariseRollover(eligible, targets, existingInYear);
  const byId = new Map(eligible.map((c) => [c.id, c]));
  const confirm = async () => {
    setSubmitError(undefined);
    const res = await confirmRollover(trimmedYear, targets);
    if (res.ok) setResult(res.data);
    else setSubmitError(res.error);
  };

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-ink-muted">
        Step 3 of 3: check the changes for <span className="font-semibold text-ink">{trimmedYear}</span>. Nothing has been
        saved yet.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="mint" label="New classes" value={summary.newClasses.length} testId="rollover-count-new-classes" />
        <StatCard tone="sky" label="Learners moving" value={summary.learnersMoving} testId="rollover-count-moving" />
        <StatCard tone="peach" label="Learners leaving" value={summary.learnersLeaving} testId="rollover-count-leaving" />
        <StatCard tone="lavender" label="Classes archived" value={summary.classesArchived} testId="rollover-count-archived" />
      </div>

      {summary.reusedClasses.length > 0 && (
        <p className="text-sm text-ink-muted [overflow-wrap:anywhere]">
          Already set up for {trimmedYear}, learners join these classes:{" "}
          <span className="font-semibold text-ink">{summary.reusedClasses.join(", ")}</span>
        </p>
      )}

      <DataTable
        caption={`Where each class goes in ${trimmedYear}`}
        rows={targets}
        rowKey={(t) => t.classId}
        empty={null}
        columns={[
          { key: "class", header: "Class now", cell: (t) => <span className="font-semibold">{byId.get(t.classId)?.name}</span> },
          { key: "learners", header: "Learners", cell: (t) => byId.get(t.classId)?.learnerCount ?? 0 },
          {
            key: "target",
            header: `In ${trimmedYear}`,
            cell: (t) =>
              t.leaving ? (
                <Chip tone="peach">Leaving school</Chip>
              ) : (
                <span className="inline-flex flex-wrap items-center justify-end gap-1.5 md:justify-start">
                  <span>{t.name.trim()}</span>
                  {formatGrade(t.grade) && <Chip tone="lavender">{formatGrade(t.grade)}</Chip>}
                </span>
              ),
          },
        ]}
      />

      <p className="text-sm text-ink-muted">
        Teachers are not carried over, because class teachers usually change each year. You can assign them to the new
        classes straight after this.
      </p>

      <FormError message={submitError} />
      <div className="flex flex-wrap gap-3">
        <ConfirmDialog
          trigger={
            <Button type="button">
              <CalendarRange aria-hidden className="size-4" />
              Move to {trimmedYear}
            </Button>
          }
          title={`Move the school to ${trimmedYear}?`}
          description={`${plural(summary.learnersMoving, "learner")} move up, ${plural(summary.learnersLeaving, "learner")} ${
            summary.learnersLeaving === 1 ? "is" : "are"
          } withdrawn and ${plural(summary.classesArchived, "class", "classes")} archived. This can't be undone in one step.`}
          confirmLabel="Yes, move on"
          onConfirm={confirm}
        />
        <Button type="button" variant="soft" onClick={() => setStep("classes")}>
          <ArrowLeft aria-hidden className="size-4" />
          Back
        </Button>
      </div>
    </div>
  );
}

function RolloverDone({ result }: { result: RolloverResult }) {
  return (
    <div className="flex flex-col gap-5">
      <GradientCard tone="mint" eyebrow="Year-end rollover done" title={`The school is set up for ${result.academicYear}`} illustration="check">
        <p role="status" className="text-sm text-ink" data-testid="rollover-result">
          {plural(result.learnersMoved, "learner")} moved up, {plural(result.learnersWithdrawn, "learner")} withdrawn,{" "}
          {plural(result.classesCreated, "new class", "new classes")} created and {plural(result.classesArchived, "class", "classes")}{" "}
          archived.
        </p>
      </GradientCard>
      <Card title="Next steps">
        <ul className="flex flex-col gap-2">
          <NextStep href="/admin/classes" icon={GraduationCap} label="Assign teachers to the new classes" />
          <NextStep href="/admin/students?status=withdrawn" icon={Users} label="Check the learners who left" />
          <NextStep href="/admin/students/import" icon={UserPlus} label="Add new learners from a CSV file" />
        </ul>
      </Card>
    </div>
  );
}

function NextStep({ href, icon: Icon, label }: { href: string; icon: typeof Users; label: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-11 items-center gap-3 rounded-field px-3 py-2 text-sm font-semibold text-ink hover:bg-surface-muted">
        <Icon aria-hidden className="size-5 shrink-0 text-ink-muted" />
        <span className="min-w-0 flex-1">{label}</span>
        <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
      </Link>
    </li>
  );
}
