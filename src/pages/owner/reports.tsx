import { PlaceholderPage } from "@/components/shared/placeholder-page";
export default function OwnerReports() {
  return <PlaceholderPage title="Reports" description="Revenue, attendance, and membership analytics and exports." badge="Operations" />;
import { useCallback, useEffect, useMemo, useState } from "react";
import { CreditCard, Receipt, TrendingDown, TrendingUp } from "lucide-react";
import { format, isValid, parseISO } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { supabase } from "@/lib/supabase";

interface PaymentRow {
  id: string;
  amount: number;
  payment_date: string;
  payment_status: "Paid" | "Pending";
}

interface ExpenseRow {
  id: string;
  amount: number;
  expense_date: string;
}

interface MonthlyTotal {
  month: string;
  amount: number;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function getMonthlyTotals(rows: Array<{ amount: number; date: string }>): MonthlyTotal[] {
  const totals = new Map<string, number>();

  rows.forEach(({ amount, date }) => {
    const parsedDate = parseISO(date);
    if (!isValid(parsedDate)) return;

    const month = format(parsedDate, "yyyy-MM");
    totals.set(month, (totals.get(month) ?? 0) + Number(amount || 0));
  });

  return Array.from(totals.entries())
    .sort(([firstMonth], [secondMonth]) => secondMonth.localeCompare(firstMonth))
    .slice(0, 6)
    .map(([month, amount]) => ({ month, amount }));
}

export default function OwnerReports() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadReportData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const [paymentsResult, expensesResult] = await Promise.all([
      supabase
        .from("payments")
        .select("id, amount, payment_date, payment_status")
        .order("payment_date", { ascending: false }),
      supabase
        .from("expenses")
        .select("id, amount, expense_date")
        .order("expense_date", { ascending: false }),
    ]);

    if (paymentsResult.error || expensesResult.error) {
      setLoadError(paymentsResult.error?.message ?? expensesResult.error?.message ?? "Unable to load report data.");
      setLoading(false);
      return;
    }

    setPayments((paymentsResult.data as PaymentRow[]) ?? []);
    setExpenses((expensesResult.data as ExpenseRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadReportData();
  }, [loadReportData]);

  const summary = useMemo(() => {
    const paidPayments = payments.filter((payment) => payment.payment_status === "Paid");
    const totalRevenue = paidPayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
    const totalExpenses = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

    return {
      totalRevenue,
      totalExpenses,
      netProfit: totalRevenue - totalExpenses,
      paymentCount: payments.length,
      monthlyRevenue: getMonthlyTotals(paidPayments.map((payment) => ({ amount: payment.amount, date: payment.payment_date }))),
      monthlyExpenses: getMonthlyTotals(expenses.map((expense) => ({ amount: expense.amount, date: expense.expense_date }))),
    };
  }, [expenses, payments]);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader title="Reports" description="Track revenue, expenses, and monthly financial performance." />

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
            <StatCard title="Total Revenue" value={formatCurrency(summary.totalRevenue)} description="Paid payments collected" icon={<TrendingUp className="size-4" />} />
            <StatCard title="Total Expenses" value={formatCurrency(summary.totalExpenses)} description="All expenses recorded" icon={<Receipt className="size-4" />} />
            <StatCard title="Net Profit" value={formatCurrency(summary.netProfit)} description="Revenue minus expenses" icon={<TrendingDown className="size-4" />} />
            <StatCard title="Total Payments" value={String(summary.paymentCount)} description="Payment records created" icon={<CreditCard className="size-4" />} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <MonthlySummary title="Monthly Revenue" description="Paid payments by month" totals={summary.monthlyRevenue} emptyMessage="No paid payments recorded yet." />
            <MonthlySummary title="Monthly Expenses" description="Expenses recorded by month" totals={summary.monthlyExpenses} emptyMessage="No expenses recorded yet." />
          </div>
        </>
      )}
    </div>
  );
}

function MonthlySummary({
  title,
  description,
  totals,
  emptyMessage,
}: {
  title: string;
  description: string;
  totals: MonthlyTotal[];
  emptyMessage: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {totals.length === 0 ? (
          <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        ) : (
          <div className="space-y-3">
            {totals.map((total) => (
              <div key={total.month} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{format(parseISO(`${total.month}-01`), "MMMM yyyy")}</span>
                <span className="font-medium tabular-nums">{formatCurrency(total.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
