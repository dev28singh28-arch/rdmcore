import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, CalendarCheck, CalendarClock, CreditCard, User, CalendarCheck2, Loader as Loader2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

interface MemberRecord {
  id: string;
  membership_plan: string;
  joining_date: string;
  expiry_date: string;
  status: string | null;
}

interface PaymentRecord {
  id: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  payment_status: string;
}

interface AttendanceRecord {
  id: string;
  checked_in_at: string;
}

export default function MemberDashboard() {
  const { profile, session } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [member, setMember] = useState<MemberRecord | null>(null);
  const [totalCheckIns, setTotalCheckIns] = useState(0);
  const [lastCheckIn, setLastCheckIn] = useState<string | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!session?.user?.id) return;
      setLoading(true);
      setError(null);
      try {
        const { data: memberRow, error: memberErr } = await supabase
          .from("members")
          .select("id, membership_plan, joining_date, expiry_date, status")
          .eq("user_id", session.user.id)
          .maybeSingle();

        if (memberErr) throw memberErr;
        if (cancelled) return;
        setMember(memberRow as MemberRecord | null);

        if (!memberRow) {
          setLoading(false);
          return;
        }

        const memberId = memberRow.id;

        const [attendanceRes, paymentsRes] = await Promise.all([
          supabase
            .from("attendance")
            .select("id, checked_in_at")
            .eq("member_id", memberId)
            .order("checked_in_at", { ascending: false }),
          supabase
            .from("payments")
            .select("id, amount, payment_date, payment_method, payment_status")
            .eq("member_id", memberId)
            .order("payment_date", { ascending: false })
            .limit(5),
        ]);

        if (cancelled) return;
        if (attendanceRes.error) throw attendanceRes.error;
        if (paymentsRes.error) throw paymentsRes.error;

        const attendanceRows = (attendanceRes.data ?? []) as AttendanceRecord[];
        setTotalCheckIns(attendanceRows.length);
        setLastCheckIn(attendanceRows[0]?.checked_in_at ?? null);
        setPayments((paymentsRes.data ?? []) as PaymentRecord[]);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load dashboard data.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id]);

  const firstName = profile?.full_name?.split(" ")[0] ?? "there";

  const fmtDate = (d: string | null) =>
    d ? format(parseISO(d), "MMM d, yyyy") : "—";

  const fmtDateTime = (d: string | null) =>
    d ? format(parseISO(d), "MMM d, yyyy 'at' h:mm a") : "—";

  const isExpired = member
    ? new Date(member.expiry_date) < new Date()
    : false;
  const membershipStatus = !member
    ? "—"
    : isExpired
    ? "Expired"
    : member.status === "inactive"
    ? "Inactive"
    : "Active";

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title={`Welcome, ${firstName}`}
        description="Here's an overview of your membership and activity."
      />

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Membership Plan"
          value={loading ? "—" : member?.membership_plan ?? "—"}
          description="Your current plan"
          icon={<BadgeCheck className="size-4" />}
          loading={loading}
        />
        <StatCard
          title="Membership Status"
          value={loading ? "—" : membershipStatus}
          description={isExpired ? "Your plan has expired" : "Plan is active"}
          icon={<CalendarCheck className="size-4" />}
          loading={loading}
        />
        <StatCard
          title="Total Check-ins"
          value={loading ? "—" : totalCheckIns}
          description="All-time gym visits"
          icon={<CalendarCheck2 className="size-4" />}
          loading={loading}
        />
        <StatCard
          title="Join Date"
          value={loading ? "—" : fmtDate(member?.joining_date ?? null)}
          description="When you joined"
          icon={<CalendarClock className="size-4" />}
          loading={loading}
        />
        <StatCard
          title="Expiry Date"
          value={loading ? "—" : fmtDate(member?.expiry_date ?? null)}
          description={isExpired ? "Expired" : "Plan valid until"}
          icon={<CalendarClock className="size-4" />}
          loading={loading}
        />
        <StatCard
          title="Last Check-in"
          value={loading ? "—" : fmtDateTime(lastCheckIn)}
          description="Most recent visit"
          icon={<CalendarCheck2 className="size-4" />}
          loading={loading}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Recent Payments</CardTitle>
              <Badge variant="outline" className="text-xs">
                Last 5
              </Badge>
            </div>
            <CardDescription>Your latest payment history</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-6 text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
              </div>
            ) : payments.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No payment records found.
              </p>
            ) : (
              <ul className="flex flex-col divide-y">
                {payments.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-foreground">
                        ${Number(p.amount).toFixed(2)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {fmtDate(p.payment_date)} · {p.payment_method}
                      </span>
                    </div>
                    <Badge
                      variant={
                        p.payment_status.toLowerCase() === "paid"
                          ? "default"
                          : "secondary"
                      }
                      className="text-xs"
                    >
                      {p.payment_status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Quick Actions</CardTitle>
            <CardDescription>Jump to common pages</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Button asChild variant="outline" className="justify-start">
              <Link to="/member/attendance">
                <CalendarCheck2 className="size-4" />
                Attendance History
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-start">
              <Link to="/member/payments">
                <CreditCard className="size-4" />
                Payments
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-start">
              <Link to="/member/profile">
                <User className="size-4" />
                Profile
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
