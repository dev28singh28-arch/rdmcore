import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/lib/auth-context";
import { RoleGuard, AuthRedirect } from "@/lib/role-guard";

// Public
import LoginPage from "@/pages/public/login";
import RegisterPage from "@/pages/public/register";
import NotFoundPage from "@/pages/not-found";

// Owner
import OwnerDashboard from "@/pages/owner/dashboard";
import OwnerMembers from "@/pages/owner/members";
import OwnerStaff from "@/pages/owner/staff";
import OwnerPlans from "@/pages/owner/plans";
import OwnerAttendance from "@/pages/owner/attendance";
import OwnerPayments from "@/pages/owner/payments";
import OwnerExpenses from "@/pages/owner/expenses";
import OwnerReports from "@/pages/owner/reports";
import OwnerSettings from "@/pages/owner/settings";
import OwnerProfile from "@/pages/owner/profile";

// Receptionist
import ReceptionistDashboard from "@/pages/receptionist/dashboard";
import ReceptionistMembers from "@/pages/receptionist/members";
import ReceptionistAttendance from "@/pages/receptionist/attendance";
import ReceptionistPayments from "@/pages/receptionist/payments";
import ReceptionistProfile from "@/pages/receptionist/profile";

// Trainer
import TrainerDashboard from "@/pages/trainer/dashboard";
import TrainerMembers from "@/pages/trainer/members";
import TrainerWorkouts from "@/pages/trainer/workouts";
import TrainerProgress from "@/pages/trainer/progress";
import TrainerProfile from "@/pages/trainer/profile";

// Member
import MemberDashboard from "@/pages/member/dashboard";
import MemberQR from "@/pages/member/qr";
import MemberMembership from "@/pages/member/membership";
import MemberWorkout from "@/pages/member/workout";
import MemberDiet from "@/pages/member/diet";
import MemberPayments from "@/pages/member/payments";
import MemberAttendance from "@/pages/member/attendance";
import MemberProfile from "@/pages/member/profile";

// Superadmin
import SuperadminGyms from "@/pages/superadmin/gyms";

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Root redirect */}
          <Route path="/" element={<AuthRedirect />} />

          {/* Public */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Superadmin */}
          <Route element={<RoleGuard allowedRole="superadmin" />}>
            <Route path="/superadmin/gyms" element={<SuperadminGyms />} />
            <Route path="/superadmin/profile" element={<Navigate to="/superadmin/gyms" replace />} />
          </Route>

          {/* Owner */}
          <Route element={<RoleGuard allowedRole="owner" />}>
            <Route path="/owner/dashboard" element={<OwnerDashboard />} />
            <Route path="/owner/members" element={<OwnerMembers />} />
            <Route path="/owner/staff" element={<OwnerStaff />} />
            <Route path="/owner/plans" element={<OwnerPlans />} />
            <Route path="/owner/attendance" element={<OwnerAttendance />} />
            <Route path="/owner/payments" element={<OwnerPayments />} />
            <Route path="/owner/expenses" element={<OwnerExpenses />} />
            <Route path="/owner/reports" element={<OwnerReports />} />
            <Route path="/owner/settings" element={<OwnerSettings />} />
            <Route path="/owner/profile" element={<OwnerProfile />} />
          </Route>

          {/* Receptionist */}
          <Route element={<RoleGuard allowedRole="receptionist" />}>
            <Route path="/receptionist/dashboard" element={<ReceptionistDashboard />} />
            <Route path="/receptionist/members" element={<ReceptionistMembers />} />
            <Route path="/receptionist/attendance" element={<ReceptionistAttendance />} />
            <Route path="/receptionist/payments" element={<ReceptionistPayments />} />
            <Route path="/receptionist/profile" element={<ReceptionistProfile />} />
          </Route>

          {/* Trainer */}
          <Route element={<RoleGuard allowedRole="trainer" />}>
            <Route path="/trainer/dashboard" element={<TrainerDashboard />} />
            <Route path="/trainer/members" element={<TrainerMembers />} />
            <Route path="/trainer/workouts" element={<TrainerWorkouts />} />
            <Route path="/trainer/progress" element={<TrainerProgress />} />
            <Route path="/trainer/profile" element={<TrainerProfile />} />
          </Route>

          {/* Member */}
          <Route element={<RoleGuard allowedRole="member" />}>
            <Route path="/member/dashboard" element={<MemberDashboard />} />
            <Route path="/member/qr" element={<MemberQR />} />
            <Route path="/member/membership" element={<MemberMembership />} />
            <Route path="/member/workout" element={<MemberWorkout />} />
            <Route path="/member/diet" element={<MemberDiet />} />
            <Route path="/member/payments" element={<MemberPayments />} />
            <Route path="/member/attendance" element={<MemberAttendance />} />
            <Route path="/member/profile" element={<MemberProfile />} />
          </Route>

          {/* 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
