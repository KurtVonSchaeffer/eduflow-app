import type { NavItem } from "@/components/ui/nav-types";

export const teacherNav: NavItem[] = [
  { label: "Home", href: "/teacher/dashboard", icon: "home" },
  { label: "My classes", href: "/teacher/classes", icon: "classes" },
  { label: "Incidents", href: "/teacher/incidents", icon: "incidents" },
  { label: "News", href: "/teacher/announcements", icon: "announcements" },
];

/** Added to the teacher nav for grade heads only (see the teacher layout). */
export const gradeHeadNavItem: NavItem = { label: "My grade", href: "/teacher/grade", icon: "grade" };

export const parentNav: NavItem[] = [
  { label: "Home", href: "/parent/dashboard", icon: "home" },
  { label: "News", href: "/parent/announcements", icon: "announcements" },
  { label: "Add child", href: "/parent/add-child", icon: "addChild" },
  { label: "Settings", href: "/parent/settings", icon: "settings" },
];

/** Added while the school lets teachers and parents contact each other directly. */
export function messagesNavItem(portal: "teacher" | "parent", unread: number): NavItem {
  return { label: "Messages", href: `/${portal}/messages`, icon: "messages", badge: unread };
}

export const adminNav: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: "dashboard" },
  { label: "Students", href: "/admin/students", icon: "learners" },
  { label: "Classes", href: "/admin/classes", icon: "classes" },
  { label: "Grades", href: "/admin/grades", icon: "grade" },
  { label: "Attendance", href: "/admin/attendance", icon: "attendance" },
  { label: "Staff", href: "/admin/staff", icon: "staff" },
  { label: "Incidents", href: "/admin/incidents", icon: "incidents" },
  { label: "Announcements", href: "/admin/announcements", icon: "announcements" },
  { label: "Report cards", href: "/admin/reports", icon: "reports" },
  { label: "Calendar", href: "/admin/calendar", icon: "calendar" },
  { label: "Permission slips", href: "/admin/slips", icon: "slips" },
  { label: "Learning plans", href: "/admin/plans", icon: "plans" },
  { label: "Fees", href: "/admin/fees", icon: "fees" },
  { label: "Fundraisers", href: "/admin/fundraisers", icon: "fundraisers" },
  { label: "Privacy", href: "/admin/privacy", icon: "privacy" },
  { label: "Audit log", href: "/admin/audit", icon: "audit" },
  { label: "Settings", href: "/admin/settings", icon: "settings" },
];

/** A copy of `nav` with `badge` set on the item linking to `href` (0 shows no badge). */
export function withBadge(nav: readonly NavItem[], href: string, badge: number): NavItem[] {
  return nav.map((item) => (item.href === href ? { ...item, badge } : item));
}

export function superAdminNav(newDemoRequests: number): NavItem[] {
  return [
    { label: "Schools", href: "/super-admin/dashboard", icon: "schools" },
    { label: "Demo requests", href: "/super-admin/demo-requests", icon: "inbox", badge: newDemoRequests },
  ];
}
