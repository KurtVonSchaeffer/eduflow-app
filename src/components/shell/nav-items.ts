import type { NavItem } from "@/components/ui/nav-types";

export const teacherNav: NavItem[] = [
  { label: "Home", href: "/teacher/dashboard", icon: "home" },
  { label: "My classes", href: "/teacher/classes", icon: "classes" },
  { label: "Incidents", href: "/teacher/incidents", icon: "incidents" },
  { label: "News", href: "/teacher/announcements", icon: "announcements" },
];

export const parentNav: NavItem[] = [
  { label: "Home", href: "/parent/dashboard", icon: "home" },
  { label: "News", href: "/parent/announcements", icon: "announcements" },
  { label: "Add child", href: "/parent/add-child", icon: "addChild" },
  { label: "Settings", href: "/parent/settings", icon: "settings" },
];

export const adminNav: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: "dashboard" },
  { label: "Students", href: "/admin/students", icon: "learners" },
  { label: "Classes", href: "/admin/classes", icon: "classes" },
  { label: "Staff", href: "/admin/staff", icon: "staff" },
  { label: "Incidents", href: "/admin/incidents", icon: "incidents" },
  { label: "Announcements", href: "/admin/announcements", icon: "announcements" },
  { label: "Audit log", href: "/admin/audit", icon: "audit" },
  { label: "Settings", href: "/admin/settings", icon: "settings" },
];

export function superAdminNav(newDemoRequests: number): NavItem[] {
  return [
    { label: "Schools", href: "/super-admin/dashboard", icon: "schools" },
    { label: "Demo requests", href: "/super-admin/demo-requests", icon: "inbox", badge: newDemoRequests },
  ];
}
