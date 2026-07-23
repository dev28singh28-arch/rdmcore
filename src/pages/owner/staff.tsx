import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, Loader as Loader2, MoveHorizontal as MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { format, parseISO } from "date-fns";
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
import { supabase } from "@/lib/supabase";

type StaffStatus = "Active" | "Inactive";
type StaffGender = "Male" | "Female" | "Other" | "Prefer not to say";
type StaffRole = "Trainer" | "Receptionist";

interface StaffRow {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  gender: StaffGender;
  date_of_birth?: string | null;
  joining_date: string;
  role: StaffRole;
  salary?: number | null;
  address?: string | null;
  emergency_contact?: string | null;
  status: StaffStatus;
  created_at?: string;
}

interface StaffDetailsRow extends StaffRow {}

interface StaffForm {
  fullName: string;
  phoneNumber: string;
  email: string;
  password: string;
  confirmPassword: string;
  gender: StaffGender | "";
  dateOfBirth: string;
  joiningDate: string;
  role: StaffRole | "";
  salary: string;
  address: string;
  emergencyContact: string;
  status: StaffStatus | "";
}

type FormErrors = Partial<Record<keyof StaffForm, string>>;

const EMPTY_FORM: StaffForm = {
  fullName: "",
  phoneNumber: "",
  email: "",
  password: "",
  confirmPassword: "",
  gender: "",
  dateOfBirth: "",
  joiningDate: "",
  role: "Trainer",
  salary: "",
  address: "",
  emergencyContact: "",
  status: "",
};

const GENDER_OPTIONS: StaffGender[] = ["Male", "Female", "Other", "Prefer not to say"];
const STATUS_OPTIONS: StaffStatus[] = ["Active", "Inactive"];
const ROLE_OPTIONS: StaffRole[] = ["Trainer", "Receptionist"];

function formatDisplayDate(date: string): string {
  try {
    return format(parseISO(date), "MMM d, yyyy");
  } catch {
    return date;
  }
}

function validateForm(form: StaffForm, isEditing: boolean): FormErrors {
  const errors: FormErrors = {};
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!form.fullName.trim()) {
    errors.fullName = "Full name is required.";
  }

  if (!form.phoneNumber.trim()) {
    errors.phoneNumber = "Phone number is required.";
  }

  if (!form.email.trim()) {
    errors.email = "Email is required.";
  } else if (!emailPattern.test(form.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  if (!form.gender) {
    errors.gender = "Gender is required.";
  }

  if (!form.joiningDate) {
    errors.joiningDate = "Joining date is required.";
  }

  if (!form.role) {
    errors.role = "Role is required.";
  }

  if (!form.status) {
    errors.status = "Status is required.";
  }

  if (!isEditing) {
    if (!form.password) {
      errors.password = "Password is required.";
    } else if (form.password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    }
    if (form.password !== form.confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }
  }

  return errors;
}

function StaffStatusBadge({ status }: { status: StaffStatus }) {
  return (
    <Badge
      variant={status === "Active" ? "default" : "secondary"}
      className={status === "Active"
        ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400"
        : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400"}
    >
      {status}
    </Badge>
  );
}

function StaffActionsMenu({
  staffMember,
  onView,
  onEdit,
  onDelete,
}: {
  staffMember: StaffRow;
  onView: (staffMember: StaffRow) => void;
  onEdit: (staffMember: StaffRow) => void;
  onDelete: (staffMember: StaffRow) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="text-muted-foreground">
          <MoreHorizontal className="size-4" />
          <span className="sr-only">Open staff actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onSelect={() => onView(staffMember)}>
          <Eye className="size-4" />
          View
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onEdit(staffMember)}>
          <Pencil className="size-4" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(staffMember)}>
          <Trash2 className="size-4" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function OwnerStaff() {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [detailsStaff, setDetailsStaff] = useState<StaffDetailsRow | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [staffToDelete, setStaffToDelete] = useState<StaffRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [form, setForm] = useState<StaffForm>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingStaff, setDeletingStaff] = useState(false);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const { data, error } = await supabase
      .from("staff")
      .select("id, full_name, phone, email, gender, date_of_birth, joining_date, role, salary, address, emergency_contact, status, created_at")
      .in("role", ROLE_OPTIONS)
      .order("full_name", { ascending: true });

    if (error) {
      setLoadError(error.message || "Unable to load staff right now.");
      setStaff([]);
    } else {
      setStaff((data as StaffRow[]) ?? []);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const resetForm = () => {
    setForm({ ...EMPTY_FORM });
    setFormErrors({});
    setSubmitError(null);
    setEditingStaffId(null);
  };

  const handleDialogOpenChange = (open: boolean) => {
    setDialogOpen(open);
    if (!open) {
      resetForm();
    }
  };

  const handleAddStaff = () => {
    resetForm();
    setDialogOpen(true);
  };

  const handleViewStaff = async (staffMember: StaffRow) => {
    setDetailsLoading(true);
    setDetailsError(null);
    setDetailsStaff(null);
    setDetailsDialogOpen(true);

    const { data, error } = await supabase
      .from("staff")
      .select("id, full_name, phone, email, gender, date_of_birth, joining_date, role, salary, address, emergency_contact, status, created_at")
      .eq("id", staffMember.id)
      .single();

    if (error) {
      setDetailsError("Unable to load staff details. Please try again.");
      setDetailsStaff(null);
      setDetailsLoading(false);
      return;
    }

    setDetailsStaff(data as StaffDetailsRow);
    setDetailsLoading(false);
  };

  const handleEditStaff = (staffMember: StaffRow) => {
    setEditingStaffId(staffMember.id);
    setForm({
      fullName: staffMember.full_name,
      phoneNumber: staffMember.phone,
      email: staffMember.email,
      password: "",
      confirmPassword: "",
      gender: staffMember.gender,
      dateOfBirth: staffMember.date_of_birth ?? "",
      joiningDate: staffMember.joining_date,
      role: staffMember.role,
      salary: staffMember.salary != null ? String(staffMember.salary) : "",
      address: staffMember.address ?? "",
      emergencyContact: staffMember.emergency_contact ?? "",
      status: staffMember.status,
    });
    setFormErrors({});
    setSubmitError(null);
    setDialogOpen(true);
  };

  const handleDeleteStaff = (staffMember: StaffRow) => {
    setStaffToDelete(staffMember);
    setDeleteError(null);
    setDeleteDialogOpen(true);
  };

  const handleDeleteDialogOpenChange = (open: boolean) => {
    setDeleteDialogOpen(open);
    if (!open) {
      setStaffToDelete(null);
      setDeleteError(null);
    }
  };

  const handleDetailsDialogOpenChange = (open: boolean) => {
    setDetailsDialogOpen(open);
    if (!open) {
      setDetailsStaff(null);
      setDetailsLoading(false);
      setDetailsError(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!staffToDelete) return;

    setDeletingStaff(true);
    setDeleteError(null);

    const { error } = await supabase
      .from("staff")
      .delete()
      .eq("id", staffToDelete.id);

    setDeletingStaff(false);

    if (error) {
      setDeleteError("Unable to delete staff. Please try again.");
      return;
    }

    const { error: fnError } = await supabase.functions.invoke("create-seed-user", {
      body: { action: "delete-user", userId: staffToDelete.id },
    });

    if (fnError) {
      setDeleteError("Staff record deleted, but failed to remove the login account. Please contact an administrator.");
      return;
    }

    handleDeleteDialogOpenChange(false);
    await loadStaff();
  };

  const updateFormField = <K extends keyof StaffForm>(field: K, value: StaffForm[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFormErrors((current) => ({ ...current, [field]: undefined }));
    setSubmitError(null);
  };

  const handleSaveStaff = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const errors = validateForm(form, Boolean(editingStaffId));
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setSubmitError(null);

    const payload = {
      full_name: form.fullName.trim(),
      phone: form.phoneNumber.trim(),
      email: form.email.trim().toLowerCase(),
      gender: form.gender,
      date_of_birth: form.dateOfBirth || null,
      joining_date: form.joiningDate,
      role: form.role,
      salary: form.salary.trim() ? Number(form.salary) : null,
      address: form.address.trim() || null,
      emergency_contact: form.emergencyContact.trim() || null,
      status: form.status,
    };

    let error: { message: string } | null = null;
    if (editingStaffId) {
      ({ error } = await supabase.from("staff").update(payload).eq("id", editingStaffId));
    } else {
      const { error: fnError } = await supabase.functions.invoke("create-seed-user", {
        body: {
          email: payload.email,
          password: form.password,
          fullName: payload.full_name,
          role: payload.role,
          phone: payload.phone,
          gender: payload.gender,
          dateOfBirth: payload.date_of_birth,
          joiningDate: payload.joining_date,
          salary: payload.salary,
          address: payload.address,
          emergencyContact: payload.emergency_contact,
          status: payload.status,
        },
      });
      error = fnError;
    }

    setSaving(false);

    if (error) {
      setSubmitError(error.message);
      return;
    }

    handleDialogOpenChange(false);
    await loadStaff();
  };

  const filteredStaff = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return staff;

    return staff.filter((staffMember) => {
      const haystack = [
        staffMember.full_name,
        staffMember.phone,
        staffMember.email,
        staffMember.role,
        staffMember.status,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [staff, searchQuery]);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Staff"
        description="Manage trainers and staff members"
        action={
          <Button className="gap-2" onClick={handleAddStaff}>
            <Plus className="size-4" />
            Add Staff
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-4 pt-6">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search by name, email, or role"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="pl-9"
            />
          </div>

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">Phone</TableHead>
                  <TableHead className="hidden sm:table-cell">Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Joining Date</TableHead>
                  <TableHead className="w-[60px] pr-4 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      <Spinner className="mx-auto size-5" />
                    </TableCell>
                  </TableRow>
                ) : filteredStaff.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      {loadError ?? "No staff found."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredStaff.map((staffMember) => (
                    <TableRow key={staffMember.id}>
                      <TableCell>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{staffMember.full_name}</p>
                          <p className="truncate text-xs text-muted-foreground">{staffMember.email}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {staffMember.phone}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">{staffMember.role}</TableCell>
                      <TableCell>
                        <StaffStatusBadge status={staffMember.status} />
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">
                        {staffMember.joining_date ? formatDisplayDate(staffMember.joining_date) : "-"}
                      </TableCell>
                      <TableCell className="pr-4 text-right">
                        <StaffActionsMenu
                          staffMember={staffMember}
                          onView={handleViewStaff}
                          onEdit={handleEditStaff}
                          onDelete={handleDeleteStaff}
                        />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <p className="text-xs text-muted-foreground">
            Showing {filteredStaff.length} of {staff.length} staff members
          </p>
        </CardContent>
      </Card>

      <AlertDialog open={deleteDialogOpen} onOpenChange={handleDeleteDialogOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Staff</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this staff record? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p className="text-sm text-destructive">{deleteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingStaff}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleConfirmDelete} disabled={deletingStaff}>
              {deletingStaff ? "Deleting..." : "Delete Staff"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={detailsDialogOpen} onOpenChange={handleDetailsDialogOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Staff Details</DialogTitle>
          </DialogHeader>

          {detailsLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-6">
              <Spinner className="size-5" />
              <p className="text-sm text-muted-foreground">Loading staff details...</p>
            </div>
          ) : detailsError ? (
            <div className="flex flex-col gap-2 py-4">
              <p className="text-sm text-destructive">{detailsError}</p>
            </div>
          ) : detailsStaff ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Full Name</p>
                <p className="font-medium">{detailsStaff.full_name || "-"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Phone Number</p>
                <p className="font-medium">{detailsStaff.phone || "-"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Email</p>
                <p className="font-medium">{detailsStaff.email || "-"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Gender</p>
                <p className="font-medium">{detailsStaff.gender || "-"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Date of Birth</p>
                <p className="font-medium">{detailsStaff.date_of_birth ? formatDisplayDate(detailsStaff.date_of_birth) : "-"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Joining Date</p>
                <p className="font-medium">{detailsStaff.joining_date ? formatDisplayDate(detailsStaff.joining_date) : "-"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Role</p>
                <p className="font-medium">{detailsStaff.role || "-"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Salary</p>
                <p className="font-medium">{detailsStaff.salary != null ? `₹${detailsStaff.salary}` : "-"}</p>
              </div>
              <div className="flex flex-col gap-1 sm:col-span-2">
                <p className="text-sm text-muted-foreground">Address</p>
                <p className="font-medium">{detailsStaff.address?.trim() || "-"}</p>
              </div>
              <div className="flex flex-col gap-1 sm:col-span-2">
                <p className="text-sm text-muted-foreground">Emergency Contact</p>
                <p className="font-medium">{detailsStaff.emergency_contact?.trim() || "-"}</p>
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
            <DialogTitle>{editingStaffId ? "Edit Staff" : "Add Staff"}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveStaff} className="flex flex-col gap-4">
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

              <div className="flex flex-col gap-2">
                <Label htmlFor="gender">Gender</Label>
                <Select value={form.gender} onValueChange={(value) => updateFormField("gender", value as StaffGender)}>
                  <SelectTrigger id="gender" className="w-full" aria-invalid={Boolean(formErrors.gender)}>
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    {GENDER_OPTIONS.map((gender) => (
                      <SelectItem key={gender} value={gender}>
                        {gender}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.gender && <p className="text-sm text-destructive">{formErrors.gender}</p>}
              </div>
            </div>

            {!editingStaffId && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    value={form.password}
                    onChange={(event) => updateFormField("password", event.target.value)}
                    aria-invalid={Boolean(formErrors.password)}
                    placeholder="Enter password"
                  />
                  {formErrors.password && <p className="text-sm text-destructive">{formErrors.password}</p>}
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={form.confirmPassword}
                    onChange={(event) => updateFormField("confirmPassword", event.target.value)}
                    aria-invalid={Boolean(formErrors.confirmPassword)}
                    placeholder="Re-enter password"
                  />
                  {formErrors.confirmPassword && <p className="text-sm text-destructive">{formErrors.confirmPassword}</p>}
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="dateOfBirth">Date of Birth</Label>
                <Input
                  id="dateOfBirth"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(event) => updateFormField("dateOfBirth", event.target.value)}
                />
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="role">Role</Label>
                <Select value={form.role} onValueChange={(value) => updateFormField("role", value as StaffRole)}>
                  <SelectTrigger id="role" className="w-full" aria-invalid={Boolean(formErrors.role)}>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((role) => (
                      <SelectItem key={role} value={role}>
                        {role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.role && <p className="text-sm text-destructive">{formErrors.role}</p>}
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="status">Status</Label>
                <Select value={form.status} onValueChange={(value) => updateFormField("status", value as StaffStatus)}>
                  <SelectTrigger id="status" className="w-full" aria-invalid={Boolean(formErrors.status)}>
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
                {formErrors.status && <p className="text-sm text-destructive">{formErrors.status}</p>}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="salary">Salary (Optional)</Label>
              <Input
                id="salary"
                type="number"
                min="0"
                step="1"
                value={form.salary}
                onChange={(event) => updateFormField("salary", event.target.value)}
                placeholder="Enter salary"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="address">Address</Label>
              <Textarea
                id="address"
                value={form.address}
                onChange={(event) => updateFormField("address", event.target.value)}
                placeholder="Enter address"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="emergencyContact">Emergency Contact</Label>
              <Input
                id="emergencyContact"
                value={form.emergencyContact}
                onChange={(event) => updateFormField("emergencyContact", event.target.value)}
                placeholder="Enter emergency contact"
              />
            </div>

            {submitError && <p className="text-sm text-destructive">{submitError}</p>}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => handleDialogOpenChange(false)} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="gap-2">
                {saving && <Loader2 className="size-4 animate-spin" />}
                Save Staff
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
