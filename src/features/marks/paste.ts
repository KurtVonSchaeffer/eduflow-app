import { CsvParseError, parseCsv, type CsvRecord } from "@/features/roster/import/csv";
import { MARK_ERROR, MARK_PATTERN } from "./logic";

export type PasteLearner = { id: string; firstName: string; lastName: string; admissionNumber: string };
export type PastedMarks = { ok: true; marks: { id: string; mark: string }[]; problems: string[] } | { ok: false; error: string };

const ADMISSION_HEADINGS = ["admission number", "admission no", "admission", "adm no"];
const NAME_HEADINGS = ["learner", "learner name", "student", "student name", "name", "names", "full name", "first name", "surname", "last name"];
const LEARNER_HEADINGS = [...ADMISSION_HEADINGS, ...NAME_HEADINGS];
const MARK_HEADINGS = ["mark", "marks"];
/** What teachers write for a learner who missed it. */
const MISSED = /^(abs|absent|-)?$/i;

/** Lower case, without accents or punctuation: "O’Brien, Zoë" becomes "obrien zoe". */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\p{M}'’`]/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
/** The same for "Sipho Mokoena" and "Mokoena, Sipho". */
const nameKey = (name: string) => plain(name).split(" ").sort().join(" ");
/** Spreadsheets drop the zeros at the start of a number. */
const withoutZeros = (admission: string) => admission.trim().toUpperCase().replace(/^0+/, "");

type Columns = { admission: number[]; name: number[]; mark: number };

/** Which columns to read if this row is the headings: the mark column is named after the assessment, or "Mark". */
function columnsFrom(cells: readonly string[], title: string): Columns | null {
  const headings = cells.map(plain);
  const at = (names: readonly string[]) => headings.flatMap((h, i) => (names.includes(h) ? [i] : []));
  const [admission, name] = [at(ADMISSION_HEADINGS), at(NAME_HEADINGS)];
  const titled = at([plain(title)]).filter((i) => !admission.includes(i) && !name.includes(i));
  const mark = titled.length > 0 ? titled : at(MARK_HEADINGS);
  if (mark.length !== 1 || admission.length + name.length === 0) return null;
  // One "Learner" column can hold names or admission numbers.
  return { admission: admission.length === 0 && name.length === 1 ? name : admission, name, mark: mark[0] };
}

/**
 * Reads cells copied from a spreadsheet (tab separated) into marks for this class. Learners are matched by
 * admission number and full name; anything unclear is reported instead of guessed.
 */
export function readPastedMarks(text: string, learners: readonly PasteLearner[], assessment: { title: string; outOf: number }): PastedMarks {
  let rows: CsvRecord[];
  try {
    rows = parseCsv(text, "\t").filter(({ cells }) => cells.some((c) => c.trim() !== ""));
  } catch (e) {
    if (e instanceof CsvParseError) return { ok: false, error: `The list could not be read: ${e.message}` };
    throw e;
  }
  if (rows.length === 0) return { ok: false, error: "Paste the learners and their marks first." };

  const find = (admission: string, name: string): PasteLearner[] => {
    const typed = admission.trim().toUpperCase();
    const short = withoutZeros(typed);
    const byNumber = learners.filter((l) => l.admissionNumber.toUpperCase() === typed || (short !== "" && withoutZeros(l.admissionNumber) === short));
    const byName = learners.filter((l) => nameKey(`${l.firstName} ${l.lastName}`) === nameKey(name));
    const byBoth = byNumber.filter((l) => byName.includes(l));
    return byBoth.length > 0 ? byBoth : [...byNumber, ...byName];
  };

  const join = (cells: readonly string[], at: readonly number[]) => at.map((i) => cells[i]?.trim() ?? "").filter(Boolean).join(" ");

  const headingRow = rows.findIndex(({ cells }) => columnsFrom(cells, assessment.title) !== null);
  let columns = headingRow >= 0 ? columnsFrom(rows[headingRow].cells, assessment.title) : null;
  let body = rows.slice(headingRow + 1);
  if (!columns) {
    if (rows.some(({ cells }) => cells.length !== 2 || LEARNER_HEADINGS.includes(plain(cells[1])))) {
      return { ok: false, error: `Copy the headings too, and name the marks column “Mark” or “${assessment.title}”. Or copy only two columns: the learners and their marks.` };
    }
    columns = { admission: [0], name: [0], mark: 1 };
    const [who, mark] = rows[0].cells;
    const named = LEARNER_HEADINGS.includes(plain(who)) || [...MARK_HEADINGS, plain(assessment.title)].includes(plain(mark));
    if (named && find(who, who).length === 0 && !MARK_PATTERN.test(mark.trim())) body = rows.slice(1);
  }

  const { admission, name, mark: markColumn } = columns;
  // Above the headings, only a learner counts: the rest are titles.
  const above = rows.slice(0, Math.max(headingRow, 0)).filter(({ cells }) => find(join(cells, admission), join(cells, name)).length > 0);
  const read = [...above, ...body].map(({ line, cells }) => {
    const [number, fullName] = [join(cells, admission), join(cells, name)];
    const typed = cells[markColumn]?.trim() ?? "";
    return { line, label: fullName || number, typed, missed: MISSED.test(typed), found: find(number, fullName) };
  });
  /** In the list more than once, with at least one mark. */
  const isRepeated = (id: string) => {
    const same = read.filter((r) => r.found.length === 1 && r.found[0].id === id);
    return same.length > 1 && same.some((r) => !r.missed);
  };

  const problems: string[] = [];
  const marks: { id: string; mark: string }[] = [];
  const repeated = new Set<string>();
  for (const { line, label, typed, missed, found } of read) {
    const id = found[0]?.id;
    const mark = typed.replace(",", ".");
    if (found.length === 1 && isRepeated(id)) {
      if (repeated.has(id)) problems.push(`${label} is in the list more than once.`);
      repeated.add(id);
    } else if (missed && (label === "" || found.length === 1)) continue;
    else if (label === "") problems.push(`Row ${line}: “${typed}” has no learner next to it.`);
    else if (found.length === 0) problems.push(`${label} is not in this class.`);
    else if (found.length > 1) problems.push(`${label} could be more than one learner. Check the name and admission number, and copy both.`);
    else if (!MARK_PATTERN.test(typed)) problems.push(`${label}: “${typed}” is not a mark. ${MARK_ERROR}`);
    else if (Number(mark) > assessment.outOf) problems.push(`${label}: ${typed} is more than ${assessment.outOf}.`);
    else marks.push({ id, mark });
  }
  if (marks.length > 0) return { ok: true, marks, problems };
  return { ok: false, error: problems.length > 0 ? `No marks could be filled in. ${problems.join(" ")}` : "There are no marks in this list." };
}
