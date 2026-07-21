import { useEffect, useState } from "react";
import { Dumbbell, Loader as Loader2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

interface WorkoutPlanRow {
  id: string;
  name: string;
  description: string | null;
}

interface ExerciseRow {
  id: string;
  exercise_name: string;
  sets: number | null;
  reps: string | null;
  rest_time: string | null;
  notes: string | null;
  exercise_order: number;
}

export default function MemberWorkout() {
  const { session } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<WorkoutPlanRow | null>(null);
  const [exercises, setExercises] = useState<ExerciseRow[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!session?.user?.id) return;
      setLoading(true);
      setError(null);
      try {
        const { data: memberRow, error: memberError } = await supabase
          .from("members")
          .select("id")
          .eq("user_id", session.user.id)
          .maybeSingle();

        if (memberError) throw memberError;
        if (cancelled) return;

        if (!memberRow) {
          setPlan(null);
          setExercises([]);
          setLoading(false);
          return;
        }

        const { data: assignmentRow, error: assignmentError } = await supabase
          .from("member_workout_assignments")
          .select("workout_plan_id")
          .eq("member_id", memberRow.id)
          .maybeSingle();

        if (assignmentError) throw assignmentError;
        if (cancelled) return;

        if (!assignmentRow) {
          setPlan(null);
          setExercises([]);
          setLoading(false);
          return;
        }

        const { data: planRow, error: planError } = await supabase
          .from("workout_plans")
          .select("id, name, description")
          .eq("id", assignmentRow.workout_plan_id)
          .maybeSingle();

        if (planError) throw planError;
        if (cancelled) return;

        const { data: exerciseRows, error: exercisesError } = await supabase
          .from("workout_plan_exercises")
          .select("id, exercise_name, sets, reps, rest_time, notes, exercise_order")
          .eq("workout_plan_id", assignmentRow.workout_plan_id)
          .order("exercise_order", { ascending: true });

        if (exercisesError) throw exercisesError;
        if (cancelled) return;

        setPlan((planRow as WorkoutPlanRow | null) ?? null);
        setExercises((exerciseRows as ExerciseRow[]) ?? []);
      } catch (err) {
        if (!cancelled) {
          console.error("Workout Error:", err);
          setError(err instanceof Error ? err.message : "Failed to load workout plan.");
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

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Workout Plan"
        description="Your personalised training program assigned by your trainer."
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
      ) : !plan ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No workout assigned. Please contact your trainer to assign a workout plan.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">{plan.name}</CardTitle>
                  {plan.description ? (
                    <CardDescription className="mt-0.5">{plan.description}</CardDescription>
                  ) : null}
                </div>
                <Badge variant="outline" className="w-fit">
                  {exercises.length} {exercises.length === 1 ? "exercise" : "exercises"}
                </Badge>
              </div>
            </CardHeader>
          </Card>

          {exercises.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No exercises added to this workout plan yet.
              </CardContent>
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {exercises.map((exercise, index) => (
                <Card key={exercise.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                          <Dumbbell className="size-4" />
                        </div>
                        <div>
                          <CardTitle className="text-base">
                            {index + 1}. {exercise.exercise_name}
                          </CardTitle>
                          {exercise.notes ? (
                            <CardDescription className="mt-0.5">{exercise.notes}</CardDescription>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-lg border bg-muted/40 p-3 text-center">
                        <p className="text-xs text-muted-foreground">Sets</p>
                        <p className="mt-1 text-sm font-semibold text-foreground">
                          {exercise.sets ?? "—"}
                        </p>
                      </div>
                      <div className="rounded-lg border bg-muted/40 p-3 text-center">
                        <p className="text-xs text-muted-foreground">Reps</p>
                        <p className="mt-1 text-sm font-semibold text-foreground">
                          {exercise.reps ?? "—"}
                        </p>
                      </div>
                      <div className="rounded-lg border bg-muted/40 p-3 text-center">
                        <p className="text-xs text-muted-foreground">Rest</p>
                        <p className="mt-1 text-sm font-semibold text-foreground">
                          {exercise.rest_time ?? "—"}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
