/**
 * Fixed ids created by supabase/seed.sql (ruling R5). Keep in sync with the seed.
 * All seed users sign in with email `<key>@stjude.test` and password `Password123!`.
 */
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const SEED_PASSWORD = "Password123!";
/** Authenticator key of the seeded admin and super admin. */
export const SEED_TOTP_SECRET = "JBSWY3DPEHPK3PXP";

export const SEED = {
  school: id(10),
  users: {
    superAdmin: id(1),
    admin: id(2),
    teacher: id(3),
    teacher2: id(4),
    parent: id(5),
    parent2: id(6),
  },
  emails: {
    superAdmin: "superadmin@stjude.test",
    admin: "admin@stjude.test",
    teacher: "teacher@stjude.test",
    teacher2: "teacher2@stjude.test",
    parent: "parent@stjude.test",
    parent2: "parent2@stjude.test",
  },
  /** class1: teacher; class2: teacher2; class3: unassigned. */
  classes: [id(11), id(12), id(13)] as const,
  /** students[i] has admission number SJA-(i+1 padded to 3). 0-6 class1, 7-13 class2, 14-19 class3. */
  students: Array.from({ length: 20 }, (_, i) => ({
    id: id(21 + i),
    admissionNumber: `SJA-${String(i + 1).padStart(3, "0")}`,
    classId: i < 7 ? id(11) : i < 14 ? id(12) : id(13),
  })),
  /** teacher2 heads Grade 5 (classes[0] and classes[1]; classes[2] is Grade 6). */
  gradeHeads: { teacher2: 5 },
  /** `parent` guards students[0]; `parent2` guards students[7]. */
  guardianships: { parent: id(21), parent2: id(28) },
  incidents: {
    draft: id(51), // students[0]
    submitted: id(52), // students[1]
    approved: id(53), // students[0], has parent_summary
    rejected: id(54), // students[2], has review_note
    withdrawn: id(55), // students[3]
  },
  /** school: pinned, whole school; grade5: Grade 5 (class1 + class2); class3: Grade 6A only. */
  announcements: { school: id(61), grade5: id(62), class3: id(63) },
  /** students[0] has one emergency contact (Ngozi Adeyemi, aunt) and medical notes (mild asthma, no allergies). */
  contacts: { amaraAunt: id(71) },
} as const;

/** Second tenant used by isolation tests. Password is the same as SJA seed users. */
export const RVP = {
  school: id(100),
  users: {
    admin: id(101),
    teacher: id(102),
    teacher2: id(103),
    parent: id(104),
  },
  emails: {
    admin: "admin@riverside.test",
    teacher: "teacher@riverside.test",
    teacher2: "teacher2@riverside.test",
    parent: "parent@riverside.test",
  },
  classes: { gradeR: id(111), grade4: id(112), grade10: id(113) },
  students: Array.from({ length: 6 }, (_, i) => ({
    id: id(121 + i),
    admissionNumber: `RVP-${String(i + 1).padStart(3, "0")}`,
  })),
} as const;
