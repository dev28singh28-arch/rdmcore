import {
  Users,
  CreditCard,
  CalendarCheck,
  TrendingUp,
  UserCog,
  Activity,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/lib/auth-context";

const STAT_DATA = [
  {
    title: "Total Members",
    value: "248",
    description: "Active gym members",
    icon: <Users className="size-4" />,
    trend: { value: 12, label: "vs last month" },
  },
  {
    title: "Monthly Revenue",
    value: "$18,420",
    description: "Collected this month",
    icon: <CreditCard className="size-4" />,
    trend: { value: 8.2, label: "vs last month" },
  },
  {
    title: "Today's Attendance",
    value: "73",
    description: "Check-ins today",
    icon: <CalendarCheck className="size-4" />,
    trend: { value: -3.1, label: "vs yesterday" },
  },
  {
    title: "Active Staff",
    value: "12",
    description: "Trainers & receptionists",
    icon: <UserCog className="size-4" />,
    trend: { value: 0, label: "no change" },
  },
];

const RECENT_ACTIVITY = [
  { type: "join", name: "Emma Wilson", time: "2 min ago", badge: "New Member" },
  { type: "payment", name: "James Carter", time: "15 min ago", badge: "Payment" },
  { type: "checkin", name: "Sofia Martinez", time: "32 min ago", badge: "Check-in" },
  { type: "plan", name: "Noah Thompson", time: "1 hr ago", badge: "Plan Upgrade" },
  { type: "join", name: "Aisha Kumar", time: "2 hr ago", badge: "New Member" },
];

const BADGE_COLORS: Record<string, string> = {
  "New Member": "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  "Payment": "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  "Check-in": "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  "Plan Upgrade": "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
};

export default function OwnerDashboard() {
  const { profile } = useAuth();

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title={`Good morning, ${profile?.full_name?.split(" ")[0] ?? "there"}`}
        description="Here's what's happening at Fitness Hub today."
        action={
          <Button size="sm" className="gap-2">
            <Activity className="size-3.5" />
            View Reports
          </Button>
        }
      />

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAT_DATA.map((stat) => (
          <StatCard key={stat.title} {...stat} />
        ))}
      </div>

      {/* Content Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Recent Activity */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Recent Activity</CardTitle>
                <CardDescription className="mt-0.5">
                  Latest updates across all operations
                </CardDescription>
              </div>
              <Button variant="ghost" size="sm" className="text-xs text-primary">
                View all
              </Button>
            </div>
          </CardHeader>
          <CardContent className="px-0">
            <div className="flex flex-col">
              {RECENT_ACTIVITY.map((item, i) => (
                <div key={i}>
                  <div className="flex items-center justify-between px-6 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex size-8 items-center justify-center rounded-full bg-muted">
                        <Users className="size-3.5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {item.name}
                        </p>
                        <p className="text-xs text-muted-foreground">{item.time}</p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${BADGE_COLORS[item.badge] ?? ""}`}
                    >
                      {item.badge}
                    </span>
                  </div>
                  {i < RECENT_ACTIVITY.length - 1 && (
                    <Separator className="mx-6 w-auto" />
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Quick Actions</CardTitle>
            <CardDescription className="mt-0.5">Common tasks</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {[
              { label: "Add New Member", icon: Users },
              { label: "Record Payment", icon: CreditCard },
              { label: "Mark Attendance", icon: CalendarCheck },
              { label: "Generate Report", icon: TrendingUp },
            ].map(({ label, icon: Icon }) => (
              <Button
                key={label}
                variant="outline"
                className="w-full justify-start gap-2 text-sm"
              >
                <Icon className="size-4 text-primary" />
                {label}
              </Button>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
