import {
  Users,
  CreditCard,
  CalendarCheck,
  UserPlus,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

export default function ReceptionistDashboard() {
  const { profile } = useAuth();

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title={`Welcome, ${profile?.full_name?.split(" ")[0] ?? "there"}`}
        description="Manage front desk operations for today."
        action={
          <Button size="sm" className="gap-2">
            <UserPlus className="size-3.5" />
            Add Member
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Today's Check-ins"
          value="73"
          description="Members checked in"
          icon={<CalendarCheck className="size-4" />}
          trend={{ value: 5, label: "vs yesterday" }}
        />
        <StatCard
          title="Active Members"
          value="248"
          description="Valid memberships"
          icon={<Users className="size-4" />}
        />
        <StatCard
          title="Pending Payments"
          value="7"
          description="Require attention"
          icon={<CreditCard className="size-4" />}
          trend={{ value: -2, label: "vs yesterday" }}
        />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Quick Actions</CardTitle>
          <CardDescription>Common front desk tasks</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: "Check In Member", icon: CalendarCheck },
            { label: "Register Member", icon: UserPlus },
            { label: "Process Payment", icon: CreditCard },
            { label: "View Members", icon: Users },
          ].map(({ label, icon: Icon }) => (
            <Button
              key={label}
              variant="outline"
              className="h-auto flex-col gap-1.5 py-4 text-xs"
            >
              <Icon className="size-5 text-primary" />
              {label}
            </Button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
