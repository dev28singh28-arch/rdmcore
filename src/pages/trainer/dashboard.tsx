import { Dumbbell, Users, ClipboardList, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

export default function TrainerDashboard() {
  const { profile } = useAuth();

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title={`Hey, ${profile?.full_name?.split(" ")[0] ?? "Coach"}`}
        description="Your coaching overview for today."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Assigned Members"
          value="16"
          description="Under your coaching"
          icon={<Users className="size-4" />}
        />
        <StatCard
          title="Active Workout Plans"
          value="14"
          description="Currently running"
          icon={<Dumbbell className="size-4" />}
        />
        <StatCard
          title="Progress Notes"
          value="32"
          description="Notes logged this month"
          icon={<ClipboardList className="size-4" />}
          trend={{ value: 15, label: "vs last month" }}
        />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Quick Actions</CardTitle>
          <CardDescription>Manage your coaching tasks</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: "View Members", icon: Users },
            { label: "Create Plan", icon: Dumbbell },
            { label: "Log Progress", icon: ClipboardList },
            { label: "Track Results", icon: TrendingUp },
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
