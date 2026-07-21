import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Users, UserCheck, CalendarCheck, Dumbbell, Salad } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { parseISO } from "date-fns";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

interface StaffRow {
  id: string;
  full_name: string;
}

interface MemberRow {
  id: string;
  expiry_date: string | null;
  status: string | null;
}

interface AttendanceRow {
  member_id: string;
}

interface TrainerSummary {
  trainerName: string;
  assignedMembers: number;
  activeAssignedMembers: number;
  todayAttendance: number;
}

function startOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function endOfToday(): Date {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return end;
}

function isActiveMember(
  member: MemberRow,
  byExpiry: boolean,
  byStatus: boolean,
): boolean {
  if (byExpiry && member.expiry_date) {
    try {
      if (parseISO(member.expiry_date) < startOfToday()) return false;
    } catch {
      return true;
    }
  }
  if (byStatus && member.status) {
    const status = member.status.toLowerCase();
    return status === "active";
  }
  return true;
}

export default function TrainerDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState<TrainerSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    if (!profile?.email) {
      setLoadError("Trainer profile is missing an email address.");
      setLoading(false);
      return;
    }

    const staffResult = await supabase
      .from("staff")
      .select("id, full_name")
      .eq("email", profile.email)
      .maybeSingle();

    if (staffResult.error) {
      setLoadError(staffResult.error.message);
      setLoading(false);
      return;
    }

    const staff = staffResult.data as StaffRow | null;
    if (!staff) {
      setLoadError("No staff record found for this trainer account.");
      setLoading(false);
      return;
    }

    const membersResult = await supabase
      .from("members")
      .select("id, expiry_date, status")
      .eq("trainer_id", staff.id);

    if (membersResult.error) {
      setLoadError(membersResult.error.message);
      setLoading(false);
      return;
    }

    const members = (membersResult.data as MemberRow[]) ?? [];
    const memberIds = members.map((member) => member.id);

    const hasExpiryColumn = members.some((member) => member.expiry_date !== null);
    const hasStatusColumn = members.some((member) => member.status !== null);
    const activeAssignedMembers = members.filter((member) =>
      isActiveMember(member, hasExpiryColumn, hasStatusColumn),
    ).length;

    let todayAttendance = 0;
    if (memberIds.length > 0) {
      const attendanceResult = await supabase
        .from("attendance")
        .select("member_id")
        .in("member_id", memberIds)
        .gte("checked_in_at", startOfToday().toISOString())
        .lte("checked_in_at", endOfToday().toISOString());

      if (attendanceResult.error) {
        setLoadError(attendanceResult.error.message);
        setLoading(false);
        return;
      }

      const attendanceRows = (attendanceResult.data as AttendanceRow[]) ?? [];
      todayAttendance = new Set(attendanceRows.map((row) => row.member_id)).size;
    }

    setSummary({
      trainerName: staff.full_name || profile.full_name || "Coach",
      assignedMembers: members.length,
      activeAssignedMembers,
      todayAttendance,
    });
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const statData = useMemo(() => {
    if (!summary) return [];
    return [
      {
        title: "Assigned Members",
        value: String(summary.assignedMembers),
        description: "Under your coaching",
        icon: <Users className="size-4" />,
      },
      {
        title: "Active Assigned Members",
        value: String(summary.activeAssignedMembers),
        description: "With valid membership",
        icon: <UserCheck className="size-4" />,
      },
      {
        title: "Today's Attendance",
        value: String(summary.todayAttendance),
        description: "Assigned members checked in today",
        icon: <CalendarCheck className="size-4" />,
      },
    ];
  }, [summary]);

  const quickActions = useMemo(
    () => [
      {
        label: "View Assigned Members",
        icon: Users,
        href: "/trainer/members",
      },
      {
        label: "Workout Plans",
        icon: Dumbbell,
        href: "/trainer/workouts",
      },
      {
        label: "Diet Plans",
        icon: Salad,
        href: "/trainer/workouts",
      },
    ],
    [],
  );

  const trainerFirstName =
    summary?.trainerName?.split(" ")[0] ?? profile?.full_name?.split(" ")[0] ?? "Coach";

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title={`Hey, ${trainerFirstName}`}
        description="Your coaching overview for today."
      />

      {loading ? (
        <div className="flex min-h-56 items-center justify-center">
          <Spinner className="size-6" />
        </div>
      ) : loadError ? (
        <Card>
          <CardContent className="py-6 text-sm text-destructive">
            {loadError}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {statData.map((stat) => (
              <StatCard key={stat.title} {...stat} />
            ))}
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Quick Actions</CardTitle>
              <CardDescription>Manage your coaching tasks</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {quickActions.map(({ label, icon: Icon, href }) => (
                <Button
                  key={label}
                  variant="outline"
                  className="h-auto flex-col gap-1.5 py-4 text-xs"
                  onClick={() => navigate(href)}
                >
                  <Icon className="size-5 text-primary" />
                  {label}
                </Button>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
