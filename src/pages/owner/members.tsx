import { useCallback, useEffect, useMemo, useState } from "react";
import { MoveHorizontal as MoreHorizontal, Plus, Search, Eye, Pencil, Trash2, Loader as Loader2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type MemberStatus = "active" | "expired";
type FilterValue = "all" | MemberStatus;

interface MemberRow {
  id: string;
  full_name: string;
  phone: string;
  membership_plan: string;
  status: string;
  expiry_date: string;
}

interface MemberDetailsRow extends MemberRow {}

interface MemberForm {
  fullName: string;
  phoneNumber: string;
  membershipPlan: string;
  status: MemberStatus | "";
  expiryDate: string;
}

type FormErrors = Partial<Record<keyof MemberForm, string>>;

const EMPTY_FORM: MemberForm = {
  fullName: "",
  phoneNumber: "",
  membershipPlan: "",
  status: "",
  expiryDate: "",
};

const STATUS_OPTIONS: MemberStatus[] = ["active", "expired"];

const FILTERS: { label: string; value: FilterValue }[] = [
  { label: "All", value: "all" },
  { label: "Active", value: "active" },
  { label: "Expired", value: "expired" },
];

const PLAN_OPTIONS = [
  "Monthly",
  "Quarterly",
  "Half-Yearly",
  "Yearly",
] as const;

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function formatDisplayDate(date: string): string {
  try {
    return format(parseISO(date), "MMM d, yyyy");
  } catch {
    return date;
  }
}

function normalizeStatus(status: string | null | undefined): MemberStatus | null {
  const normalized = status?.trim().toLowerCase();
  return normalized === "active" || normalized === "expired" ? normalized : null;
}

function validateForm(form: MemberForm): FormErrors {
  const errors: FormErrors = {};

  if (!form.fullName.trim()) {
    errors.fullName = "Full name is required.";
  }

  if (!form.phoneNumber.trim()) {
    errors.phoneNumber = "Phone number is required.";
  }

  if (!form.membershipPlan.trim()) {
    errors.membershipPlan = "Membership plan is required.";
  }

  if (!form.status) {
    errors.status = "Status is required.";
  }

  if (!form.expiryDate) {
    errors.expiryDate = "Expiry date is required.";
  }

  return errors;
}

function MemberStatusBadge({ status }: { status: string }) {
  const normalizedStatus = normalizeStatus(status);

  return (
    <Badge
      variant={normalizedStatus === "active" ? "default" : "secondary"}
      className={cn(
        normalizedStatus === "active" &&
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
        normalizedStatus === "expired" &&
          "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400"
      )}
    >
      {normalizedStatus ? `${normalizedStatus[0].toUpperCase()}${normalizedStatus.slice(1)}` : status}
    </Badge>
  );
}

function MemberActionsMenu({
  member,
  onView,
  onEdit,
  onDelete,
}: {
  member: MemberRow;
  onView: (member: MemberRow) => void;
  onEdit: (member: MemberRow) => void;
  onDelete: (member: MemberRow) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground">
          <MoreHorizontal className="size-4" />
          <span className="sr-only">Open member actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onSelect={() => onView(member)}>
          <Eye className="size-4" />
          View
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onEdit(member)}>
          <Pencil className="size-4" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(member)}>
          <Trash2 className="size-4" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function OwnerMembers() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterValue>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [detailsMember, setDetailsMember] = useState<MemberDetailsRow | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [memberToDelete, setMemberToDelete] = useState<MemberRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [form, setForm] = useState<MemberForm>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingMember, setDeletingMember] = useState(false);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const { data, error } = await supabase
      .from("members")
      .select("id, full_name, phone, membership_plan, status, expiry_date")
      .order("full_name", { ascending: true });

    if (error) {
      setMembers([]);
      setLoadError(error.message);
      setLoading(false);
      return;
    }

    setMembers((data as MemberRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const filteredMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return members.filter((member) => {
      const matchesFilter = activeFilter === "all" || normalizeStatus(member.status) === activeFilter;
      const matchesSearch =
        query.length === 0 ||
        member.full_name.toLowerCase().includes(query) ||
        member.phone.includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, members, searchQuery]);

  const resetForm = () => {
    setForm({ ...EMPTY_FORM });
    setFormErrors({});
    setSubmitError(null);
    setEditingMemberId(null);
  };

  const handleDialogOpenChange = (open: boolean) => {
    setDialogOpen(open);
    if (!open) {
      resetForm();
    }
  };

  const handleAddMember = () => {
    resetForm();
    setDialogOpen(true);
  };

  const handleViewMember = async (member: MemberRow) => {
    setDetailsLoading(true);
    setDetailsError(null);
    setDetailsMember(null);
    setDetailsDialogOpen(true);

    const { data, error } = await supabase
      .from("members")
      .select("id, full_name, phone, membership_plan, status, expiry_date")
      .eq("id", member.id)
      .single();

    if (error) {
      setDetailsError("Unable to load member details. Please try again.");
      setDetailsMember(null);
      setDetailsLoading(false);
      return;
    }

    setDetailsMember(data as MemberDetailsRow);
    setDetailsLoading(false);
  };

  const handleEditMember = (member: MemberRow) => {
    setEditingMemberId(member.id);
    setForm({
      fullName: member.full_name,
      phoneNumber: member.phone,
      membershipPlan: member.membership_plan,
      status: normalizeStatus(member.status) ?? "",
      expiryDate: member.expiry_date ?? "",
    });
    setFormErrors({});
    setSubmitError(null);
    setDialogOpen(true);
  };

  const handleDeleteMember = (member: MemberRow) => {
    setMemberToDelete(member);
    setDeleteError(null);
    setDeleteDialogOpen(true);
  };

  const handleDeleteDialogOpenChange = (open: boolean) => {
    setDeleteDialogOpen(open);
    if (!open) {
      setMemberToDelete(null);
      setDeleteError(null);
    }
  };

  const handleDetailsDialogOpenChange = (open: boolean) => {
    setDetailsDialogOpen(open);
    if (!open) {
      setDetailsMember(null);
      setDetailsLoading(false);
      setDetailsError(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!memberToDelete) return;

    setDeletingMember(true);
    setDeleteError(null);

    const { error } = await supabase
      .from("members")
      .delete()
      .eq("id", memberToDelete.id);

    setDeletingMember(false);

    if (error) {
      setDeleteError("Unable to delete member. Please try again.");
      return;
    }

    toast.success("Member deleted successfully.");
    handleDeleteDialogOpenChange(false);
    await loadMembers();
  };

  const updateFormField = <K extends keyof MemberForm>(field: K, value: MemberForm[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFormErrors((current) => ({ ...current, [field]: undefined }));
    setSubmitError(null);
  };

  const handleSaveMember = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const errors = validateForm(form);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setSubmitError(null);

    const payload = {
      full_name: form.fullName.trim(),
      phone: form.phoneNumber.trim(),
      membership_plan: form.membershipPlan.trim(),
      status: form.status,
      expiry_date: form.expiryDate,
    };

    let error;
    if (editingMemberId) {
      ({ error } = await supabase.from("members").update(payload).eq("id", editingMemberId));
    } else {
      ({ error } = await supabase.from("members").insert(payload));
    }

    setSaving(false);

    if (error) {
      setSubmitError(error.message);
      return;
    }

    toast.success(editingMemberId ? "Member updated successfully." : "Member added successfully.");
    handleDialogOpenChange(false);
    await loadMembers();
  };

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Members"
        description="Manage all gym members"
        action={
          <Button className="gap-2" onClick={handleAddMember}>
            <Plus className="size-4" />
            Add Member
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-4 pt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search by name or phone..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {FILTERS.map((filter) => (
                <Button
                  key={filter.value}
                  variant={activeFilter === filter.value ? "default" : "outline"}
                  size="sm"
                  onClick={() => setActiveFilter(filter.value)}
                >
                  {filter.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[60px] pl-4">Photo</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">Phone</TableHead>
                  <TableHead className="hidden sm:table-cell">Membership Plan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Expiry Date</TableHead>
                  <TableHead className="w-[60px] pr-4 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center">
                      <Spinner className="mx-auto size-5" />
                    </TableCell>
                  </TableRow>
                ) : loadError ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-sm text-destructive">
                      {loadError}
                    </TableCell>
                  </TableRow>
                ) : filteredMembers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-sm text-muted-foreground">
                      No members found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMembers.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell className="pl-4">
                        <Avatar size="sm">
                          <AvatarFallback className="text-xs font-medium">{getInitials(member.full_name)}</AvatarFallback>
                        </Avatar>
                      </TableCell>
                      <TableCell>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{member.full_name}</p>
                          <p className="truncate text-xs text-muted-foreground sm:hidden">{member.membership_plan}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">{member.phone}</TableCell>
                      <TableCell className="hidden sm:table-cell">{member.membership_plan}</TableCell>
                      <TableCell><MemberStatusBadge status={member.status} /></TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDisplayDate(member.expiry_date)}</TableCell>
                      <TableCell className="pr-4 text-right">
                        <MemberActionsMenu
                          member={member}
                          onView={handleViewMember}
                          onEdit={handleEditMember}
                          onDelete={handleDeleteMember}
                        />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {!loading && !loadError && (
            <p className="text-xs text-muted-foreground">Showing {filteredMembers.length} of {members.length} members</p>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={deleteDialogOpen} onOpenChange={handleDeleteDialogOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {memberToDelete?.full_name ?? "this member"}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p className="text-sm text-destructive">{deleteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingMember}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleConfirmDelete} disabled={deletingMember}>
              {deletingMember ? "Deleting..." : "Delete Member"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={detailsDialogOpen} onOpenChange={handleDetailsDialogOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Member Details</DialogTitle>
          </DialogHeader>

          {detailsLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-6">
              <Spinner className="size-5" />
              <p className="text-sm text-muted-foreground">Loading member details...</p>
            </div>
          ) : detailsError ? (
            <p className="text-sm text-destructive">{detailsError}</p>
          ) : detailsMember ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Full Name</p>
                <p className="font-medium">{detailsMember.full_name || "-"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Phone Number</p>
                <p className="font-medium">{detailsMember.phone || "-"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Membership Plan</p>
                <p className="font-medium">{detailsMember.membership_plan || "-"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Status</p>
                <div>
                  <MemberStatusBadge status={detailsMember.status} />
                </div>
              </div>
              <div className="flex flex-col gap-1 sm:col-span-2">
                <p className="text-sm text-muted-foreground">Expiry Date</p>
                <p className="font-medium">{detailsMember.expiry_date ? formatDisplayDate(detailsMember.expiry_date) : "-"}</p>
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleDetailsDialogOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingMemberId ? "Edit Member" : "Add Member"}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveMember} className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  value={form.fullName}
                  onChange={(event) => updateFormField("fullName", event.target.value)}
                  aria-invalid={Boolean(formErrors.fullName)}
                  placeholder="Enter full name"
                />
                {formErrors.fullName && <p className="text-sm text-destructive">{formErrors.fullName}</p>}
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="phoneNumber">Phone Number</Label>
                <Input
                  id="phoneNumber"
                  type="tel"
                  value={form.phoneNumber}
                  onChange={(event) => updateFormField("phoneNumber", event.target.value)}
                  aria-invalid={Boolean(formErrors.phoneNumber)}
                  placeholder="Enter phone number"
                />
                {formErrors.phoneNumber && <p className="text-sm text-destructive">{formErrors.phoneNumber}</p>}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="membershipPlan">Membership Plan</Label>
                <Input
                  id="membershipPlan"
                  value={form.membershipPlan}
                  onChange={(event) => updateFormField("membershipPlan", event.target.value)}
                  aria-invalid={Boolean(formErrors.membershipPlan)}
                  placeholder="Enter membership plan"
                  list="membership-plan-options"
                />
                <datalist id="membership-plan-options">
                  {PLAN_OPTIONS.map((plan) => (
                    <option key={plan} value={plan} />
                  ))}
                </datalist>
                {formErrors.membershipPlan && <p className="text-sm text-destructive">{formErrors.membershipPlan}</p>}
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="status">Status</Label>
                <Select value={form.status} onValueChange={(value) => updateFormField("status", value as MemberStatus)}>
                  <SelectTrigger id="status" className="w-full" aria-invalid={Boolean(formErrors.status)}>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((status) => (
                      <SelectItem key={status} value={status}>
                        {`${status[0].toUpperCase()}${status.slice(1)}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.status && <p className="text-sm text-destructive">{formErrors.status}</p>}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="expiryDate">Expiry Date</Label>
              <Input
                id="expiryDate"
                type="date"
                value={form.expiryDate}
                onChange={(event) => updateFormField("expiryDate", event.target.value)}
                aria-invalid={Boolean(formErrors.expiryDate)}
              />
              {formErrors.expiryDate && <p className="text-sm text-destructive">{formErrors.expiryDate}</p>}
            </div>

            {submitError && <p className="text-sm text-destructive">{submitError}</p>}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => handleDialogOpenChange(false)} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="gap-2">
                {saving && <Loader2 className="size-4 animate-spin" />}
                {editingMemberId ? "Save Changes" : "Add Member"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
