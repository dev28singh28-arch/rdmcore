import { useCallback, useEffect, useMemo, useState } from "react";
import { MoveHorizontal as MoreHorizontal, Plus, Search, Eye, Pencil, Trash2, Loader as Loader2, KeyRound } from "lucide-react";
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
  DialogDescription,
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
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

type MemberStatus = "active" | "expired";
type FilterValue = "all" | MemberStatus;

interface MemberRow {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  user_id: string | null;
  membership_plan: string;
  status: string;
  joining_date: string;
  expiry_date: string;
  trainer_id: string | null;
}

interface MemberDetailsRow extends MemberRow {}

interface MemberForm {
  fullName: string;
  phoneNumber: string;
  email: string;
  membershipPlan: string;
  joiningDate: string;
  expiryDate: string;
  trainerId: string;
}

interface PlanOption {
  id: string;
  plan_name: string;
}

interface TrainerOption {
  id: string;
  full_name: string;
}

type FormErrors = Partial<Record<keyof MemberForm, string>>;

const EMPTY_FORM: MemberForm = {
  fullName: "",
  phoneNumber: "",
  email: "",
  membershipPlan: "",
  joiningDate: "",
  expiryDate: "",
  trainerId: "",
};

const FILTERS: { label: string; value: FilterValue }[] = [
  { label: "All", value: "all" },
  { label: "Active", value: "active" },
  { label: "Expired", value: "expired" },
];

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

function startOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function computeStatusFromExpiry(expiryDate: string): MemberStatus {
  if (!expiryDate) return "active";
  try {
    const expiry = parseISO(expiryDate);
    return expiry < startOfToday() ? "expired" : "active";
  } catch {
    return "active";
  }
}

function validateForm(form: MemberForm): FormErrors {
  const errors: FormErrors = {};

  const nameTrimmed = form.fullName.trim();
  const namePattern = /^[a-zA-Z\s'.-]+$/;
  if (!nameTrimmed) {
    errors.fullName = "Full name is required.";
  } else if (nameTrimmed.length < 2 || !namePattern.test(nameTrimmed)) {
    errors.fullName = "Name must contain only letters and valid separators.";
  }

  const phoneDigits = form.phoneNumber.replace(/\D/g, "");
  const phonePattern = /^[6-9][0-9]{9}$/;
  if (!form.phoneNumber.trim()) {
    errors.phoneNumber = "Phone number is required.";
  } else if (!phonePattern.test(phoneDigits)) {
    errors.phoneNumber = "Enter a valid 10-digit Indian mobile number.";
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!form.email.trim()) {
    errors.email = "Email is required.";
  } else if (!emailPattern.test(form.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  if (!form.membershipPlan.trim()) {
    errors.membershipPlan = "Membership plan is required.";
  }

  if (!form.joiningDate) {
    errors.joiningDate = "Joining date is required.";
  }

  if (!form.expiryDate) {
    errors.expiryDate = "Expiry date is required.";
  }

  return errors;
}

function MemberStatusBadge({ status }: { status: MemberStatus }) {
  return (
    <Badge
      variant={status === "active" ? "default" : "secondary"}
      className={cn(
        status === "active" &&
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
        status === "expired" &&
          "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400"
      )}
    >
      {`${status[0].toUpperCase()}${status.slice(1)}`}
    </Badge>
  );
}

function MemberActionsMenu({
  member,
  onView,
  onEdit,
  onDelete,
  onCreateLogin,
  canDelete,
}: {
  member: MemberRow;
  onView: (member: MemberRow) => void;
  onEdit: (member: MemberRow) => void;
  onDelete: (member: MemberRow) => void;
  onCreateLogin: (member: MemberRow) => void;
  canDelete: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="text-muted-foreground">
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
        {canDelete && !member.user_id && member.email && (
          <DropdownMenuItem onSelect={() => onCreateLogin(member)}>
            <KeyRound className="size-4" />
            Create Login
          </DropdownMenuItem>
        )}
        {canDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(member)}>
              <Trash2 className="size-4" />
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function OwnerMembers() {
  const { role, profile } = useAuth();
  const canDelete = role === "owner";
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [trainers, setTrainers] = useState<TrainerOption[]>([]);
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
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const [loginMember, setLoginMember] = useState<MemberRow | null>(null);
  const [loginPassword, setLoginPassword] = useState("");
  const [loginConfirmPassword, setLoginConfirmPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [creatingLogin, setCreatingLogin] = useState(false);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const { data, error } = await supabase
      .from("members")
      .select("id, full_name, phone, email, user_id, membership_plan, status, joining_date, expiry_date, trainer_id")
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

  const loadPlans = useCallback(async () => {
    const { data, error } = await supabase
      .from("membership_plans")
      .select("id, plan_name")
      .order("plan_name", { ascending: true });

    if (error) {
      setPlans([]);
      return;
    }

    setPlans((data as PlanOption[]) ?? []);
  }, []);

  const loadTrainers = useCallback(async () => {
    const { data, error } = await supabase
      .from("staff")
      .select("id, full_name")
      .eq("role", "Trainer")
      .order("full_name", { ascending: true });

    if (error) {
      setTrainers([]);
      return;
    }

    setTrainers((data as TrainerOption[]) ?? []);
  }, []);

  useEffect(() => {
    void loadMembers();
    void loadPlans();
    void loadTrainers();
  }, [loadMembers, loadPlans, loadTrainers]);

  const filteredMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return members.filter((member) => {
      const computedStatus = computeStatusFromExpiry(member.expiry_date);
      const matchesFilter = activeFilter === "all" || computedStatus === activeFilter;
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
      .select("id, full_name, phone, email, user_id, membership_plan, status, joining_date, expiry_date, trainer_id")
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
      email: member.email ?? "",
      membershipPlan: member.membership_plan,
      joiningDate: member.joining_date ?? "",
      expiryDate: member.expiry_date ?? "",
      trainerId: member.trainer_id ?? "",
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
    if (!canDelete) return;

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

    if (memberToDelete.user_id) {
      const { error: fnError } = await supabase.functions.invoke("create-seed-user", {
        body: { action: "delete-user", userId: memberToDelete.user_id },
      });

      if (fnError) {
        setDeleteError("Member record deleted, but failed to remove the login account. Please contact an administrator.");
        return;
      }
    }

    toast.success("Member deleted successfully.");
    handleDeleteDialogOpenChange(false);
    await loadMembers();
  };

  const handleCreateLogin = (member: MemberRow) => {
    setLoginMember(member);
    setLoginPassword("");
    setLoginConfirmPassword("");
    setLoginError(null);
    setLoginDialogOpen(true);
  };

  const handleLoginDialogOpenChange = (open: boolean) => {
    setLoginDialogOpen(open);
    if (!open) {
      setLoginMember(null);
      setLoginPassword("");
      setLoginConfirmPassword("");
      setLoginError(null);
    }
  };

  const handleConfirmCreateLogin = async () => {
    if (!loginMember) return;
    if (!loginMember.email) {
      setLoginError("This member has no email on file and cannot be given a login.");
      return;
    }
    if (!loginPassword) {
      setLoginError("Password is required.");
      return;
    }
    if (loginPassword.length < 8) {
      setLoginError("Password must be at least 8 characters.");
      return;
    }
    if (loginPassword !== loginConfirmPassword) {
      setLoginError("Passwords do not match.");
      return;
    }

    setCreatingLogin(true);
    setLoginError(null);

    const { error } = await supabase.functions.invoke("create-seed-user", {
      body: {
        email: loginMember.email,
        password: loginPassword,
        fullName: loginMember.full_name,
        role: "member",
        phone: loginMember.phone,
        status: "active",
        memberId: loginMember.id,
      },
    });

    setCreatingLogin(false);

    if (error) {
      setLoginError(error.message || "Unable to create login. Please try again.");
      return;
    }

    toast.success(`Login created for ${loginMember.full_name}.`);
    handleLoginDialogOpenChange(false);
    await loadMembers();
  };

  const updateFormField = <K extends keyof MemberForm>(field: K, value: MemberForm[K]) => {
    if (field === "phoneNumber") {
      const digitsOnly = (value as string).replace(/\D/g, "").slice(0, 10);
      setForm((current) => ({ ...current, [field]: digitsOnly }));
    } else {
      setForm((current) => ({ ...current, [field]: value }));
    }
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
      email: form.email.trim().toLowerCase(),
      membership_plan: form.membershipPlan,
      joining_date: form.joiningDate,
      expiry_date: form.expiryDate,
      status: computeStatusFromExpiry(form.expiryDate),
      trainer_id: form.trainerId || null,
    };

    let error;
    if (editingMemberId) {
      ({ error } = await supabase.from("members").update(payload).eq("id", editingMemberId));
    } else {
      if (!profile?.gym_id) {
        setSaving(false);
        setSubmitError("Unable to add member because gym is not linked to your account.");
        return;
      }
      ({ error } = await supabase.from("members").insert({ ...payload, gym_id: profile.gym_id }));
    }

    setSaving(false);

    if (error) {
      if (error.code === "23505" || error.message?.includes("23505") || error.message?.includes("unique")) {
        const msg = error.message.toLowerCase();
        if (msg.includes("email")) {
          setSubmitError("A member with this email already exists.");
        } else if (msg.includes("phone")) {
          setSubmitError("A member with this phone number already exists.");
        } else {
          setSubmitError("A member with these details already exists.");
        }
      } else {
        setSubmitError(error.message);
      }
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
                      <TableCell><MemberStatusBadge status={computeStatusFromExpiry(member.expiry_date)} /></TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDisplayDate(member.expiry_date)}</TableCell>
                      <TableCell className="pr-4 text-right">
                        <MemberActionsMenu
                          member={member}
                          onView={handleViewMember}
                          onEdit={handleEditMember}
                          onDelete={handleDeleteMember}
                          onCreateLogin={handleCreateLogin}
                          canDelete={canDelete}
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
                  <MemberStatusBadge status={computeStatusFromExpiry(detailsMember.expiry_date)} />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Joining Date</p>
                <p className="font-medium">{detailsMember.joining_date ? formatDisplayDate(detailsMember.joining_date) : "-"}</p>
              </div>
              <div className="flex flex-col gap-1">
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
                  maxLength={10}
                  value={form.phoneNumber}
                  onChange={(event) => updateFormField("phoneNumber", event.target.value)}
                  aria-invalid={Boolean(formErrors.phoneNumber)}
                  placeholder="Enter 10-digit mobile"
                />
                {formErrors.phoneNumber && <p className="text-sm text-destructive">{formErrors.phoneNumber}</p>}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(event) => updateFormField("email", event.target.value)}
                aria-invalid={Boolean(formErrors.email)}
                placeholder="Enter email address"
              />
              {formErrors.email && <p className="text-sm text-destructive">{formErrors.email}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="membershipPlan">Membership Plan</Label>
                <Select value={form.membershipPlan} onValueChange={(value) => updateFormField("membershipPlan", value)}>
                  <SelectTrigger id="membershipPlan" className="w-full" aria-invalid={Boolean(formErrors.membershipPlan)}>
                    <SelectValue placeholder="Select membership plan" />
                  </SelectTrigger>
                  <SelectContent>
                    {plans.map((plan) => (
                      <SelectItem key={plan.id} value={plan.plan_name}>
                        {plan.plan_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.membershipPlan && <p className="text-sm text-destructive">{formErrors.membershipPlan}</p>}
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="joiningDate">Joining Date</Label>
                <Input
                  id="joiningDate"
                  type="date"
                  value={form.joiningDate}
                  onChange={(event) => updateFormField("joiningDate", event.target.value)}
                  aria-invalid={Boolean(formErrors.joiningDate)}
                />
                {formErrors.joiningDate && <p className="text-sm text-destructive">{formErrors.joiningDate}</p>}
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

            <div className="flex flex-col gap-2">
              <Label htmlFor="trainerId">Trainer</Label>
              <Select
                value={form.trainerId}
                onValueChange={(value) => updateFormField("trainerId", value === "__none__" ? "" : value)}
              >
                <SelectTrigger id="trainerId">
                  <SelectValue placeholder="No trainer assigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No trainer assigned</SelectItem>
                  {trainers.map((trainer) => (
                    <SelectItem key={trainer.id} value={trainer.id}>
                      {trainer.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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

      <Dialog open={loginDialogOpen} onOpenChange={handleLoginDialogOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Member Login</DialogTitle>
            <DialogDescription>
              {loginMember
                ? `Create a login for ${loginMember.full_name} using their email ${loginMember.email ?? "(no email on file)"}.`
                : "Create a login for this member."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="loginPassword">Temporary Password</Label>
              <Input
                id="loginPassword"
                type="password"
                value={loginPassword}
                onChange={(event) => {
                  setLoginPassword(event.target.value);
                  setLoginError(null);
                }}
                placeholder="At least 8 characters"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="loginConfirmPassword">Confirm Password</Label>
              <Input
                id="loginConfirmPassword"
                type="password"
                value={loginConfirmPassword}
                onChange={(event) => {
                  setLoginConfirmPassword(event.target.value);
                  setLoginError(null);
                }}
                placeholder="Re-enter password"
              />
            </div>
            {loginError && <p className="text-sm text-destructive">{loginError}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleLoginDialogOpenChange(false)} disabled={creatingLogin}>
              Cancel
            </Button>
            <Button type="button" onClick={handleConfirmCreateLogin} disabled={creatingLogin} className="gap-2">
              {creatingLogin && <Loader2 className="size-4 animate-spin" />}
              Create Login
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}