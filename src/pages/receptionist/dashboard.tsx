import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  CreditCard,
  CalendarCheck,
  UserPlus,
} from "lucide-react";
import { parseISO } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

interface MemberStatusRow {
  expiry_date: string | null;
}

interface PaymentRow {
  payment_status: "Paid" | "Pending";
}

interface DashboardSummary {
  todayCheckIns: number;
  activeMembers: number;
  pendingPayments: number;
}

function startOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function endOfToday(): Date {
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  return today;
}

function isActiveByExpiry(expiryDate: string | null | undefined): boolean {
  if (!expiryDate) return true;
  try {
    return parseISO(expiryDate) >= startOfToday();
  } catch {
    return true;
  }
}

export default function ReceptionistDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const startOfDay = startOfToday().toISOString();
    const endOfDay = endOfToday().toISOString();

    const [membersResult, paymentsResult, attendanceResult] = await Promise.all([
      supabase.from("members").select("expiry_date"),
      supabase.from("payments").select("payment_status"),
      supabase
        .from("attendance")
        .select("id", { count: "exact", head: true })
        .gte("checked_in_at", startOfDay)
        .lte("checked_in_at", endOfDay),
    ]);

    if (membersResult.error) {
      setLoadError(membersResult.error.message);
      setLoading(false);
      return;
    }
    if (paymentsResult.error) {
      setLoadError(paymentsResult.error.message);
      setLoading(false);
      return;
    }

    const members = (membersResult.data as MemberStatusRow[]) ?? [];
    const payments = (paymentsResult.data as PaymentRow[]) ?? [];
    const todayCheckIns = attendanceResult.count ?? 0;

    setSummary({
      todayCheckIns,
      activeMembers: members.filter((member) => isActiveByExpiry(member.expiry_date)).length,
      pendingPayments: payments.filter((payment) => payment.payment_status === "Pending").length,
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title={`Welcome, ${profile?.full_name?.split(" ")[0] ?? "there"}`}
        description="Manage front desk operations for today."
        action={
          <Button size="sm" className="gap-2" onClick={() => navigate("/receptionist/members")}>
            <UserPlus className="size-3.5" />
            Add Member
          </Button>
        }
      />

      {loading ? (
        <div className="flex min-h-56 items-center justify-center">
          <Spinner className="size-6" />
        </div>
      ) : loadError ? (
        <Card>
          <CardContent className="py-6 text-sm text-destructive">{loadError}</CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              title="Today's Check-ins"
              value={String(summary?.todayCheckIns ?? 0)}
              description="Members checked in"
              icon={<CalendarCheck className="size-4" />}
            />
            <StatCard
              title="Active Members"
              value={String(summary?.activeMembers ?? 0)}
              description="Valid memberships"
              icon={<Users className="size-4" />}
            />
            <StatCard
              title="Pending Payments"
              value={String(summary?.pendingPayments ?? 0)}
              description="Require attention"
              icon={<CreditCard className="size-4" />}
            />
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Quick Actions</CardTitle>
              <CardDescription>Common front desk tasks</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Check In Member", icon: CalendarCheck, href: "/receptionist/attendance" },
                { label: "Register Member", icon: UserPlus, href: "/receptionist/members" },
                { label: "Process Payment", icon: CreditCard, href: "/receptionist/payments" },
                { label: "View Members", icon: Users, href: "/receptionist/members" },
              ].map(({ label, icon: Icon, href }) => (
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
