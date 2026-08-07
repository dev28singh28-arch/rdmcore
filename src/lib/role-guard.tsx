import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { AppLayout } from "@/components/layout/app-layout";
import {
  SUPERADMIN_NAV,
  OWNER_NAV,
  RECEPTIONIST_NAV,
  TRAINER_NAV,
  MEMBER_NAV,
} from "@/constants/navigation";
import type { UserRole } from "@/types";
import type { NavGroup } from "@/types";
import { PageLoading } from "@/components/shared/page-loading";
import { ForcePasswordChange } from "@/components/shared/force-password-change";

interface RoleGuardProps {
  allowedRole: UserRole;
}

const NAV_MAP: Record<UserRole, NavGroup[]> = {
  superadmin: SUPERADMIN_NAV,
  owner: OWNER_NAV,
  receptionist: RECEPTIONIST_NAV,
  trainer: TRAINER_NAV,
  member: MEMBER_NAV,
};

const DASHBOARD_PATHS: Record<UserRole, string> = {
  superadmin: "/superadmin/gyms",
  owner: "/owner/dashboard",
  receptionist: "/receptionist/dashboard",
  trainer: "/trainer/dashboard",
  member: "/member/dashboard",
};

export function RoleGuard({ allowedRole }: RoleGuardProps) {
  const { isAuthenticated, role, loading, mustChangePassword } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoading />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (role !== allowedRole) {
    return <Navigate to={DASHBOARD_PATHS[role ?? "member"]} replace />;
  }

  if (allowedRole === "member" && mustChangePassword) {
    return <ForcePasswordChange />;
  }

  return (
    <AppLayout navGroups={NAV_MAP[allowedRole]}>
      <Outlet />
    </AppLayout>
  );
}

export function AuthRedirect() {
  const { isAuthenticated, role, loading } = useAuth();

  if (loading) return <PageLoading />;

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={DASHBOARD_PATHS[role ?? "member"]} replace />;
}
