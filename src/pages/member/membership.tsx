import { useEffect, useState } from "react";
import { BadgeCheck, CalendarCheck, CalendarClock, CalendarX, IdCard, Loader as Loader2, ShieldCheck } from "lucide-react";
import { format, parseISO, differenceInCalendarDays } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

interface MemberRecord {
  id: string;
  membership_plan: string;
  joining_date: string;
  expiry_date: string;
  status: string | null;
}

function formatDate(date: string | null | undefined): string {
  if (!date) return "—";
  try {
    return format(parseISO(date), "MMM d, yyyy");
  } catch {
    return date;
  }
}

export default function MemberMembership() {
  const { session } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [member, setMember] = useState<MemberRecord | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!session?.user?.id) return;
      setLoading(true);
      setError(null);
      try {
        const { data, error: err } = await supabase
          .from("members")
          .select("id, membership_plan, joining_date, expiry_date, status")
          .eq("user_id", session.user.id)
          .maybeSingle();

        if (err) throw err;
        if (cancelled) return;
        setMember((data as MemberRecord | null) ?? null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load membership details.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiryDate = member?.expiry_date ? parseISO(member.expiry_date) : null;
  const daysRemaining =
    expiryDate && !isNaN(expiryDate.getTime())
      ? differenceInCalendarDays(expiryDate, today)
      : null;

  const isExpired = daysRemaining !== null && daysRemaining < 0;
  const isExpiringSoon =
    daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 7;

  const statusLabel = !member
    ? "—"
    : isExpired
    ? "Expired"
    : isExpiringSoon
    ? "Expiring Soon"
    : "Active";

  const statusTone: "active" | "soon" | "expired" = isExpired
    ? "expired"
    : isExpiringSoon
    ? "soon"
    : "active";

  const statusBadgeClass = {
    active: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
    soon: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400",
    expired: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-400",
  }[statusTone];

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Membership"
        description="Your current membership plan and status"
      />

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-10 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : !member ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No membership record found for your account.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">Membership Status</CardTitle>
                  <CardDescription className="mt-0.5">
                    Your membership is currently {statusLabel.toLowerCase()}
                  </CardDescription>
                </div>
                <Badge
                  variant="outline"
                  className={cn("w-fit capitalize", statusBadgeClass)}
                >
                  {statusLabel}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {isExpired ? (
                <p className="text-sm text-rose-600 dark:text-rose-400">
                  Your membership expired on {formatDate(member.expiry_date)}.
                </p>
              ) : isExpiringSoon ? (
                <p className="text-sm text-amber-600 dark:text-amber-400">
                  Your membership expires in {daysRemaining} day
                  {daysRemaining === 1 ? "" : "s"}. Please contact the front desk
                  to renew.
                </p>
              ) : (
                <p className="text-sm text-emerald-600 dark:text-emerald-400">
                  Your membership is active and valid until{" "}
                  {formatDate(member.expiry_date)}.
                </p>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              title="Membership Plan"
              value={loading ? "—" : (member.membership_plan ?? "—")}
              description="Your current plan"
              icon={<BadgeCheck className="size-4" />}
              loading={loading}
            />
            <StatCard
              title="Membership Status"
              value={loading ? "—" : statusLabel}
              description={isExpired ? "Plan has expired" : "Plan is active"}
              icon={<ShieldCheck className="size-4" />}
              loading={loading}
            />
            <StatCard
              title="Membership ID"
              value={loading ? "—" : member.id.slice(0, 8).toUpperCase()}
              description="Your member identifier"
              icon={<IdCard className="size-4" />}
              loading={loading}
            />
            <StatCard
              title="Join Date"
              value={loading ? "—" : formatDate(member.joining_date)}
              description="When you joined"
              icon={<CalendarCheck className="size-4" />}
              loading={loading}
            />
            <StatCard
              title="Expiry Date"
              value={loading ? "—" : formatDate(member.expiry_date)}
              description={isExpired ? "Expired" : "Plan valid until"}
              icon={<CalendarClock className="size-4" />}
              loading={loading}
            />
            <StatCard
              title="Days Remaining"
              value={loading ? "—" : isExpired ? 0 : daysRemaining ?? "—"}
              description={
                isExpired
                  ? "Membership expired"
                  : isExpiringSoon
                  ? "Expiring soon"
                  : "Days until expiry"
              }
              icon={<CalendarX className="size-4" />}
              loading={loading}
            />
          </div>
        </>
      )}
    </div>
  );
}
