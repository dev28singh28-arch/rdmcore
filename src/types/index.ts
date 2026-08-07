export type UserRole = "superadmin" | "owner" | "receptionist" | "trainer" | "member";

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  gym_id?: string | null;
  gym_name?: string | null;
  role: UserRole;
  status: "active" | "inactive";
  created_at: string;
}

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export interface NavGroup {
  label?: string;
  items: NavItem[];
}

export interface Client {
  id: string;
  name: string;
  logoUrl?: string;
  primaryColor?: string;
}
