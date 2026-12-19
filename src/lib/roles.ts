import type { Database, Tables } from "@/lib/database.types";

export type Role = Database["public"]["Enums"]["user_role"];
export type Profile = Tables<"profiles">;

/** Administrators must also enter an authenticator code (`aal2`); auth_role() enforces the same in the database. */
export function needsTwoFactor(role: Role, assuranceLevel: string | null | undefined): boolean {
  return (role === "admin" || role === "super_admin") && assuranceLevel !== "aal2";
}
