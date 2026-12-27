import type { StudentSummary } from "@/features/classes/queries";
import type { DemoRequestRow } from "@/features/demo-requests/queries";
import type { ChildSummary } from "@/features/guardians/queries";
import type { IncidentRow } from "@/features/incidents/queries";
import type { StudentRow } from "@/features/roster/queries";

/** Demo vs worst-case data for /dev/break. Worst-case values are realistic or at the schema limit (roster 80/80/30, incident title 120, demo school 150, message 2000). */
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const at = "2026-10-30T09:15:00Z";

export type Fixture = { roster: StudentSummary[]; incidents: IncidentRow[]; students: StudentRow[]; children: ChildSummary[]; demo: DemoRequestRow[] };

const student = (n: number, firstName: string, lastName: string, admissionNumber: string): StudentSummary => ({ id: id(n), firstName, lastName, admissionNumber, classId: id(900) });
const incident = (n: number, title: string, studentName: string, status: IncidentRow["status"]): IncidentRow => ({ id: id(n), title, studentName, status, type: "behavioural", severity: "low", occurred_at: at, updated_at: at });
const row = (s: StudentSummary, className: string | null, guardianCount: number): StudentRow => ({
  id: s.id, first_name: s.firstName, last_name: s.lastName, admission_number: s.admissionNumber, class_id: s.classId, className, guardianCount,
  created_at: at, date_of_birth: null, school_id: id(10), search_text: null, status: "active",
});
const demoRequest = (n: number, over: Partial<DemoRequestRow>): DemoRequestRow => ({
  id: id(n), school_name: "Hillview Primary", full_name: "Thandi Mokoena", role: "Principal", email: "head@hillview.co.za", phone: null,
  learner_band: "200_500", message: null, internal_note: null, status: "new", consented_at: at, created_at: at, updated_at: at, closed_at: null, ip_hash: "x",
  ...over,
});

const worstTitle = "Repeated disruption during the Grade 7 mathematics assessment after being asked twice to put the phone away (third time this term)";

const demoRoster = [student(1, "Ama", "Mensah", "SJA-001"), student(2, "Ben", "Botha", "SJA-002"), student(3, "Chloe", "Naidoo", "SJA-003")];

export const demo: Fixture = {
  roster: demoRoster,
  incidents: [incident(11, "Disagreement in maths", "Ama Mensah", "submitted"), incident(12, "Great teamwork in science", "Ben Botha", "approved")],
  students: demoRoster.map((s, i) => row(s, "Grade 4A", i % 2 ? 1 : 2)),
  children: [{ id: id(1), firstName: "Ama", lastName: "Mensah", classId: null, className: "Grade 4A", homeroomTeacher: "Ms Dlamini", latestUpdate: { title: "Great teamwork in science", occurredAt: at }, newUpdates: 1 }],
  demo: [demoRequest(21, {})],
};

const worstRoster = [
  student(31, "Nomvuyiseko Thandolwethu", "Mkhize-Dlamini-Ngcobo", "SJA-2026-GR07-000418-BOARDER"), // 30 chars: the admission limit
  student(32, "Jo", "Li", "7"),
  student(33, "Johannes Petrus Gerhardus", "van der Westhuizen", "SJA-031"),
  student(34, "Aleksandra Maria Katarzyna Bożena", "Wiśniewska-Kowalczyk-Zielińska-Dąbrowska", "SJA-032"), // 33 / 40 chars
];

export const worst: Fixture = {
  roster: worstRoster,
  incidents: [
    incident(41, "Repeated disruption during the Grade 7 mathematics assessment after being asked twice to put the phone away (third time this term)", "Nomvuyiseko Thandolwethu Mkhize-Dlamini-Ngcobo", "submitted"), // 120-char title
    incident(42, "Hurt", "Jo Li", "rejected"),
    incident(43, "Lost/misplaced: bartholomew.fitzgerald@northwind-industries-holdings.example.com", "Johannes Petrus Gerhardus van der Westhuizen", "withdrawn"),
  ],
  students: [row(worstRoster[0], "Grade 7 — Mathematics Extension & Enrichment (Afrikaans medium)", 0), row(worstRoster[1], null, 1), row(worstRoster[2], "Gr R", 12), row(worstRoster[3], "Grade 12B", 3)],
  children: [
    { id: id(31), firstName: worstRoster[3].firstName, lastName: worstRoster[3].lastName, classId: null, className: "Grade 7 — Mathematics Extension & Enrichment (Afrikaans medium)", homeroomTeacher: "Mrs Elizabeth-Anne Vermeulen-Oosthuizen", latestUpdate: { title: worstTitle, occurredAt: at }, newUpdates: 128 },
    { id: id(32), firstName: "Jo", lastName: "Li", classId: null, className: null, homeroomTeacher: null, latestUpdate: null, newUpdates: 0 },
  ],
  demo: [
    demoRequest(51, {
      school_name: "Hoërskool Generaal Jacobus Hercules de la Rey Akademie vir Wiskunde, Wetenskap en Tegnologie — Noordwes Provinsie (Potchefstroom kampus)",
      full_name: "Aleksandra Wiśniewska-Kowalczyk", role: "Deputy Principal: Curriculum, Assessment & Learner Support (FET Phase)",
      email: "bartholomew.fitzgerald@northwind-industries-holdings.example.com", phone: "+27 (0)21 555 0100 ext. 2045", learner_band: "over_1000",
      message: "We have Grades R to 12 across two campuses.\n\n".repeat(3) + "Please call after 14:00.", internal_note: null, status: "contacted",
    }),
    demoRequest(52, { school_name: "AB", full_name: "Jo", role: "IT", email: "jo@a.za", status: "closed" }),
  ],
};


export const empty: Fixture = { roster: [], incidents: [], students: [], children: [], demo: [] };
export const one: Fixture = { roster: demo.roster.slice(0, 1), incidents: demo.incidents.slice(0, 1), students: demo.students.slice(0, 1), children: demo.children, demo: demo.demo };
