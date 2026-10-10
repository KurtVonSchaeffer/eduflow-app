import type { Role } from "@/lib/roles";

const HOMES: Record<Role, string> = {
  super_admin: "/super-admin/dashboard",
  admin: "/admin/dashboard",
  teacher: "/teacher/dashboard",
  parent: "/parent/dashboard",
};

export function roleHome(role: Role): string {
  return HOMES[role];
}
