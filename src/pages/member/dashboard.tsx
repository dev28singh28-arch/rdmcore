import { BadgeCheck, Dumbbell, CalendarCheck, QrCode } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/lib/auth-context";

export default function MemberDashboard() {
  const { profile } = useAuth();

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title={`Hello, ${profile?.full_name?.split(" ")[0] ?? "there"}`}
        description="Track your fitness journey."
        action={
          <Button size="sm" variant="outline" className="gap-2">
            <QrCode className="size-3.5" />
            My QR Code
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Membership"
          value="Active"
          description="Premium Plan · Expires Aug 2025"
          icon={<BadgeCheck className="size-4" />}
        />
        <StatCard
          title="This Month's Visits"
          value="14"
          description="Gym check-ins"
          icon={<CalendarCheck className="size-4" />}
          trend={{ value: 16, label: "vs last month" }}
        />
        <StatCard
          title="Workout Streak"
          value="6 days"
          description="Keep it up!"
          icon={<Dumbbell className="size-4" />}
          trend={{ value: 50, label: "vs last week" }}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Membership card */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">My Membership</CardTitle>
              <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-transparent text-xs">
                Active
              </Badge>
            </div>
            <CardDescription>Premium Monthly Plan</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Plan period</span>
                <span className="font-medium text-foreground">Jul 1 – Aug 1, 2025</span>
              </div>
              <Progress value={48} className="h-1.5" />
              <p className="mt-1 text-xs text-muted-foreground">16 days remaining</p>
            </div>
            <Button variant="outline" size="sm" className="w-fit">
              Renew Plan
            </Button>
          </CardContent>
        </Card>

        {/* Today's workout */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Today's Workout</CardTitle>
            <CardDescription>Upper Body Strength</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {["Bench Press 4×8", "Pull-ups 3×10", "Shoulder Press 3×12", "Tricep Dips 3×15"].map((ex) => (
              <div key={ex} className="flex items-center gap-2 text-sm">
                <div className="size-1.5 rounded-full bg-primary" />
                <span className="text-foreground">{ex}</span>
              </div>
            ))}
            <Button size="sm" className="mt-2 w-fit gap-2">
              <Dumbbell className="size-3.5" />
              View Full Plan
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
