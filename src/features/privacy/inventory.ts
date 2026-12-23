/**
 * Learner fields the product collects, and whether each has a clear operational need.
 * Flagged fields stay in the schema (removing them would break roster import) but
 * must not be required, and date of birth is treated as non-essential until consent.
 */
export type LearnerField = {
  field: string;
  table: string;
  need: string | null;
  flagged: boolean;
};

export const LEARNER_FIELD_INVENTORY: LearnerField[] = [
  { field: "first_name", table: "students", need: "Identify the learner on registers, updates and parent views.", flagged: false },
  { field: "last_name", table: "students", need: "Identify the learner on registers, updates and parent views.", flagged: false },
  { field: "admission_number", table: "students", need: "School identifier; unique per school.", flagged: false },
  { field: "class_id", table: "students", need: "Place the learner in a class for teaching and attendance.", flagged: false },
  { field: "status", table: "students", need: "Active vs withdrawn access.", flagged: false },
  {
    field: "date_of_birth",
    table: "students",
    need: null,
    flagged: true,
  },
  { field: "name/relationship/phone", table: "student_contacts", need: "Reach a responsible adult in an emergency.", flagged: false },
  { field: "allergies/conditions/medication", table: "student_medical", need: "Duty of care during the school day.", flagged: false },
  { field: "doctor_name/doctor_phone", table: "student_medical", need: "Emergency clinical contact.", flagged: false },
  { field: "notes", table: "student_medical", need: "Care notes that do not fit the structured fields.", flagged: false },
  { field: "notes", table: "student_contacts", need: null, flagged: true },
  { field: "alt_phone", table: "student_contacts", need: "Second number when the first is unanswered.", flagged: false },
];

export function flaggedLearnerFields(): LearnerField[] {
  return LEARNER_FIELD_INVENTORY.filter((f) => f.flagged);
}
