import { Field, Select } from "@/components/ui/field";
import type { AudienceOptions } from "@/features/announcements/queries";
import type { Audience } from "@/features/announcements/schemas";
import { formatGrade } from "@/features/classes/grade";

/** "Who should see this": the whole school, one grade or one class. */
export function AudienceFields({
  options,
  audience,
  onAudienceChange,
  grade,
  classId,
  fieldError,
}: {
  options: AudienceOptions;
  audience: Audience;
  onAudienceChange: (audience: Audience) => void;
  grade?: number | null;
  classId?: string | null;
  fieldError: (name: string) => string | undefined;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Who should see this" error={fieldError("audience")}>
        <Select name="audience" value={audience} onChange={(e) => onAudienceChange(e.target.value as Audience)}>
          <option value="school">Whole school</option>
          <option value="grade" disabled={options.grades.length === 0}>One grade</option>
          <option value="class" disabled={options.classes.length === 0}>One class</option>
        </Select>
      </Field>
      {audience === "grade" && (
        <Field label="Grade" error={fieldError("grade")}>
          <Select name="grade" required defaultValue={grade ?? ""}>
            <option value="" disabled>Choose a grade</option>
            {options.grades.map((g) => (
              <option key={g} value={g}>{formatGrade(g)}</option>
            ))}
          </Select>
        </Field>
      )}
      {audience === "class" && (
        <Field label="Class" error={fieldError("classId")}>
          <Select name="classId" required defaultValue={classId ?? ""}>
            <option value="" disabled>Choose a class</option>
            {options.classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </Field>
      )}
    </div>
  );
}
