import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  CreditCard,
  CalendarCheck,
  TrendingUp,
  UserCog,
  Activity,
  Receipt,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Separator } from "@/components/ui/separator";
import { parseISO } from "date-fns";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

interface PaymentRow {
  amount: number;
  payment_status: "Paid" | "Pending";
}

interface ExpenseRow {
  amount: number;
}

interface MemberStatusRow {
  expiry_date: string | null;
}

function startOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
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

interface DashboardSummary {
  totalMembers: number;
  activeMembers: number;
  totalStaff: number;
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  pendingPayments: number;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function OwnerDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const [membersResult, staffResult, paymentsResult, expensesResult] = await Promise.all([
      supabase.from("members").select("expiry_date"),
      supabase.from("staff").select("id", { count: "exact", head: true }),
      supabase.from("payments").select("amount, payment_status"),
      supabase.from("expenses").select("amount"),
    ]);

    const error = membersResult.error
      ?? staffResult.error
      ?? paymentsResult.error
      ?? expensesResult.error;

    if (error) {
      setLoadError(error.message);
      setLoading(false);
      return;
    }

    const members = (membersResult.data as MemberStatusRow[]) ?? [];
    const payments = (paymentsResult.data as PaymentRow[]) ?? [];
    const expenses = (expensesResult.data as ExpenseRow[]) ?? [];
    const totalRevenue = payments
      .filter((payment) => payment.payment_status === "Paid")
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
    const totalExpenses = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

    setSummary({
      totalMembers: members.length,
      activeMembers: members.filter((member) => isActiveByExpiry(member.expiry_date)).length,
      totalStaff: staffResult.count ?? 0,
      totalRevenue,
      totalExpenses,
      netProfit: totalRevenue - totalExpenses,
      pendingPayments: payments.filter((payment) => payment.payment_status === "Pending").length,
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const statData = useMemo(() => {
    if (!summary) return [];

    return [
      { title: "Total Members", value: String(summary.totalMembers), description: "All registered members", icon: <Users className="size-4" /> },
      { title: "Active Members", value: String(summary.activeMembers), description: "Members with active status", icon: <Users className="size-4" /> },
      { title: "Total Staff", value: String(summary.totalStaff), description: "Trainers and receptionists", icon: <UserCog className="size-4" /> },
      { title: "Total Revenue", value: formatCurrency(summary.totalRevenue), description: "Paid payments collected", icon: <CreditCard className="size-4" /> },
      { title: "Total Expenses", value: formatCurrency(summary.totalExpenses), description: "All expenses recorded", icon: <Receipt className="size-4" /> },
      { title: "Net Profit", value: formatCurrency(summary.netProfit), description: "Revenue minus expenses", icon: <TrendingUp className="size-4" /> },
      { title: "Pending Payments", value: String(summary.pendingPayments), description: "Payment records awaiting collection", icon: <Wallet className="size-4" /> },
    ];
  }, [summary]);

  const summaryItems = useMemo(() => {
    if (!summary) return [];

    return [
      { name: "Membership", detail: `${summary.activeMembers} active of ${summary.totalMembers} members`, badge: "Members" },
      { name: "Team", detail: `${summary.totalStaff} staff members recorded`, badge: "Staff" },
      { name: "Revenue", detail: `${formatCurrency(summary.totalRevenue)} collected from paid payments`, badge: "Revenue" },
      { name: "Expenses", detail: `${formatCurrency(summary.totalExpenses)} recorded in expenses`, badge: "Expenses" },
      { name: "Outstanding", detail: `${summary.pendingPayments} payments pending`, badge: "Pending" },
    ];
  }, [summary]);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title={`Good morning, ${profile?.full_name?.split(" ")[0] ?? "there"}`}
        description="Here's what's happening at Fitness Hub today."
        action={
          <Button size="sm" className="gap-2" onClick={() => navigate("/owner/reports")}>
            <Activity className="size-3.5" />
            View Reports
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {statData.map((stat) => (
              <StatCard key={stat.title} {...stat} />
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base">Recent Activity</CardTitle>
                    <CardDescription className="mt-0.5">Latest updates across all operations</CardDescription>
                  </div>
                  <Button variant="ghost" size="sm" className="text-xs text-primary" onClick={() => navigate("/owner/reports")}>View all</Button>
                </div>
              </CardHeader>
              <CardContent className="px-0">
                <div className="flex flex-col">
                  {summaryItems.map((item, index) => (
                    <div key={item.name}>
                      <div className="flex items-center justify-between px-6 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex size-8 items-center justify-center rounded-full bg-muted">
                            <Activity className="size-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-foreground">{item.name}</p>
                            <p className="text-xs text-muted-foreground">{item.detail}</p>
                          </div>
                        </div>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{item.badge}</span>
                      </div>
                      {index < summaryItems.length - 1 && <Separator className="mx-6 w-auto" />}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Quick Actions</CardTitle>
                <CardDescription className="mt-0.5">Common tasks</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {[
                  { label: "Add New Member", icon: Users, href: "/owner/members" },
                  { label: "Record Payment", icon: CreditCard, href: "/owner/payments" },
                  { label: "Mark Attendance", icon: CalendarCheck, href: "/owner/attendance" },
                  { label: "Generate Report", icon: TrendingUp, href: "/owner/reports" },
                ].map(({ label, icon: Icon, href }) => (
                  <Button key={label} variant="outline" className="w-full justify-start gap-2 text-sm" onClick={() => navigate(href)}>
                    <Icon className="size-4 text-primary" />
                    {label}
                  </Button>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
