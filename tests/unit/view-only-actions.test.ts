import { beforeEach, expect, test, vi } from "vitest";

// The database check does not see saves made with the service key, so these actions must stop by themselves.
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/revalidate", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/ip", () => ({ hashIp: () => "ip", hashParent: () => "parent" }));
vi.mock("@/lib/env", () => ({ publicEnv: () => ({ NEXT_PUBLIC_SITE_URL: "http://localhost" }), mailEnv: () => ({}) }));
const requireActionRole = vi.fn();
vi.mock("@/lib/auth", () => ({ requireActionRole }));
const refused = { ok: false, error: "view-only" };
const viewOnlyFailure = vi.fn(async () => refused);
vi.mock("@/features/schools/view-only", () => ({ viewOnlyFailure }));

const SCHOOL = "00000000-0000-4000-8000-000000000010";
const ID = "00000000-0000-4000-8000-000000000020";
const signUp = vi.fn();
const inviteUserByEmail = vi.fn();
const rpc = vi.fn();
const from = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createServerSupabase: async () => ({ auth: { signUp }, rpc, from }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => ({ rpc, from, auth: { admin: { inviteUserByEmail } } }) }));

const { inviteStaff } = await import("@/features/staff/actions");
const { addChild } = await import("@/features/guardians/actions");
const { signUpParent } = await import("@/features/auth/actions");
const { retryAnnouncementEmails } = await import("@/features/announcements/actions");

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
};
const as = (role: string) => requireActionRole.mockResolvedValue({ id: ID, school_id: SCHOOL, role });
const code = "ALP-ABCD-EFGH";

beforeEach(() => vi.clearAllMocks());

test("an admin invites no staff", async () => {
  as("admin");
  expect(await inviteStaff(null, form({ fullName: "Lerato M", email: "l@example.test", role: "teacher" }))).toEqual(refused);
  expect(viewOnlyFailure).toHaveBeenCalledWith(SCHOOL);
  expect(inviteUserByEmail).not.toHaveBeenCalled();
});

test("a super-admin still can, so the school can get a new administrator", async () => {
  as("super_admin");
  from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }), insert: async () => ({ error: null }) });
  inviteUserByEmail.mockResolvedValue({ data: { user: { id: ID } }, error: null });
  expect((await inviteStaff(null, form({ fullName: "Lerato M", email: "l@example.test", role: "admin", schoolId: SCHOOL }))).ok).toBe(true);
});

test("a parent links no child", async () => {
  as("parent");
  expect(await addChild(null, form({ code, acceptPrivacy: "on" }))).toEqual(refused);
  expect(rpc).not.toHaveBeenCalled();
});

test("nobody signs up as a parent, and no account is made", async () => {
  rpc.mockResolvedValue({ data: SCHOOL, error: null }); // the code itself is good
  expect(await signUpParent(null, form({ fullName: "Palesa P", email: "p@example.test", password: "LaunchParent123!", code, acceptPrivacy: "on" }))).toEqual(refused);
  expect(viewOnlyFailure).toHaveBeenCalledWith(SCHOOL);
  expect(signUp).not.toHaveBeenCalled();
});

test("announcement emails are not sent again", async () => {
  as("admin");
  expect(await retryAnnouncementEmails(ID)).toEqual(refused);
  expect(rpc).not.toHaveBeenCalled();
});
