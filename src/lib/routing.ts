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

export type RouteDecision = { action: "next" } | { action: "redirect"; to: string };

const PORTAL_PREFIXES: Array<{ prefix: string; role: Role }> = [
  { prefix: "/super-admin", role: "super_admin" },
  { prefix: "/admin", role: "admin" },
  { prefix: "/teacher", role: "teacher" },
  { prefix: "/parent", role: "parent" },
];

const AUTH_PAGES = ["/auth/login", "/auth/signup"];

function matchesSegment(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function decideRoute(pathname: string, role: Role | null): RouteDecision {
  const portal = PORTAL_PREFIXES.find((p) => matchesSegment(pathname, p.prefix));
  if (portal) {
    if (role === null) return { action: "redirect", to: `/auth/login?next=${encodeURIComponent(pathname)}` };
    if (role !== portal.role) return { action: "redirect", to: roleHome(role) };
    return { action: "next" };
  }
  if (role !== null && AUTH_PAGES.some((p) => matchesSegment(pathname, p))) {
    return { action: "redirect", to: roleHome(role) };
  }
  return { action: "next" };
}
