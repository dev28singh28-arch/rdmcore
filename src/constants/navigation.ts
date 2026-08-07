import { LayoutDashboard, Users, UserCog, CreditCard, CalendarCheck, ChartBar as BarChart3, Settings, User, QrCode, Dumbbell, ClipboardList, Receipt, BadgeCheck, UserCheck, FileText } from "lucide-react";
import type { NavGroup } from "@/types";

export const SUPERADMIN_NAV: NavGroup[] = [
  {
    label: "Admin",
    items: [
      { label: "Gyms", href: "/superadmin/gyms", icon: UserCog },
    ],
  },
];

export const OWNER_NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/owner/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Management",
    items: [
      { label: "Members", href: "/owner/members", icon: Users },
      { label: "Staff", href: "/owner/staff", icon: UserCog },
      { label: "Membership Plans", href: "/owner/plans", icon: BadgeCheck },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Attendance", href: "/owner/attendance", icon: CalendarCheck },
      { label: "Payments", href: "/owner/payments", icon: CreditCard },
      { label: "Expenses", href: "/owner/expenses", icon: Receipt },
      { label: "Reports", href: "/owner/reports", icon: BarChart3 },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Settings", href: "/owner/settings", icon: Settings },
      { label: "Profile", href: "/owner/profile", icon: User },
    ],
  },
];

export const RECEPTIONIST_NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/receptionist/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Members", href: "/receptionist/members", icon: Users },
      { label: "Attendance", href: "/receptionist/attendance", icon: CalendarCheck },
      { label: "Payments", href: "/receptionist/payments", icon: CreditCard },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Profile", href: "/receptionist/profile", icon: User },
    ],
  },
];

export const TRAINER_NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/trainer/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Coaching",
    items: [
      { label: "Assigned Members", href: "/trainer/members", icon: UserCheck },
      { label: "Workout Plans", href: "/trainer/workouts", icon: Dumbbell },
      { label: "Progress Notes", href: "/trainer/progress", icon: ClipboardList },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Profile", href: "/trainer/profile", icon: User },
    ],
  },
];

export const MEMBER_NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/member/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "My Fitness",
    items: [
      { label: "QR Code", href: "/member/qr", icon: QrCode },
      { label: "Membership", href: "/member/membership", icon: BadgeCheck },
      { label: "Workout Plan", href: "/member/workout", icon: Dumbbell },
    ],
  },
  {
    label: "History",
    items: [
      { label: "Payment History", href: "/member/payments", icon: Receipt },
      { label: "Attendance History", href: "/member/attendance", icon: FileText },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Profile", href: "/member/profile", icon: User },
    ],
  },
];
