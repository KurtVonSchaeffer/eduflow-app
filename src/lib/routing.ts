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

export const TWO_FACTOR_PATH = "/auth/two-factor";

export function twoFactorUrl(next: string): string {
  return `${TWO_FACTOR_PATH}?next=${encodeURIComponent(next)}`;
}

export function decideRoute(pathname: string, role: Role | null, twoFactorPending = false): RouteDecision {
  const portal = PORTAL_PREFIXES.find((p) => matchesSegment(pathname, p.prefix));
  if (portal) {
    if (role === null) return { action: "redirect", to: `/auth/login?next=${encodeURIComponent(pathname)}` };
    if (role !== portal.role) return { action: "redirect", to: roleHome(role) };
    if (twoFactorPending) return { action: "redirect", to: twoFactorUrl(pathname) };
    return { action: "next" };
  }
  if (role !== null && AUTH_PAGES.some((p) => matchesSegment(pathname, p))) {
    return { action: "redirect", to: roleHome(role) };
  }
  return { action: "next" };
}
