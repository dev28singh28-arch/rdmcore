import { useCallback, useEffect, useMemo, useState } from "react";
import { CreditCard, Search } from "lucide-react";
import { format, parseISO } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

type PaymentMethod = "Cash" | "UPI" | "Card" | "Bank Transfer";
type PaymentStatus = "Paid" | "Pending";

interface PaymentRow {
  id: string;
  amount: number;
  payment_date: string;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  notes?: string | null;
}

interface MemberRow {
  id: string;
  membership_plan: string;
  expiry_date: string;
}

interface PaymentDisplayRow extends PaymentRow {
  membership_plan: string;
  due_date: string | null;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(date: string | null): string {
  if (!date) return "—";
  try {
    return format(parseISO(date), "MMM d, yyyy");
  } catch {
    return date;
  }
}

export default function MemberPayments() {
  const { session } = useAuth();
  const [payments, setPayments] = useState<PaymentDisplayRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadPayments = useCallback(async () => {
    if (!session?.user?.id) return;
    setLoading(true);
    setLoadError(null);

    try {
      const { data: memberRow, error: memberError } = await supabase
        .from("members")
        .select("id, membership_plan, expiry_date")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (memberError) throw memberError;

      const member = memberRow as MemberRow | null;
      if (!member) {
        setPayments([]);
        setLoading(false);
        return;
      }

      const { data: paymentsData, error: paymentsError } = await supabase
        .from("payments")
        .select("id, amount, payment_date, payment_method, payment_status, notes, created_at")
        .eq("member_id", member.id)
        .order("payment_date", { ascending: false });

      if (paymentsError) throw paymentsError;

      const mapped = ((paymentsData as PaymentRow[] | null) ?? []).map((p) => ({
        ...p,
        membership_plan: member.membership_plan ?? "—",
        due_date: member.expiry_date ?? null,
      }));
      setPayments(mapped);
    } catch (err) {
      console.error("[MemberPayments] Failed to load payments", err);
      setPayments([]);
      setLoadError("Unable to load your payments right now.");
    } finally {
      setLoading(false);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const filteredPayments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return payments;
    return payments.filter((p) => {
      const haystack = [p.payment_method, p.payment_status, p.notes ?? ""]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [payments, searchQuery]);

  const summaries = useMemo(() => {
    const totalPaid = payments
      .filter((p) => p.payment_status === "Paid")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const totalPending = payments
      .filter((p) => p.payment_status === "Pending")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    return { totalPaid, totalPending };
  }, [payments]);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Payment History"
        description="View all your past membership payments and invoices"
      />

      <div className="grid gap-4 md:grid-cols-2">
        <StatCard
          title="Total Paid"
          value={loading ? "—" : formatCurrency(summaries.totalPaid)}
          description="All completed payments"
          icon={<CreditCard className="size-4" />}
          loading={loading}
        />
        <StatCard
          title="Pending Amount"
          value={loading ? "—" : formatCurrency(summaries.totalPending)}
          description="Payments awaiting clearance"
          icon={<CreditCard className="size-4" />}
          loading={loading}
        />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Payment Records</CardTitle>
              <CardDescription className="mt-0.5">Your membership payment history</CardDescription>
            </div>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search payments"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Spinner className="size-5" />
            </div>
          ) : loadError ? (
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
              {loadError}
            </div>
          ) : filteredPayments.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No payments found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Amount</TableHead>
                    <TableHead>Payment Date</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Membership Plan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Due Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPayments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>{formatCurrency(Number(payment.amount))}</TableCell>
                      <TableCell>{formatDate(payment.payment_date)}</TableCell>
                      <TableCell>{payment.payment_method}</TableCell>
                      <TableCell className="capitalize">{payment.membership_plan}</TableCell>
                      <TableCell>
                        <Badge
                          variant={payment.payment_status === "Paid" ? "default" : "secondary"}
                        >
                          {payment.payment_status}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatDate(payment.due_date)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
