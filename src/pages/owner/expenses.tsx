import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Eye, Loader2, MoreHorizontal, Pencil, Plus, Search, Trash2, Receipt } from "lucide-react";
import { format, parseISO } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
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
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type ExpenseCategory = "Rent" | "Salary" | "Equipment" | "Electricity" | "Water" | "Internet" | "Maintenance" | "Miscellaneous";
type ExpensePaymentMethod = "Cash" | "UPI" | "Card" | "Bank Transfer";
type ExpenseStatus = "Paid" | "Pending";

interface ExpenseRow {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expense_date: string;
  payment_method: ExpensePaymentMethod;
  notes?: string | null;
  status: ExpenseStatus;
  created_at?: string;
}

interface ExpenseDetailsRow extends ExpenseRow {}

interface ExpenseForm {
  title: string;
  category: ExpenseCategory | "";
  amount: string;
  expenseDate: string;
  paymentMethod: ExpensePaymentMethod | "";
  notes: string;
  status: ExpenseStatus | "";
}

type FormErrors = Partial<Record<keyof ExpenseForm, string>>;

const EMPTY_FORM: ExpenseForm = {
  title: "",
  category: "",
  amount: "",
  expenseDate: new Date().toISOString().slice(0, 10),
  paymentMethod: "",
  notes: "",
  status: "",
};

const CATEGORY_OPTIONS: ExpenseCategory[] = ["Rent", "Salary", "Equipment", "Electricity", "Water", "Internet", "Maintenance", "Miscellaneous"];
const PAYMENT_METHOD_OPTIONS: ExpensePaymentMethod[] = ["Cash", "UPI", "Card", "Bank Transfer"];
const STATUS_OPTIONS: ExpenseStatus[] = ["Paid", "Pending"];

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDisplayDate(date: string): string {
  try {
    return format(parseISO(date), "MMM d, yyyy");
  } catch {
    return date;
  }
}

function validateForm(form: ExpenseForm): FormErrors {
  const errors: FormErrors = {};

  if (!form.title.trim()) {
    errors.title = "Expense title is required.";
  }

  if (!form.category) {
    errors.category = "Category is required.";
  }

  if (!form.amount.trim()) {
    errors.amount = "Amount is required.";
  } else {
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      errors.amount = "Enter a valid non-negative amount.";
    }
  }

  if (!form.expenseDate) {
    errors.expenseDate = "Expense date is required.";
  }

  if (!form.paymentMethod) {
    errors.paymentMethod = "Payment method is required.";
  }

  if (!form.status) {
    errors.status = "Status is required.";
  }

  return errors;
}

function ExpenseStatusBadge({ status }: { status: ExpenseStatus }) {
  return (
    <Badge
      variant={status === "Paid" ? "default" : "secondary"}
      className={cn(
        status === "Paid"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400"
          : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400"
      )}
    >
      {status}
    </Badge>
  );
}

function ExpenseActionsMenu({
  expense,
  onView,
  onEdit,
  onDelete,
}: {
  expense: ExpenseRow;
  onView: (expense: ExpenseRow) => void;
  onEdit: (expense: ExpenseRow) => void;
  onDelete: (expense: ExpenseRow) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="text-muted-foreground">
          <MoreHorizontal className="size-4" />
          <span className="sr-only">Open expense actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onSelect={() => onView(expense)}>
          <Eye className="size-4" />
          View
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onEdit(expense)}>
          <Pencil className="size-4" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(expense)}>
          <Trash2 className="size-4" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function OwnerReports() {
  const { profile } = useAuth();
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"All" | ExpenseCategory>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | ExpenseStatus>("All");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [detailsExpense, setDetailsExpense] = useState<ExpenseDetailsRow | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<ExpenseRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [form, setForm] = useState<ExpenseForm>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingExpense, setDeletingExpense] = useState(false);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const { data, error } = await supabase
      .from("expenses")
      .select("id, title, category, amount, expense_date, payment_method, notes, status, created_at")
      .order("expense_date", { ascending: false });

    if (error) {
      console.error("[OwnerReports] Failed to load expenses", error);
      setExpenses([]);
      setLoading(false);
      setLoadError("Unable to load expenses right now.");
      return;
    }

    setExpenses((data as ExpenseRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  const filteredExpenses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return expenses.filter((expense) => {
      const matchesQuery = !query || expense.title.toLowerCase().includes(query);
      const matchesCategory = categoryFilter === "All" || expense.category === categoryFilter;
      const matchesStatus = statusFilter === "All" || expense.status === statusFilter;
      return matchesQuery && matchesCategory && matchesStatus;
    });
  }, [expenses, searchQuery, categoryFilter, statusFilter]);

  const summaries = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const todaysExpenses = expenses
      .filter((expense) => {
        const expenseDate = parseISO(expense.expense_date);
        return expenseDate >= today;
      })
      .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

    const monthlyExpenses = expenses
      .filter((expense) => {
        const expenseDate = parseISO(expense.expense_date);
        return expenseDate >= monthStart && expenseDate <= today;
      })
      .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

    const totalExpenses = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

    return {
      today: todaysExpenses,
      month: monthlyExpenses,
      total: totalExpenses,
    };
  }, [expenses]);

  const handleOpenDialog = () => {
    setForm({ ...EMPTY_FORM });
    setEditingExpenseId(null);
    setFormErrors({});
    setSubmitError(null);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingExpenseId(null);
    setForm({ ...EMPTY_FORM });
    setFormErrors({});
    setSubmitError(null);
  };

  const handleOpenEditDialog = (expense: ExpenseRow) => {
    setEditingExpenseId(expense.id);
    setForm({
      title: expense.title,
      category: expense.category,
      amount: String(expense.amount),
      expenseDate: expense.expense_date,
      paymentMethod: expense.payment_method,
      notes: expense.notes ?? "",
      status: expense.status,
    });
    setFormErrors({});
    setSubmitError(null);
    setDialogOpen(true);
  };

  const handleOpenDetailsDialog = async (expense: ExpenseRow) => {
    setDetailsDialogOpen(false);
    setDetailsExpense(null);
    setDetailsError(null);
    setDetailsLoading(true);

    const { data, error } = await supabase
      .from("expenses")
      .select("id, title, category, amount, expense_date, payment_method, notes, status, created_at")
      .eq("id", expense.id)
      .maybeSingle();

    setDetailsLoading(false);

    if (error) {
      console.error("[OwnerReports] Failed to load expense details", error);
      setDetailsError("Unable to load expense details right now.");
      setDetailsDialogOpen(true);
      return;
    }

    setDetailsExpense((data as ExpenseDetailsRow | null) ?? null);
    setDetailsDialogOpen(true);
  };

  const handleDeleteClick = (expense: ExpenseRow) => {
    setExpenseToDelete(expense);
    setDeleteError(null);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!expenseToDelete) return;

    setDeletingExpense(true);
    setDeleteError(null);

    const { error } = await supabase.from("expenses").delete().eq("id", expenseToDelete.id);

    setDeletingExpense(false);

    if (error) {
      console.error("[OwnerReports] Failed to delete expense", error);
      setDeleteError("Unable to delete the expense right now.");
      return;
    }

    setDeleteDialogOpen(false);
    setExpenseToDelete(null);
    await loadExpenses();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const errors = validateForm(form);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSaving(true);
    setSubmitError(null);

    const payload = {
      title: form.title.trim(),
      category: form.category,
      amount: Number(form.amount),
      expense_date: form.expenseDate,
      payment_method: form.paymentMethod,
      notes: form.notes.trim() || null,
      status: form.status,
    };

    let result;
    if (editingExpenseId) {
      result = await supabase.from("expenses").update(payload).eq("id", editingExpenseId).select().maybeSingle();
    } else {
      if (!profile?.gym_id) {
        setSaving(false);
        setSubmitError("Unable to add expense because gym is not linked to your account.");
        return;
      }
      result = await supabase.from("expenses").insert({ ...payload, gym_id: profile.gym_id }).select().maybeSingle();
    }

    setSaving(false);

    if (result.error) {
      console.error("[OwnerReports] Failed to save expense", result.error);
      setSubmitError("Unable to save the expense right now.");
      return;
    }

    handleCloseDialog();
    await loadExpenses();
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Expenses"
        description="Track expenses, payments, and day-to-day operational spending."
        action={
          <Button onClick={handleOpenDialog}>
            <Plus className="mr-2 size-4" />
            Add Expense
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard title="Today's Expenses" value={formatCurrency(summaries.today)} description="Expenses logged today" icon={<Receipt className="size-4" />} />
        <StatCard title="This Month's Expenses" value={formatCurrency(summaries.month)} description="Expenses logged this month" icon={<Receipt className="size-4" />} />
        <StatCard title="Total Expenses" value={formatCurrency(summaries.total)} description="All expenses recorded" icon={<Receipt className="size-4" />} />
      </div>

      <Card className="border-none shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by expense title"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select value={categoryFilter} onValueChange={(value) => setCategoryFilter(value as "All" | ExpenseCategory)}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Categories</SelectItem>
                  {CATEGORY_OPTIONS.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as "All" | ExpenseStatus)}>
                <SelectTrigger className="w-full sm:w-[140px]">
                  <SelectValue placeholder="All status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Status</SelectItem>
                  {STATUS_OPTIONS.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {loading ? (
            <div className="mt-6 flex items-center justify-center rounded-lg border border-dashed border-muted-foreground/20 p-10 text-sm text-muted-foreground">
              <Spinner className="mr-2 size-4" />
              Loading expenses...
            </div>
          ) : loadError ? (
            <div className="mt-6 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
              {loadError}
            </div>
          ) : filteredExpenses.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-muted-foreground/20 p-10 text-center text-sm text-muted-foreground">
              No expenses found for the current filters.
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Expense Date</TableHead>
                    <TableHead>Payment Method</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredExpenses.map((expense) => (
                    <TableRow key={expense.id}>
                      <TableCell className="font-medium">{expense.title}</TableCell>
                      <TableCell>{expense.category}</TableCell>
                      <TableCell>{formatCurrency(expense.amount)}</TableCell>
                      <TableCell>{formatDisplayDate(expense.expense_date)}</TableCell>
                      <TableCell>{expense.payment_method}</TableCell>
                      <TableCell>
                        <ExpenseStatusBadge status={expense.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <ExpenseActionsMenu
                          expense={expense}
                          onView={handleOpenDetailsDialog}
                          onEdit={handleOpenEditDialog}
                          onDelete={handleDeleteClick}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingExpenseId ? "Edit Expense" : "Add Expense"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="title">Expense Title</Label>
                <Input
                  id="title"
                  value={form.title}
                  onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                  placeholder="e.g. Rent July"
                />
                {formErrors.title ? <p className="text-sm text-destructive">{formErrors.title}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Select value={form.category} onValueChange={(value) => setForm((current) => ({ ...current, category: value as ExpenseCategory }))}>
                  <SelectTrigger id="category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.category ? <p className="text-sm text-destructive">{formErrors.category}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="amount">Amount</Label>
                <Input
                  id="amount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.amount}
                  onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
                />
                {formErrors.amount ? <p className="text-sm text-destructive">{formErrors.amount}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="expenseDate">Expense Date</Label>
                <Input
                  id="expenseDate"
                  type="date"
                  value={form.expenseDate}
                  onChange={(event) => setForm((current) => ({ ...current, expenseDate: event.target.value }))}
                />
                {formErrors.expenseDate ? <p className="text-sm text-destructive">{formErrors.expenseDate}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="paymentMethod">Payment Method</Label>
                <Select value={form.paymentMethod} onValueChange={(value) => setForm((current) => ({ ...current, paymentMethod: value as ExpensePaymentMethod }))}>
                  <SelectTrigger id="paymentMethod">
                    <SelectValue placeholder="Select payment method" />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHOD_OPTIONS.map((method) => (
                      <SelectItem key={method} value={method}>
                        {method}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.paymentMethod ? <p className="text-sm text-destructive">{formErrors.paymentMethod}</p> : null}
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={form.notes}
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                  placeholder="Add notes"
                  rows={4}
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="status">Status</Label>
                <Select value={form.status} onValueChange={(value) => setForm((current) => ({ ...current, status: value as ExpenseStatus }))}>
                  <SelectTrigger id="status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((status) => (
                      <SelectItem key={status} value={status}>
                        {status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.status ? <p className="text-sm text-destructive">{formErrors.status}</p> : null}
              </div>
            </div>
            {submitError ? <p className="text-sm text-destructive">{submitError}</p> : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                {editingExpenseId ? "Save Changes" : "Create Expense"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Expense Details</DialogTitle>
          </DialogHeader>
          {detailsLoading ? (
            <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
              <Spinner className="mr-2 size-4" />
              Loading details...
            </div>
          ) : detailsError ? (
            <p className="text-sm text-destructive">{detailsError}</p>
          ) : detailsExpense ? (
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-muted-foreground">Title</p>
                <p className="font-medium">{detailsExpense.title}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Category</p>
                <p className="font-medium">{detailsExpense.category}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Amount</p>
                <p className="font-medium">{formatCurrency(detailsExpense.amount)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Expense Date</p>
                <p className="font-medium">{formatDisplayDate(detailsExpense.expense_date)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Payment Method</p>
                <p className="font-medium">{detailsExpense.payment_method}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Status</p>
                <p className="font-medium">{detailsExpense.status}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Notes</p>
                <p className="font-medium">{detailsExpense.notes || "—"}</p>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDetailsDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete expense?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove {expenseToDelete?.title ?? "this expense"} from the expenses list.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setExpenseToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} disabled={deletingExpense}>
              {deletingExpense ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
          {deleteError ? <p className="text-sm text-destructive">{deleteError}</p> : null}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
