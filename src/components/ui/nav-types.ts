import {
  BookOpen, CalendarCheck, CalendarDays, ClipboardList, FileCheck, FolderOpen, GraduationCap, HandCoins, Home, Inbox, Layers, LayoutDashboard, Lock, Megaphone, MessageCircle, NotebookPen, PlusCircle, School, ScrollText, Settings, ShieldCheck, UserPlus, Users, Wallet,
  type LucideIcon,
} from "lucide-react";

/** Icons are named, not passed as components, so server layouts can build nav items. */
export const navIcons = {
  home: Home,
  dashboard: LayoutDashboard,
  classes: Users,
  grade: Layers,
  learners: BookOpen,
  staff: ShieldCheck,
  incidents: ClipboardList,
  log: PlusCircle,
  observe: NotebookPen,
  audit: ScrollText,
  schools: School,
  inbox: Inbox,
  addChild: UserPlus,
  settings: Settings,
  announcements: Megaphone,
  attendance: CalendarCheck,
  messages: MessageCircle,
  fees: Wallet,
  fundraisers: HandCoins,
  calendar: CalendarDays,
  reports: GraduationCap,
  plans: FolderOpen,
  slips: FileCheck,
  privacy: Lock,
} satisfies Record<string, LucideIcon>;

export type NavIconName = keyof typeof navIcons;

export type NavItem = { label: string; href: string; icon: NavIconName; badge?: number; exact?: boolean };

/** True when `pathname` is `href` or a child route of it. */
export function isActive(pathname: string, href: string, exact = false): boolean {
  return pathname === href || (!exact && pathname.startsWith(`${href}/`));
}
