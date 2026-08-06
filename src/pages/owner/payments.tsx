import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search, Loader2, CreditCard } from "lucide-react";
import { addDays, format, parseISO } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth-context";
import { Spinner } from "@/components/ui/spinner";
import { supabase } from "@/lib/supabase";

type MembershipPlan = "basic" | "standard" | "premium";

type PaymentMethod = "Cash" | "UPI" | "Card" | "Bank Transfer";
type PaymentStatus = "Paid" | "Pending";

interface MemberRow {
  id: string;
  full_name: string;
  membership_plan: MembershipPlan;
  expiry_date: string | null;
}

interface PaymentRow {
  id: string;
  member_id: string;
  amount: number;
  payment_date: string;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  notes?: string | null;
  created_at?: string;
}

interface PaymentDisplayRow extends PaymentRow {
  member_name: string;
  membership_plan: MembershipPlan;
}

interface PaymentForm {
  memberId: string;
  amount: string;
  paymentDate: string;
  paymentMethod: PaymentMethod | "";
  paymentStatus: PaymentStatus | "";
  notes: string;
}

const EMPTY_FORM: PaymentForm = {
  memberId: "",
  amount: "",
  paymentDate: new Date().toISOString().slice(0, 10),
  paymentMethod: "",
  paymentStatus: "Paid",
  notes: "",
};

const PAYMENT_METHODS: PaymentMethod[] = ["Cash", "UPI", "Card", "Bank Transfer"];
const PAYMENT_STATUSES: PaymentStatus[] = ["Paid", "Pending"];

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(date: string): string {
  try {
    return format(parseISO(date), "MMM d, yyyy");
  } catch {
    return date;
  }
}

export default function OwnerPayments() {
  const { profile } = useAuth();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [payments, setPayments] = useState<PaymentDisplayRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<PaymentForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setSubmitMessage(null);

    const { data: membersData, error: membersError } = await supabase
      .from("members")
      .select("id, full_name, membership_plan, expiry_date")
      .order("full_name", { ascending: true });

    if (membersError) {
      console.error("[OwnerPayments] Failed to load members", membersError);
      setMembers([]);
      setPayments([]);
      setLoading(false);
      setLoadError("Unable to load members right now.");
      return;
    }

    const memberList = (membersData as MemberRow[]) ?? [];
    setMembers(memberList);

    const { data: paymentsData, error: paymentsError } = await supabase
      .from("payments")
      .select("id, member_id, amount, payment_date, payment_method, payment_status, notes, created_at")
      .order("payment_date", { ascending: false });

    if (paymentsError) {
      console.error("[OwnerPayments] Failed to load payments", paymentsError);
      setPayments([]);
      setLoading(false);
      setLoadError("Unable to load payments right now.");
      return;
    }

    const memberMap = new Map(memberList.map((member) => [member.id, member]));
    const mappedPayments = (paymentsData as PaymentRow[] | null)?.map((payment) => {
      const member = memberMap.get(payment.member_id);
      return {
        ...payment,
        member_name: member?.full_name ?? "Unknown member",
        membership_plan: member?.membership_plan ?? "basic",
      } satisfies PaymentDisplayRow;
    }) ?? [];

    setPayments(mappedPayments);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredPayments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return payments;

    return payments.filter((payment) => {
      const haystack = [payment.member_name, payment.payment_method, payment.payment_status, payment.notes ?? ""]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [payments, searchQuery]);

  const summaries = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const todaysCollection = payments
      .filter((payment) => {
        const paymentDate = parseISO(payment.payment_date);
        return payment.payment_status === "Paid" && paymentDate >= today;
      })
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

    const monthlyCollection = payments
      .filter((payment) => {
        const paymentDate = parseISO(payment.payment_date);
        return payment.payment_status === "Paid" && paymentDate >= monthStart && paymentDate <= today;
      })
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

    return {
      today: todaysCollection,
      month: monthlyCollection,
    };
  }, [payments]);

  const handleOpenDialog = () => {
    setForm({ ...EMPTY_FORM });
    setFormError(null);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setForm({ ...EMPTY_FORM });
    setFormError(null);
  };

  const handleSavePayment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.memberId || !form.amount || !form.paymentDate || !form.paymentMethod || !form.paymentStatus) {
      setFormError("Please fill in all required fields.");
      return;
    }

    setSaving(true);
    setFormError(null);

    if (!profile?.gym_id) {
      setSaving(false);
      setFormError("Unable to add payment because gym is not linked to your account.");
      return;
    }

    const { error } = await supabase.from("payments").insert({
      member_id: form.memberId,
      amount: Number(form.amount),
      payment_date: form.paymentDate,
      payment_method: form.paymentMethod,
      payment_status: form.paymentStatus,
      notes: form.notes.trim() || null,
      gym_id: profile.gym_id,
    });

    if (error) {
      console.error("[OwnerPayments] Failed to insert payment", error);
      setSaving(false);
      setFormError("Unable to save the payment right now. Please try again.");
      return;
    }

    let renewalMessage = "Payment added successfully.";

    if (form.paymentStatus === "Paid") {
      const member = members.find((m) => m.id === form.memberId);

      if (member) {
        const { data: planData, error: planError } = await supabase
          .from("membership_plans")
          .select("duration_days")
          .eq("plan_name", member.membership_plan)
          .maybeSingle();

        if (planError || !planData) {
          console.error("[OwnerPayments] Failed to load plan duration", planError);
          renewalMessage =
            "Payment saved, but the membership plan could not be found. Membership expiry was not updated.";
        } else {
          const durationDays = Number(planData.duration_days);
          const today = new Date();
          today.setHours(0, 0, 0, 0);

          let baseDate = today;
          if (member.expiry_date) {
            const expiry = parseISO(member.expiry_date);
            expiry.setHours(0, 0, 0, 0);
            if (expiry >= today) {
              baseDate = expiry;
            }
          }

          const newExpiry = format(addDays(baseDate, durationDays), "yyyy-MM-dd");

          const { error: updateError } = await supabase
            .from("members")
            .update({ expiry_date: newExpiry })
            .eq("id", form.memberId);

          if (updateError) {
            console.error("[OwnerPayments] Failed to update expiry_date", updateError);
            renewalMessage =
              "Payment saved, but the membership expiry could not be updated. Please update it manually.";
          } else {
            renewalMessage = `Payment added successfully. Membership extended to ${format(parseISO(newExpiry), "MMM d, yyyy")}.`;
          }
        }
      }
    }

    setSaving(false);
    setSubmitMessage(renewalMessage);
    handleCloseDialog();
    await loadData();
  };

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Payments"
        description="Track member payments and collections"
      />

      {submitMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400">
          {submitMessage}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <StatCard title="Today's Collection" value={formatCurrency(summaries.today)} description="Payments recorded for today" icon={<CreditCard className="size-4" />} />
        <StatCard title="This Month's Collection" value={formatCurrency(summaries.month)} description="Payments recorded this month" icon={<CreditCard className="size-4" />} />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Payment Records</CardTitle>
              <CardDescription className="mt-0.5">Search and review member payments</CardDescription>
            </div>
            <Button className="gap-2" onClick={handleOpenDialog}>
              <Plus className="size-4" />
              Add Payment
            </Button>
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
                    <TableHead>Member</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Payment Date</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPayments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{payment.member_name}</span>
                          <span className="text-xs text-muted-foreground">{payment.membership_plan}</span>
                        </div>
                      </TableCell>
                      <TableCell>{formatCurrency(payment.amount)}</TableCell>
                      <TableCell>{formatDate(payment.payment_date)}</TableCell>
                      <TableCell>{payment.payment_method}</TableCell>
                      <TableCell>
                        <Badge variant={payment.payment_status === "Paid" ? "default" : "secondary"}>
                          {payment.payment_status}
                        </Badge>
                      </TableCell>
                      <TableCell>{payment.notes || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={(open) => {
        if (!open) handleCloseDialog();
        else setDialogOpen(true);
      }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Payment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSavePayment} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="member">Member</Label>
              <Select value={form.memberId} onValueChange={(value) => setForm((current) => ({ ...current, memberId: value }))}>
                <SelectTrigger id="member" className="w-full">
                  <SelectValue placeholder="Select a member" />
                </SelectTrigger>
                <SelectContent>
                  {members.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="amount">Amount</Label>
                <Input id="amount" type="number" min="0" step="1" value={form.amount} onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="paymentDate">Payment Date</Label>
                <Input id="paymentDate" type="date" value={form.paymentDate} onChange={(event) => setForm((current) => ({ ...current, paymentDate: event.target.value }))} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="paymentMethod">Payment Method</Label>
                <Select value={form.paymentMethod} onValueChange={(value) => setForm((current) => ({ ...current, paymentMethod: value as PaymentMethod }))}>
                  <SelectTrigger id="paymentMethod" className="w-full">
                    <SelectValue placeholder="Select method" />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((method) => (
                      <SelectItem key={method} value={method}>
                        {method}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="paymentStatus">Payment Status</Label>
                <Select value={form.paymentStatus} onValueChange={(value) => setForm((current) => ({ ...current, paymentStatus: value as PaymentStatus }))}>
                  <SelectTrigger id="paymentStatus" className="w-full">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} placeholder="Optional notes" />
            </div>
            {formError && <p className="text-sm text-destructive">{formError}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="gap-2">
                {saving && <Loader2 className="size-4 animate-spin" />}
                Save Payment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
