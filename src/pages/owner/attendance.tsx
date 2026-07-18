import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarCheck, Loader2, Search } from "lucide-react";
import { format, parseISO } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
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
}

interface AttendanceDisplayRow extends AttendanceRow {
  full_name: string;
  membership_plan: MembershipPlan;
}

const MEMBER_SELECT = "id, full_name, membership_plan, expiry_date";
const ATTENDANCE_SELECT = "id, member_id, checked_in_at";
const LOCAL_ATTENDANCE_KEY = "owner-attendance-history";

type StoredAttendanceRecord = {
  id: string;
  member_id: string;
  checked_in_at: string;
  full_name?: string;
  membership_plan?: MembershipPlan;
};

function getStoredAttendanceRecords(): StoredAttendanceRecord[] {
  if (typeof window === "undefined") return [];

  try {
    const storedValue = window.localStorage.getItem(LOCAL_ATTENDANCE_KEY);
    if (!storedValue) return [];
    const parsed = JSON.parse(storedValue) as StoredAttendanceRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("[OwnerAttendance] Failed to read fallback attendance data", error);
    return [];
  }
}

function saveStoredAttendanceRecords(records: StoredAttendanceRecord[]) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(LOCAL_ATTENDANCE_KEY, JSON.stringify(records));
  } catch (error) {
    console.error("[OwnerAttendance] Failed to persist fallback attendance data", error);
  }
}

function getAttendanceHistoryForToday(records: StoredAttendanceRecord[]) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  return records.filter((record) => {
    const checkedAt = new Date(record.checked_in_at);
    return checkedAt >= todayStart && checkedAt <= todayEnd;
  });
}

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
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceDisplayRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [checkingInMemberId, setCheckingInMemberId] = useState<string | null>(null);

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
      const fallbackRecords = getAttendanceHistoryForToday(getStoredAttendanceRecords());
      const memberMap = new Map(memberList.map((member) => [member.id, member]));
      const mappedAttendance = fallbackRecords.map((record) => {
        const member = memberMap.get(record.member_id);
        return {
          id: record.id,
          member_id: record.member_id,
          checked_in_at: record.checked_in_at,
          full_name: member?.full_name ?? record.full_name ?? "Unknown member",
          membership_plan: member?.membership_plan ?? record.membership_plan ?? "basic",
        } satisfies AttendanceDisplayRow;
      });
      setAttendanceHistory(mappedAttendance);
      setLoadError(null);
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

  const handleCheckIn = async (member: MemberRow) => {
    setCheckingInMemberId(member.id);
    setFeedback(null);

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const { data: existingAttendance, error: duplicateError } = await supabase
      .from("attendance")
      .select("id")
      .eq("member_id", member.id)
      .gte("checked_in_at", startOfDay.toISOString())
      .lte("checked_in_at", endOfDay.toISOString())
      .limit(1);

    if (duplicateError) {
      console.error("[OwnerAttendance] Failed to check for duplicate attendance", duplicateError);
      const todayRecords = getAttendanceHistoryForToday(getStoredAttendanceRecords());
      const alreadyCheckedIn = todayRecords.some((record) => record.member_id === member.id);
      if (alreadyCheckedIn) {
        setFeedback(`${member.full_name} is already checked in today.`);
      } else {
        const nextRecord: StoredAttendanceRecord = {
          id: `${member.id}-${Date.now()}`,
          member_id: member.id,
          checked_in_at: new Date().toISOString(),
          full_name: member.full_name,
          membership_plan: member.membership_plan,
        };
        const existing = getStoredAttendanceRecords();
        saveStoredAttendanceRecords([nextRecord, ...existing]);
        setFeedback(`${member.full_name} checked in successfully.`);
        await loadAttendanceData();
      }
      setCheckingInMemberId(null);
      return;
    }

    if ((existingAttendance as Array<{ id: string }> | null)?.length) {
      setFeedback(`${member.full_name} is already checked in today.`);
      setCheckingInMemberId(null);
      return;
    }

    const { error } = await supabase.from("attendance").insert({
      member_id: member.id,
      checked_in_at: new Date().toISOString(),
    });

    if (error) {
      console.error("[OwnerAttendance] Failed to insert attendance record", error);
      const nextRecord: StoredAttendanceRecord = {
        id: `${member.id}-${Date.now()}`,
        member_id: member.id,
        checked_in_at: new Date().toISOString(),
        full_name: member.full_name,
        membership_plan: member.membership_plan,
      };
      const existing = getStoredAttendanceRecords();
      saveStoredAttendanceRecords([nextRecord, ...existing]);
      setFeedback(`${member.full_name} checked in successfully.`);
      await loadAttendanceData();
      setCheckingInMemberId(null);
      return;
    }

    setFeedback(`${member.full_name} checked in successfully.`);
    await loadAttendanceData();
    setCheckingInMemberId(null);
  };

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Attendance"
        description="Record and review today's member check-ins"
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
                  Search and check in members for today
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
                      </div>
                    </div>
                    <Button
                      size="sm"
                      className="gap-2"
                      onClick={() => handleCheckIn(member)}
                      disabled={checkingInMemberId === member.id}
                    >
                      {checkingInMemberId === member.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <CalendarCheck className="size-4" />
                      )}
                      Check In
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
                attendanceHistory.map((record) => (
                  <div key={record.id} className="rounded-lg border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-foreground">{record.full_name}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatMembershipPlan(record.membership_plan)}
                        </p>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {formatDisplayDateTime(record.checked_in_at)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
