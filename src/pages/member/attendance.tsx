import { useCallback, useEffect, useState } from "react";
import { CalendarCheck, CalendarCheck2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth-context";

interface AttendanceRow {
  id: string;
  checked_in_at: string;
}

function formatDisplayDateTime(date: string): string {
  try {
    return format(parseISO(date), "MMM d, yyyy, h:mm a");
  } catch {
    return date;
  }
}

export default function MemberAttendance() {
  const { session } = useAuth();
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAttendance = useCallback(async () => {
    if (!session?.user?.id) return;
    setLoading(true);
    setLoadError(null);

    const { data: memberRow, error: memberError } = await supabase
      .from("members")
      .select("id")
      .eq("user_id", session.user.id)
      .maybeSingle();

    if (memberError) {
      console.error("[MemberAttendance] Failed to load member", memberError);
      setAttendance([]);
      setLoadError("Unable to load your attendance right now.");
      setLoading(false);
      return;
    }

    if (!memberRow) {
      setAttendance([]);
      setLoading(false);
      return;
    }

    const { data: attendanceData, error: attendanceError } = await supabase
      .from("attendance")
      .select("id, checked_in_at")
      .eq("member_id", memberRow.id)
      .order("checked_in_at", { ascending: false });

    if (attendanceError) {
      console.error("[MemberAttendance] Failed to load attendance", attendanceError);
      setAttendance([]);
      setLoadError("Unable to load your attendance right now.");
      setLoading(false);
      return;
    }

    setAttendance((attendanceData as AttendanceRow[]) ?? []);
    setLoading(false);
  }, [session?.user?.id]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const totalCheckIns = attendance.length;
  const lastCheckIn = attendance[0]?.checked_in_at ?? null;

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Attendance History"
        description="See all your gym visits and check-in records"
      />

      {loadError && (
        <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
          {loadError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          title="Total Check-ins"
          value={loading ? "—" : totalCheckIns}
          description="All-time gym visits"
          icon={<CalendarCheck2 className="size-4" />}
          loading={loading}
        />
        <StatCard
          title="Last Check-in"
          value={loading ? "—" : lastCheckIn ? formatDisplayDateTime(lastCheckIn) : "—"}
          description="Most recent visit"
          icon={<CalendarCheck className="size-4" />}
          loading={loading}
        />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Attendance History</CardTitle>
            <Badge variant="outline" className="text-xs">
              {totalCheckIns} {totalCheckIns === 1 ? "record" : "records"}
            </Badge>
          </div>
          <CardDescription>Your complete check-in history</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Spinner className="size-5" />
            </div>
          ) : attendance.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No attendance records yet.
            </div>
          ) : (
            attendance.map((record) => (
              <div key={record.id} className="rounded-lg border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-foreground">Check-in</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDisplayDateTime(record.checked_in_at)}
                    </p>
                  </div>
                  <Badge variant="default" className="text-xs">
                    Present
                  </Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
