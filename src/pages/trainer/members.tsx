import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Eye, Dumbbell, Trash2, Loader as Loader2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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

interface MemberRow {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  membership_plan: string;
  status: string;
  joining_date: string;
  expiry_date: string;
  trainer_id: string | null;
}

interface StaffRow {
  id: string;
}

interface WorkoutPlanRow {
  id: string;
  name: string;
}

interface AssignmentRow {
  id: string;
  member_id: string;
  workout_plan_id: string;
}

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

function MemberStatusBadge({ status }: { status: MemberStatus }) {
  return (
    <Badge
      variant={status === "active" ? "default" : "secondary"}
      className={cn(
        status === "active" &&
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
        status === "expired" &&
          "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400",
      )}
    >
      {`${status[0].toUpperCase()}${status.slice(1)}`}
    </Badge>
  );
}

export default function TrainerMembers() {
  const { profile } = useAuth();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [detailsMember, setDetailsMember] = useState<MemberRow | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);

  const [workoutPlans, setWorkoutPlans] = useState<WorkoutPlanRow[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [assignMember, setAssignMember] = useState<MemberRow | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [assignSaving, setAssignSaving] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [removingPlanId, setRemovingPlanId] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    if (!profile?.email) {
      setLoadError("Trainer profile is missing an email address.");
      setMembers([]);
      setLoading(false);
      return;
    }

    const staffResult = await supabase
      .from("staff")
      .select("id")
      .eq("email", profile.email)
      .maybeSingle();

    if (staffResult.error) {
      setLoadError(staffResult.error.message);
      setMembers([]);
      setLoading(false);
      return;
    }

    const staff = staffResult.data as StaffRow | null;
    if (!staff) {
      setLoadError("No staff record found for this trainer account.");
      setMembers([]);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("members")
      .select(
        "id, full_name, phone, email, membership_plan, status, joining_date, expiry_date, trainer_id",
      )
      .eq("trainer_id", staff.id)
      .order("full_name", { ascending: true });

    if (error) {
      setMembers([]);
      setLoadError(error.message);
      setLoading(false);
      return;
    }

    setMembers((data as MemberRow[]) ?? []);
    setLoading(false);
  }, [profile]);

  const loadWorkoutPlans = useCallback(async () => {
    const { data, error } = await supabase
      .from("workout_plans")
      .select("id, name")
      .order("name", { ascending: true });

    if (error) {
      console.error("[TrainerMembers] Failed to load workout plans", error);
      return;
    }
    setWorkoutPlans((data as WorkoutPlanRow[]) ?? []);
  }, []);

  const loadAssignments = useCallback(async () => {
    const { data, error } = await supabase
      .from("member_workout_assignments")
      .select("id, member_id, workout_plan_id");

    if (error) {
      console.error("[TrainerMembers] Failed to load assignments", error);
      return;
    }
    setAssignments((data as AssignmentRow[]) ?? []);
  }, []);

  useEffect(() => {
    void loadMembers();
    void loadWorkoutPlans();
  }, [loadMembers, loadWorkoutPlans]);

  useEffect(() => {
    if (members.length > 0) {
      void loadAssignments();
    } else {
      setAssignments([]);
    }
  }, [members, loadAssignments]);

  const filteredMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (query.length === 0) return members;
    return members.filter(
      (member) =>
        member.full_name.toLowerCase().includes(query) ||
        member.phone.includes(query),
    );
  }, [members, searchQuery]);

  const assignmentByMember = useMemo(() => {
    const map = new Map<string, AssignmentRow>();
    for (const a of assignments) {
      map.set(a.member_id, a);
    }
    return map;
  }, [assignments]);

  const planNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of workoutPlans) {
      map.set(p.id, p.name);
    }
    return map;
  }, [workoutPlans]);

  const handleViewMember = async (member: MemberRow) => {
    setDetailsLoading(true);
    setDetailsError(null);
    setDetailsMember(null);
    setDetailsDialogOpen(true);

    const { data, error } = await supabase
      .from("members")
      .select(
        "id, full_name, phone, email, membership_plan, status, joining_date, expiry_date, trainer_id",
      )
      .eq("id", member.id)
      .single();

    if (error) {
      setDetailsError("Unable to load member details. Please try again.");
      setDetailsMember(null);
      setDetailsLoading(false);
      return;
    }

    setDetailsMember(data as MemberRow);
    setDetailsLoading(false);
  };

  const handleDetailsDialogOpenChange = (open: boolean) => {
    setDetailsDialogOpen(open);
    if (!open) {
      setDetailsMember(null);
      setDetailsLoading(false);
      setDetailsError(null);
    }
  };

  const handleOpenAssignDialog = (member: MemberRow) => {
    const existing = assignmentByMember.get(member.id);
    setAssignMember(member);
    setSelectedPlanId(existing?.workout_plan_id ?? "");
    setAssignError(null);
    setAssignDialogOpen(true);
  };

  const handleCloseAssignDialog = () => {
    setAssignDialogOpen(false);
    setAssignMember(null);
    setSelectedPlanId("");
    setAssignError(null);
  };

  const handleSaveAssignment = async () => {
    if (!assignMember) return;
    if (!selectedPlanId) {
      setAssignError("Please select a workout plan.");
      return;
    }

    setAssignSaving(true);
    setAssignError(null);

    const existing = assignmentByMember.get(assignMember.id);

    if (existing) {
      const { error } = await supabase
        .from("member_workout_assignments")
        .update({ workout_plan_id: selectedPlanId })
        .eq("id", existing.id);

      setAssignSaving(false);

      if (error) {
        console.error("[TrainerMembers] Failed to update assignment", error);
        setAssignError("Unable to update the assignment right now.");
        return;
      }
    } else {
      const { error } = await supabase
        .from("member_workout_assignments")
        .insert({ member_id: assignMember.id, workout_plan_id: selectedPlanId });

      setAssignSaving(false);

      if (error) {
        console.error("[TrainerMembers] Failed to create assignment", error);
        setAssignError("Unable to assign the workout plan right now.");
        return;
      }
    }

    handleCloseAssignDialog();
    await loadAssignments();
  };

  const handleRemoveAssignment = async (memberId: string) => {
    const existing = assignmentByMember.get(memberId);
    if (!existing) return;

    setRemovingPlanId(memberId);

    const { error } = await supabase
      .from("member_workout_assignments")
      .delete()
      .eq("id", existing.id);

    setRemovingPlanId(null);

    if (error) {
      console.error("[TrainerMembers] Failed to remove assignment", error);
      return;
    }

    await loadAssignments();
  };

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Assigned Members"
        description="Members under your coaching"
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
          </div>

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[60px] pl-4">Photo</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">Phone</TableHead>
                  <TableHead className="hidden sm:table-cell">
                    Membership Plan
                  </TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Expiry Date</TableHead>
                  <TableHead>Workout Plan</TableHead>
                  <TableHead className="w-[120px] pr-4 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center">
                      <Spinner className="mx-auto size-5" />
                    </TableCell>
                  </TableRow>
                ) : loadError ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="h-32 text-center text-sm text-destructive"
                    >
                      {loadError}
                    </TableCell>
                  </TableRow>
                ) : filteredMembers.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="h-32 text-center text-sm text-muted-foreground"
                    >
                      No assigned members found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMembers.map((member) => {
                    const assignment = assignmentByMember.get(member.id);
                    const planName = assignment
                      ? planNameById.get(assignment.workout_plan_id) ?? "Assigned plan"
                      : null;
                    return (
                      <TableRow key={member.id}>
                        <TableCell className="pl-4">
                          <Avatar size="sm">
                            <AvatarFallback className="text-xs font-medium">
                              {getInitials(member.full_name)}
                            </AvatarFallback>
                          </Avatar>
                        </TableCell>
                        <TableCell>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              {member.full_name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground sm:hidden">
                              {member.membership_plan}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground md:table-cell">
                          {member.phone}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          {member.membership_plan}
                        </TableCell>
                        <TableCell>
                          <MemberStatusBadge
                            status={computeStatusFromExpiry(member.expiry_date)}
                          />
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground lg:table-cell">
                          {formatDisplayDate(member.expiry_date)}
                        </TableCell>
                        <TableCell>
                          {planName ? (
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="font-normal">
                                {planName}
                              </Badge>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 text-muted-foreground"
                                disabled={removingPlanId === member.id}
                                onClick={() => handleRemoveAssignment(member.id)}
                              >
                                {removingPlanId === member.id ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="size-3.5" />
                                )}
                                <span className="sr-only">Remove workout assignment</span>
                              </Button>
                            </div>
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              Not assigned
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="pr-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground"
                              onClick={() => handleOpenAssignDialog(member)}
                            >
                              <Dumbbell className="size-4" />
                              <span className="sr-only">Assign workout plan</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground"
                              onClick={() => handleViewMember(member)}
                            >
                              <Eye className="size-4" />
                              <span className="sr-only">View member</span>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {!loading && !loadError && (
            <p className="text-xs text-muted-foreground">
              Showing {filteredMembers.length} of {members.length} assigned members
            </p>
          )}
        </CardContent>
      </Card>

      <Dialog open={detailsDialogOpen} onOpenChange={handleDetailsDialogOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Member Details</DialogTitle>
          </DialogHeader>

          {detailsLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-6">
              <Spinner className="size-5" />
              <p className="text-sm text-muted-foreground">
                Loading member details...
              </p>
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
                <p className="font-medium">
                  {detailsMember.membership_plan || "-"}
                </p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Status</p>
                <div>
                  <MemberStatusBadge
                    status={computeStatusFromExpiry(detailsMember.expiry_date)}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Joining Date</p>
                <p className="font-medium">
                  {detailsMember.joining_date
                    ? formatDisplayDate(detailsMember.joining_date)
                    : "-"}
                </p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Expiry Date</p>
                <p className="font-medium">
                  {detailsMember.expiry_date
                    ? formatDisplayDate(detailsMember.expiry_date)
                    : "-"}
                </p>
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDetailsDialogOpenChange(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Workout Plan</DialogTitle>
            <DialogDescription>
              {assignMember
                ? `Choose a workout plan for ${assignMember.full_name}.`
                : "Choose a workout plan for this member."}
            </DialogDescription>
          </DialogHeader>

          {workoutPlans.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              You have no workout plans yet. Create one first in the Workout Plans page.
            </p>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="workoutPlan">Workout Plan</Label>
              <Select
                value={selectedPlanId}
                onValueChange={(value) => setSelectedPlanId(value)}
              >
                <SelectTrigger id="workoutPlan">
                  <SelectValue placeholder="Select a workout plan" />
                </SelectTrigger>
                <SelectContent>
                  {workoutPlans.map((plan) => (
                    <SelectItem key={plan.id} value={plan.id}>
                      {plan.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {assignError ? <p className="text-sm text-destructive">{assignError}</p> : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleCloseAssignDialog}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={assignSaving || workoutPlans.length === 0}
              onClick={handleSaveAssignment}
            >
              {assignSaving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              {assignmentByMember.get(assignMember?.id ?? "")
                ? "Update Assignment"
                : "Assign Plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
