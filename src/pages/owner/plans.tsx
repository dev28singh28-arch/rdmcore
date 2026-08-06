import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Eye, Loader as Loader2, MoveHorizontal as MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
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

type PlanDuration = "Trial" | "Monthly" | "Quarterly" | "Half Yearly" | "Yearly";
type PlanStatus = "Active" | "Inactive";

interface PlanRow {
  id: string;
  plan_name: string;
  duration: PlanDuration;
  duration_days: number;
  price: number;
  description?: string | null;
  status: PlanStatus;
  created_at?: string;
}

interface PlanDetailsRow extends PlanRow {}

interface PlanForm {
  planName: string;
  duration: PlanDuration | "";
  durationDays: string;
  price: string;
  description: string;
  status: PlanStatus | "";
}

type FormErrors = Partial<Record<keyof PlanForm, string>>;

const EMPTY_FORM: PlanForm = {
  planName: "",
  duration: "",
  durationDays: "",
  price: "",
  description: "",
  status: "",
};

const DURATION_OPTIONS: PlanDuration[] = ["Trial", "Monthly", "Quarterly", "Half Yearly", "Yearly"];
const STATUS_OPTIONS: PlanStatus[] = ["Active", "Inactive"];

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function validateForm(form: PlanForm): FormErrors {
  const errors: FormErrors = {};

  if (!form.planName.trim()) {
    errors.planName = "Plan name is required.";
  }

  if (!form.duration) {
    errors.duration = "Duration is required.";
  }

  if (!form.durationDays.trim()) {
    errors.durationDays = "Duration (days) is required.";
  } else {
    const days = Number(form.durationDays);
    if (!Number.isInteger(days) || days <= 0) {
      errors.durationDays = "Enter a positive whole number.";
    }
  }

  if (!form.price.trim()) {
    errors.price = "Price is required.";
  } else {
    const price = Number(form.price);
    if (!Number.isFinite(price) || price < 0) {
      errors.price = "Enter a valid non-negative price.";
    }
  }

  if (!form.status) {
    errors.status = "Status is required.";
  }

  return errors;
}

function PlanStatusBadge({ status }: { status: PlanStatus }) {
  return (
    <Badge
      variant={status === "Active" ? "default" : "secondary"}
      className={cn(
        status === "Active"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400"
          : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400"
      )}
    >
      {status}
    </Badge>
  );
}

function PlanActionsMenu({
  plan,
  onView,
  onEdit,
  onDelete,
}: {
  plan: PlanRow;
  onView: (plan: PlanRow) => void;
  onEdit: (plan: PlanRow) => void;
  onDelete: (plan: PlanRow) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="text-muted-foreground">
          <MoreHorizontal className="size-4" />
          <span className="sr-only">Open plan actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onSelect={() => onView(plan)}>
          <Eye className="size-4" />
          View
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onEdit(plan)}>
          <Pencil className="size-4" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(plan)}>
          <Trash2 className="size-4" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function OwnerPlans() {
  const { profile } = useAuth();
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [detailsPlan, setDetailsPlan] = useState<PlanDetailsRow | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [planToDelete, setPlanToDelete] = useState<PlanRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [form, setForm] = useState<PlanForm>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingPlan, setDeletingPlan] = useState(false);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const { data, error } = await supabase
      .from("membership_plans")
      .select("id, plan_name, duration, duration_days, price, description, status, created_at")
      .order("plan_name", { ascending: true });

    if (error) {
      console.error("[OwnerPlans] Failed to load plans", error);
      setPlans([]);
      setLoading(false);
      setLoadError("Unable to load membership plans right now.");
      return;
    }

    setPlans((data as PlanRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const filteredPlans = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return plans;

    return plans.filter((plan) => {
      const haystack = [plan.plan_name, plan.duration, plan.status, plan.description ?? ""]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [plans, searchQuery]);

  const handleOpenDialog = () => {
    setForm({ ...EMPTY_FORM });
    setEditingPlanId(null);
    setFormErrors({});
    setSubmitError(null);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingPlanId(null);
    setForm({ ...EMPTY_FORM });
    setFormErrors({});
    setSubmitError(null);
  };

  const handleOpenEditDialog = (plan: PlanRow) => {
    setEditingPlanId(plan.id);
    setForm({
      planName: plan.plan_name,
      duration: plan.duration,
      durationDays: String(plan.duration_days),
      price: String(plan.price),
      description: plan.description ?? "",
      status: plan.status,
    });
    setFormErrors({});
    setSubmitError(null);
    setDialogOpen(true);
  };

  const handleOpenDetailsDialog = async (plan: PlanRow) => {
    setDetailsDialogOpen(false);
    setDetailsPlan(null);
    setDetailsError(null);
    setDetailsLoading(true);

    const { data, error } = await supabase
      .from("membership_plans")
      .select("id, plan_name, duration, duration_days, price, description, status, created_at")
      .eq("id", plan.id)
      .maybeSingle();

    setDetailsLoading(false);

    if (error) {
      console.error("[OwnerPlans] Failed to load plan details", error);
      setDetailsError("Unable to load plan details right now.");
      setDetailsDialogOpen(true);
      return;
    }

    setDetailsPlan((data as PlanDetailsRow | null) ?? null);
    setDetailsDialogOpen(true);
  };

  const handleDeleteClick = (plan: PlanRow) => {
    setPlanToDelete(plan);
    setDeleteError(null);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!planToDelete) return;

    setDeletingPlan(true);
    setDeleteError(null);

    const { error } = await supabase.from("membership_plans").delete().eq("id", planToDelete.id);

    setDeletingPlan(false);

    if (error) {
      console.error("[OwnerPlans] Failed to delete plan", error);
      setDeleteError("Unable to delete the plan right now.");
      return;
    }

    setDeleteDialogOpen(false);
    setPlanToDelete(null);
    await loadPlans();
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
      plan_name: form.planName.trim(),
      duration: form.duration,
      duration_days: Number(form.durationDays),
      price: Number(form.price),
      description: form.description.trim() || null,
      status: form.status,
    };

    let result;
    if (editingPlanId) {
      result = await supabase.from("membership_plans").update(payload).eq("id", editingPlanId).select().maybeSingle();
    } else {
      if (!profile?.gym_id) {
        setSaving(false);
        setSubmitError("Unable to create plan because gym is not linked to your account.");
        return;
      }
      result = await supabase
        .from("membership_plans")
        .insert({ ...payload, gym_id: profile.gym_id })
        .select()
        .maybeSingle();
    }

    setSaving(false);

    if (result.error) {
      console.error("[OwnerPlans] Failed to save plan", result.error);
      setSubmitError("Unable to save the plan right now.");
      return;
    }

    const existingPlan = editingPlanId ? plans.find((p) => p.id === editingPlanId) : null;
    if (existingPlan && existingPlan.plan_name !== payload.plan_name) {
      const { error: membersError } = await supabase
        .from("members")
        .update({ membership_plan: payload.plan_name })
        .eq("membership_plan", existingPlan.plan_name);

      if (membersError) {
        console.error("[OwnerPlans] Failed to update members with new plan name", membersError);
        setSubmitError("Unable to update existing members with the new plan name. Please try again.");
        return;
      }
    }

    handleCloseDialog();
    await loadPlans();
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Membership Plans"
        description="Create and manage membership tiers, pricing, and duration options."
        action={
          <Button onClick={handleOpenDialog}>
            <Plus className="mr-2 size-4" />
            Add Plan
          </Button>
        }
      />

      <Card className="border-none shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search plans"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {loading ? (
            <div className="mt-6 flex items-center justify-center rounded-lg border border-dashed border-muted-foreground/20 p-10 text-sm text-muted-foreground">
              <Spinner className="mr-2 size-4" />
              Loading plans...
            </div>
          ) : loadError ? (
            <div className="mt-6 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
              {loadError}
            </div>
          ) : filteredPlans.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-muted-foreground/20 p-10 text-center text-sm text-muted-foreground">
              No plans found. Start by adding a new plan.
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan Name</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Duration (Days)</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPlans.map((plan) => (
                    <TableRow key={plan.id}>
                      <TableCell className="font-medium">{plan.plan_name}</TableCell>
                      <TableCell>{plan.duration}</TableCell>
                      <TableCell>{plan.duration_days}</TableCell>
                      <TableCell>{formatCurrency(plan.price)}</TableCell>
                      <TableCell>
                        <PlanStatusBadge status={plan.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <PlanActionsMenu
                          plan={plan}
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
            <DialogTitle>{editingPlanId ? "Edit Plan" : "Add Plan"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="planName">Plan Name</Label>
                <Input
                  id="planName"
                  value={form.planName}
                  onChange={(event) => setForm((current) => ({ ...current, planName: event.target.value }))}
                  placeholder="e.g. Premium"
                />
                {formErrors.planName ? <p className="text-sm text-destructive">{formErrors.planName}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration">Duration</Label>
                <Select
                  value={form.duration}
                  onValueChange={(value) => setForm((current) => ({ ...current, duration: value as PlanDuration }))}
                >
                  <SelectTrigger id="duration">
                    <SelectValue placeholder="Select duration" />
                  </SelectTrigger>
                  <SelectContent>
                    {DURATION_OPTIONS.map((duration) => (
                      <SelectItem key={duration} value={duration}>
                        {duration}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.duration ? <p className="text-sm text-destructive">{formErrors.duration}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="durationDays">Duration (Days)</Label>
                <Input
                  id="durationDays"
                  type="number"
                  min="1"
                  value={form.durationDays}
                  onChange={(event) => setForm((current) => ({ ...current, durationDays: event.target.value }))}
                />
                {formErrors.durationDays ? <p className="text-sm text-destructive">{formErrors.durationDays}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="price">Price</Label>
                <Input
                  id="price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))}
                />
                {formErrors.price ? <p className="text-sm text-destructive">{formErrors.price}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => setForm((current) => ({ ...current, status: value as PlanStatus }))}
                >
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
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={form.description}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                  placeholder="Describe the plan"
                  rows={4}
                />
              </div>
            </div>
            {submitError ? <p className="text-sm text-destructive">{submitError}</p> : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                {editingPlanId ? "Save Changes" : "Create Plan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Plan Details</DialogTitle>
          </DialogHeader>
          {detailsLoading ? (
            <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
              <Spinner className="mr-2 size-4" />
              Loading details...
            </div>
          ) : detailsError ? (
            <p className="text-sm text-destructive">{detailsError}</p>
          ) : detailsPlan ? (
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-muted-foreground">Plan Name</p>
                <p className="font-medium">{detailsPlan.plan_name}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Duration</p>
                <p className="font-medium">{detailsPlan.duration}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Duration (Days)</p>
                <p className="font-medium">{detailsPlan.duration_days}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Price</p>
                <p className="font-medium">{formatCurrency(detailsPlan.price)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Status</p>
                <p className="font-medium">{detailsPlan.status}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Description</p>
                <p className="font-medium">{detailsPlan.description || "—"}</p>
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
            <AlertDialogTitle>Delete plan?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove {planToDelete?.plan_name ?? "this plan"} from the membership plans list.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPlanToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} disabled={deletingPlan}>
              {deletingPlan ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
          {deleteError ? <p className="text-sm text-destructive">{deleteError}</p> : null}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
