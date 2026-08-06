import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarCheck, CalendarX, CircleCheck as CheckCircle2, Loader as Loader2, QrCode, Search } from "lucide-react";
import { format, parseISO } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { QrScannerModal } from "@/components/shared/qr-scanner-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type MembershipPlan = "basic" | "standard" | "premium";
type MemberStatus = "active" | "expired";

interface MemberRow {
  id: string;
  full_name: string;
  membership_plan: MembershipPlan;
  expiry_date: string;
}

interface AttendanceRow {
  id: string;
  member_id: string;
  checked_in_at: string;
  checked_out_at: string | null;
}

interface AttendanceDisplayRow extends AttendanceRow {
  full_name: string;
  membership_plan: MembershipPlan;
}

const MEMBER_SELECT = "id, full_name, membership_plan, expiry_date";
const ATTENDANCE_SELECT = "id, member_id, checked_in_at, checked_out_at";

function formatMembershipPlan(plan: string): string {
  return plan.charAt(0).toUpperCase() + plan.slice(1).toLowerCase();
}

function formatDisplayDateTime(date: string): string {
  try {
    return format(parseISO(date), "MMM d, yyyy, h:mm a");
  } catch {
    return date;
  }
}

function getMemberStatus(expiryDate: string): MemberStatus {
  const expiry = parseISO(expiryDate);
  expiry.setHours(23, 59, 59, 999);
  return expiry >= new Date() ? "active" : "expired";
}

export default function OwnerAttendance() {
  const { profile } = useAuth();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceDisplayRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actingMemberId, setActingMemberId] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const loadAttendanceData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setFeedback(null);

    const { data: membersData, error: membersError } = await supabase
      .from("members")
      .select(MEMBER_SELECT)
      .order("full_name", { ascending: true });

    if (membersError) {
      console.error("[OwnerAttendance] Failed to load members", membersError);
      setMembers([]);
      setAttendanceHistory([]);
      setLoading(false);
      setLoadError("Unable to load members right now.");
      return;
    }

    const memberList = (membersData as MemberRow[]) ?? [];
    setMembers(memberList);

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const { data: attendanceData, error: attendanceError } = await supabase
      .from("attendance")
      .select(ATTENDANCE_SELECT)
      .gte("checked_in_at", startOfDay.toISOString())
      .lte("checked_in_at", endOfDay.toISOString())
      .order("checked_in_at", { ascending: false });

    if (attendanceError) {
      console.error("[OwnerAttendance] Failed to load attendance history", attendanceError);
      setAttendanceHistory([]);
      setLoadError("Unable to load attendance history right now.");
      setLoading(false);
      return;
    }

    const memberMap = new Map(memberList.map((member) => [member.id, member]));
    const mappedAttendance = (attendanceData as AttendanceRow[] | null)?.map((record) => {
      const member = memberMap.get(record.member_id);
      return {
        ...record,
        full_name: member?.full_name ?? "Unknown member",
        membership_plan: member?.membership_plan ?? "basic",
      } satisfies AttendanceDisplayRow;
    }) ?? [];

    setAttendanceHistory(mappedAttendance);
    setLoadError(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAttendanceData();
  }, [loadAttendanceData]);

  const todayAttendanceByMember = useMemo(() => {
    const map = new Map<string, AttendanceRow>();
    for (const record of attendanceHistory) {
      map.set(record.member_id, record);
    }
    return map;
  }, [attendanceHistory]);

  const filteredMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return members;

    return members.filter((member) => {
      const planLabel = formatMembershipPlan(member.membership_plan).toLowerCase();
      return (
        member.full_name.toLowerCase().includes(query) ||
        planLabel.includes(query)
      );
    });
  }, [members, searchQuery]);

  const handleAttendanceAction = async (member: MemberRow) => {
    setActingMemberId(member.id);
    setFeedback(null);

    if (getMemberStatus(member.expiry_date) === "expired") {
      setFeedback("Membership expired. Please renew membership before attendance.");
      setActingMemberId(null);
      return;
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const { data: existingAttendance, error: lookupError } = await supabase
      .from("attendance")
      .select(ATTENDANCE_SELECT)
      .eq("member_id", member.id)
      .gte("checked_in_at", startOfDay.toISOString())
      .lte("checked_in_at", endOfDay.toISOString())
      .limit(1)
      .maybeSingle();

    if (lookupError) {
      console.error("[OwnerAttendance] Failed to check for existing attendance", lookupError);
      setFeedback("Unable to update attendance right now. Please try again.");
      setActingMemberId(null);
      return;
    }

    const existing = existingAttendance as AttendanceRow | null;

    if (!existing) {
      if (!profile?.gym_id) {
        setFeedback("Unable to check in because gym is not linked to your account.");
        setActingMemberId(null);
        return;
      }

      const { error } = await supabase.from("attendance").insert({
        member_id: member.id,
        checked_in_at: new Date().toISOString(),
        gym_id: profile.gym_id,
      });

      if (error) {
        console.error("[OwnerAttendance] Failed to insert attendance record", error);
        setFeedback("Unable to check in right now. Please try again.");
        setActingMemberId(null);
        return;
      }

      setFeedback(`${member.full_name} checked in successfully.`);
      await loadAttendanceData();
      setActingMemberId(null);
      return;
    }

    if (existing.checked_out_at) {
      setFeedback(`${member.full_name} has already completed attendance for today.`);
      setActingMemberId(null);
      return;
    }

    const { error: updateError } = await supabase
      .from("attendance")
      .update({ checked_out_at: new Date().toISOString() })
      .eq("id", existing.id);

    if (updateError) {
      console.error("[OwnerAttendance] Failed to update attendance record", updateError);
      setFeedback("Unable to check out right now. Please try again.");
      setActingMemberId(null);
      return;
    }

    setFeedback(`${member.full_name} checked out successfully.`);
    await loadAttendanceData();
    setActingMemberId(null);
  };

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Attendance"
        description="Record and review today's member check-ins and check-outs"
        action={
          <Button variant="outline" className="gap-2" onClick={() => setScannerOpen(true)}>
            <QrCode className="size-4" />
            Scan QR
          </Button>
        }
      />

      <QrScannerModal
        open={scannerOpen}
        onOpenChange={setScannerOpen}
        onMemberScanned={(memberId) => {
          const match = members.find((m) => m.id === memberId);
          if (!match) {
            setFeedback("Member not found");
            setScannerOpen(false);
            return;
          }
          setScannerOpen(false);
          void handleAttendanceAction(match);
        }}
      />

      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Members</CardTitle>
                <CardDescription className="mt-0.5">
                  Search and manage attendance for today
                </CardDescription>
              </div>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search member"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="pl-9"
              />
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {loading ? (
              <div className="flex items-center justify-center py-10">
                <Spinner className="size-5" />
              </div>
            ) : loadError ? (
              <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
                {loadError}
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No members found for the current query.
              </div>
            ) : (
              filteredMembers.map((member) => {
                const status = getMemberStatus(member.expiry_date);
                const todayRecord = todayAttendanceByMember.get(member.id);
                const isCheckedIn = !!todayRecord;
                const isCheckedOut = !!todayRecord?.checked_out_at;
                const isCompleted = isCheckedIn && isCheckedOut;
                const isActing = actingMemberId === member.id;

                const buttonLabel = isCompleted
                  ? "Completed"
                  : isCheckedOut
                    ? "Completed"
                    : isCheckedIn
                      ? "Check Out"
                      : "Check In";

                return (
                  <div
                    key={member.id}
                    className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{member.full_name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        <span>{formatMembershipPlan(member.membership_plan)}</span>
                        <Badge
                          variant={status === "active" ? "default" : "secondary"}
                          className={cn(
                            status === "active" &&
                              "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
                            status === "expired" &&
                              "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400"
                          )}
                        >
                          {status === "active" ? "Active" : "Expired"}
                        </Badge>
                        {isCheckedIn && !isCheckedOut && (
                          <Badge
                            variant="secondary"
                            className="border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-400"
                          >
                            Checked In
                          </Badge>
                        )}
                        {isCompleted && (
                          <Badge
                            variant="secondary"
                            className="border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400"
                          >
                            Completed
                          </Badge>
                        )}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      className="gap-2"
                      onClick={() => handleAttendanceAction(member)}
                      disabled={isCompleted || isActing}
                    >
                      {isActing ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : isCompleted ? (
                        <CheckCircle2 className="size-4" />
                      ) : isCheckedIn ? (
                        <CalendarX className="size-4" />
                      ) : (
                        <CalendarCheck className="size-4" />
                      )}
                      {buttonLabel}
                    </Button>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Today's Attendance</CardTitle>
            <CardDescription className="mt-0.5">
              Total check-ins for the day
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="rounded-lg border bg-muted/40 p-4">
              <p className="text-sm text-muted-foreground">Today's total attendance</p>
              <p className="mt-2 text-3xl font-semibold text-foreground">
                {attendanceHistory.length}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-foreground">Attendance history for today</p>
              {attendanceHistory.length === 0 ? (
                <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                  No attendance records yet.
                </div>
              ) : (
                attendanceHistory.map((record) => {
                  const isCompleted = !!record.checked_out_at;
                  return (
                    <div key={record.id} className="rounded-lg border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-medium text-foreground">{record.full_name}</p>
                          <p className="text-sm text-muted-foreground">
                            {formatMembershipPlan(record.membership_plan)}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <p className="text-sm text-muted-foreground">
                            {formatDisplayDateTime(record.checked_in_at)}
                          </p>
                          {isCompleted && (
                            <Badge
                              variant="secondary"
                              className="border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400"
                            >
                              Out {formatDisplayDateTime(record.checked_out_at as string)}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
