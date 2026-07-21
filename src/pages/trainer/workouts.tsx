import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

interface WorkoutPlanRow {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

interface WorkoutForm {
  name: string;
  description: string;
}

type FormErrors = Partial<Record<keyof WorkoutForm, string>>;

const EMPTY_FORM: WorkoutForm = { name: "", description: "" };

interface ExerciseRow {
  id: string;
  workout_plan_id: string;
  exercise_name: string;
  sets: number | null;
  reps: string | null;
  duration: string | null;
  rest_time: string | null;
  notes: string | null;
  exercise_order: number;
}

interface ExerciseForm {
  exerciseName: string;
  sets: string;
  reps: string;
  duration: string;
  restTime: string;
  notes: string;
}

type ExerciseErrors = Partial<Record<keyof ExerciseForm, string>>;

const EMPTY_EXERCISE_FORM: ExerciseForm = {
  exerciseName: "",
  sets: "",
  reps: "",
  duration: "",
  restTime: "",
  notes: "",
};

function validateForm(form: WorkoutForm): FormErrors {
  const errors: FormErrors = {};
  if (!form.name.trim()) errors.name = "Plan name is required.";
  return errors;
}

function validateExerciseForm(form: ExerciseForm): ExerciseErrors {
  const errors: ExerciseErrors = {};
  if (!form.exerciseName.trim()) errors.exerciseName = "Exercise name is required.";
  if (form.sets.trim()) {
    const sets = Number(form.sets);
    if (!Number.isInteger(sets) || sets <= 0) errors.sets = "Enter a positive whole number.";
  }
  return errors;
}

export default function TrainerWorkouts() {
  const { session } = useAuth();
  const trainerId = session?.user?.id ?? null;

  const [plans, setPlans] = useState<WorkoutPlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [planToDelete, setPlanToDelete] = useState<WorkoutPlanRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [form, setForm] = useState<WorkoutForm>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingPlan, setDeletingPlan] = useState(false);

  // Exercise management state
  const [exercisesDialogOpen, setExercisesDialogOpen] = useState(false);
  const [exercisesPlan, setExercisesPlan] = useState<WorkoutPlanRow | null>(null);
  const [exercises, setExercises] = useState<ExerciseRow[]>([]);
  const [exercisesLoading, setExercisesLoading] = useState(false);
  const [exercisesError, setExercisesError] = useState<string | null>(null);
  const [exerciseDialogOpen, setExerciseDialogOpen] = useState(false);
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [exerciseForm, setExerciseForm] = useState<ExerciseForm>(EMPTY_EXERCISE_FORM);
  const [exerciseFormErrors, setExerciseFormErrors] = useState<ExerciseErrors>({});
  const [exerciseSubmitError, setExerciseSubmitError] = useState<string | null>(null);
  const [exerciseSaving, setExerciseSaving] = useState(false);
  const [deleteExerciseDialogOpen, setDeleteExerciseDialogOpen] = useState(false);
  const [exerciseToDelete, setExerciseToDelete] = useState<ExerciseRow | null>(null);
  const [deletingExercise, setDeletingExercise] = useState(false);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const { data, error } = await supabase
      .from("workout_plans")
      .select("id, name, description, created_at")
      .order("name", { ascending: true });

    if (error) {
      console.error("[TrainerWorkouts] Failed to load plans", error);
      setPlans([]);
      setLoadError("Unable to load workout plans right now.");
      setLoading(false);
      return;
    }

    setPlans((data as WorkoutPlanRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const filteredPlans = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return plans;
    return plans.filter((plan) => {
      const haystack = [plan.name, plan.description ?? ""].join(" ").toLowerCase();
      return haystack.includes(query);
    });
  }, [plans, searchQuery]);

  const loadExercises = useCallback(async (planId: string) => {
    setExercisesLoading(true);
    setExercisesError(null);

    const { data, error } = await supabase
      .from("workout_plan_exercises")
      .select("id, workout_plan_id, exercise_name, sets, reps, duration, rest_time, notes, exercise_order")
      .eq("workout_plan_id", planId)
      .order("exercise_order", { ascending: true });

    setExercisesLoading(false);

    if (error) {
      console.error("[TrainerWorkouts] Failed to load exercises", error);
      setExercises([]);
      setExercisesError("Unable to load exercises right now.");
      return;
    }

    setExercises((data as ExerciseRow[]) ?? []);
  }, []);

  const handleOpenDialog = () => {
    setForm({ ...EMPTY_FORM });
    setEditingPlanId(null);
    setFormErrors({});
    setSubmitError(null);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingPlanId(null);
    setForm({ ...EMPTY_FORM });
    setFormErrors({});
    setSubmitError(null);
  };

  const handleOpenEditDialog = (plan: WorkoutPlanRow) => {
    setEditingPlanId(plan.id);
    setForm({ name: plan.name, description: plan.description ?? "" });
    setFormErrors({});
    setSubmitError(null);
    setDialogOpen(true);
  };

  const handleDeleteClick = (plan: WorkoutPlanRow) => {
    setPlanToDelete(plan);
    setDeleteError(null);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!planToDelete) return;
    setDeletingPlan(true);
    setDeleteError(null);

    const { error } = await supabase.from("workout_plans").delete().eq("id", planToDelete.id);

    setDeletingPlan(false);

    if (error) {
      console.error("[TrainerWorkouts] Failed to delete plan", error);
      setDeleteError("Unable to delete the plan right now.");
      return;
    }

    setDeleteDialogOpen(false);
    setPlanToDelete(null);
    await loadPlans();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const errors = validateForm(form);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    if (!trainerId) {
      setSubmitError("Your session has expired. Please sign in again.");
      return;
    }

    setSaving(true);
    setSubmitError(null);

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
    };

    let result;
    if (editingPlanId) {
      result = await supabase
        .from("workout_plans")
        .update(payload)
        .eq("id", editingPlanId)
        .select()
        .maybeSingle();
    } else {
      result = await supabase
        .from("workout_plans")
        .insert({ ...payload, trainer_id: trainerId })
        .select()
        .maybeSingle();
    }

    setSaving(false);

    if (result.error) {
      console.error("[TrainerWorkouts] Failed to save plan", result.error);
      setSubmitError("Unable to save the plan right now.");
      return;
    }

    handleCloseDialog();
    await loadPlans();
  };

  // Exercise management handlers
  const handleOpenExercisesDialog = (plan: WorkoutPlanRow) => {
    setExercisesPlan(plan);
    setExercises([]);
    setExercisesError(null);
    setExercisesDialogOpen(true);
    void loadExercises(plan.id);
  };

  const handleCloseExercisesDialog = () => {
    setExercisesDialogOpen(false);
    setExercisesPlan(null);
    setExercises([]);
    setExercisesError(null);
  };

  const handleOpenExerciseDialog = () => {
    setExerciseForm({ ...EMPTY_EXERCISE_FORM });
    setEditingExerciseId(null);
    setExerciseFormErrors({});
    setExerciseSubmitError(null);
    setExerciseDialogOpen(true);
  };

  const handleCloseExerciseDialog = () => {
    setExerciseDialogOpen(false);
    setEditingExerciseId(null);
    setExerciseForm({ ...EMPTY_EXERCISE_FORM });
    setExerciseFormErrors({});
    setExerciseSubmitError(null);
  };

  const handleOpenEditExerciseDialog = (exercise: ExerciseRow) => {
    setEditingExerciseId(exercise.id);
    setExerciseForm({
      exerciseName: exercise.exercise_name,
      sets: exercise.sets != null ? String(exercise.sets) : "",
      reps: exercise.reps ?? "",
      duration: exercise.duration ?? "",
      restTime: exercise.rest_time ?? "",
      notes: exercise.notes ?? "",
    });
    setExerciseFormErrors({});
    setExerciseSubmitError(null);
    setExerciseDialogOpen(true);
  };

  const handleExerciseSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!exercisesPlan) return;

    const errors = validateExerciseForm(exerciseForm);
    setExerciseFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setExerciseSaving(true);
    setExerciseSubmitError(null);

    const payload = {
      workout_plan_id: exercisesPlan.id,
      exercise_name: exerciseForm.exerciseName.trim(),
      sets: exerciseForm.sets.trim() ? Number(exerciseForm.sets) : null,
      reps: exerciseForm.reps.trim() || null,
      duration: exerciseForm.duration.trim() || null,
      rest_time: exerciseForm.restTime.trim() || null,
      notes: exerciseForm.notes.trim() || null,
    };

    let result;
    if (editingExerciseId) {
      result = await supabase
        .from("workout_plan_exercises")
        .update({
          exercise_name: payload.exercise_name,
          sets: payload.sets,
          reps: payload.reps,
          duration: payload.duration,
          rest_time: payload.rest_time,
          notes: payload.notes,
        })
        .eq("id", editingExerciseId)
        .select()
        .maybeSingle();
    } else {
      const nextOrder = exercises.length > 0
        ? Math.max(...exercises.map((e) => e.exercise_order)) + 1
        : 0;
      result = await supabase
        .from("workout_plan_exercises")
        .insert({ ...payload, exercise_order: nextOrder })
        .select()
        .maybeSingle();
    }

    setExerciseSaving(false);

    if (result.error) {
      console.error("[TrainerWorkouts] Failed to save exercise", result.error);
      setExerciseSubmitError("Unable to save the exercise right now.");
      return;
    }

    handleCloseExerciseDialog();
    await loadExercises(exercisesPlan.id);
  };

  const handleDeleteExerciseClick = (exercise: ExerciseRow) => {
    setExerciseToDelete(exercise);
    setDeleteExerciseDialogOpen(true);
  };

  const handleDeleteExerciseConfirm = async () => {
    if (!exerciseToDelete || !exercisesPlan) return;
    setDeletingExercise(true);

    const { error } = await supabase
      .from("workout_plan_exercises")
      .delete()
      .eq("id", exerciseToDelete.id);

    setDeletingExercise(false);

    if (error) {
      console.error("[TrainerWorkouts] Failed to delete exercise", error);
      return;
    }

    setDeleteExerciseDialogOpen(false);
    setExerciseToDelete(null);
    await loadExercises(exercisesPlan.id);
  };

  const handleReorder = async (exercise: ExerciseRow, direction: "up" | "down") => {
    if (!exercisesPlan) return;
    const sorted = [...exercises].sort((a, b) => a.exercise_order - b.exercise_order);
    const index = sorted.findIndex((e) => e.id === exercise.id);
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || swapIndex < 0 || swapIndex >= sorted.length) return;

    const a = sorted[index];
    const b = sorted[swapIndex];
    setReorderingId(exercise.id);

    const updates = await Promise.all([
      supabase
        .from("workout_plan_exercises")
        .update({ exercise_order: b.exercise_order })
        .eq("id", a.id),
      supabase
        .from("workout_plan_exercises")
        .update({ exercise_order: a.exercise_order })
        .eq("id", b.id),
    ]);

    setReorderingId(null);

    if (updates.some((u) => u.error)) {
      console.error("[TrainerWorkouts] Failed to reorder exercise", updates);
      return;
    }

    await loadExercises(exercisesPlan.id);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Workout Plans"
        description="Create and manage your personalised workout programs."
        action={
          <Button onClick={handleOpenDialog}>
            <Plus className="mr-2 size-4" />
            Add Plan
          </Button>
        }
      />

      <Card className="border-none shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search plans"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {loading ? (
            <div className="mt-6 flex items-center justify-center rounded-lg border border-dashed border-muted-foreground/20 p-10 text-sm text-muted-foreground">
              <Spinner className="mr-2 size-4" />
              Loading plans...
            </div>
          ) : loadError ? (
            <div className="mt-6 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
              {loadError}
            </div>
          ) : filteredPlans.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-muted-foreground/20 p-10 text-center text-sm text-muted-foreground">
              No workout plans found. Start by adding a new plan.
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPlans.map((plan) => (
                    <TableRow key={plan.id}>
                      <TableCell className="font-medium">{plan.name}</TableCell>
                      <TableCell className="max-w-md truncate text-muted-foreground">
                        {plan.description || "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-muted-foreground">
                              <MoreHorizontal className="size-4" />
                              <span className="sr-only">Open plan actions</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onSelect={() => handleOpenExercisesDialog(plan)}>
                              <Plus className="size-4" />
                              Manage Exercises
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => handleOpenEditDialog(plan)}>
                              <Pencil className="size-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => handleDeleteClick(plan)}
                            >
                              <Trash2 className="size-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingPlanId ? "Edit Plan" : "Add Plan"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Plan Name</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="e.g. Full Body Strength"
              />
              {formErrors.name ? <p className="text-sm text-destructive">{formErrors.name}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({ ...current, description: event.target.value }))
                }
                placeholder="Describe the workout plan"
                rows={4}
              />
            </div>
            {submitError ? <p className="text-sm text-destructive">{submitError}</p> : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                {editingPlanId ? "Save Changes" : "Create Plan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

     <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete plan?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove {planToDelete?.name ?? "this plan"} and all its exercises.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPlanToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} disabled={deletingPlan}>
              {deletingPlan ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
          {deleteError ? <p className="text-sm text-destructive">{deleteError}</p> : null}
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={exercisesDialogOpen} onOpenChange={(open) => {
        if (!open) handleCloseExercisesDialog();
      }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Exercises — {exercisesPlan?.name ?? ""}</DialogTitle>
          </DialogHeader>

          <div className="flex justify-end">
            <Button onClick={handleOpenExerciseDialog} size="sm">
              <Plus className="mr-2 size-4" />
              Add Exercise
            </Button>
          </div>

          {exercisesLoading ? (
            <div className="flex items-center justify-center rounded-lg border border-dashed border-muted-foreground/20 p-8 text-sm text-muted-foreground">
              <Spinner className="mr-2 size-4" />
              Loading exercises...
            </div>
          ) : exercisesError ? (
            <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
              {exercisesError}
            </div>
          ) : exercises.length === 0 ? (
            <div className="rounded-lg border border-dashed border-muted-foreground/20 p-8 text-center text-sm text-muted-foreground">
              No exercises yet. Add the first exercise to this plan.
            </div>
          ) : (
            <div className="max-h-[50vh] overflow-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[60px]">Order</TableHead>
                    <TableHead>Exercise</TableHead>
                    <TableHead className="hidden sm:table-cell">Sets</TableHead>
                    <TableHead className="hidden sm:table-cell">Reps</TableHead>
                    <TableHead className="hidden md:table-cell">Duration</TableHead>
                    <TableHead className="hidden md:table-cell">Rest</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {exercises.map((exercise, index) => (
                    <TableRow key={exercise.id}>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            disabled={index === 0 || reorderingId === exercise.id}
                            onClick={() => handleReorder(exercise, "up")}
                          >
                            <ArrowUp className="size-3.5" />
                            <span className="sr-only">Move up</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            disabled={index === exercises.length - 1 || reorderingId === exercise.id}
                            onClick={() => handleReorder(exercise, "down")}
                          >
                            <ArrowDown className="size-3.5" />
                            <span className="sr-only">Move down</span>
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{exercise.exercise_name}</p>
                          {exercise.notes ? (
                            <p className="truncate text-xs text-muted-foreground">{exercise.notes}</p>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground sm:table-cell">
                        {exercise.sets ?? "—"}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground sm:table-cell">
                        {exercise.reps ?? "—"}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {exercise.duration ?? "—"}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {exercise.rest_time ?? "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 text-muted-foreground"
                            onClick={() => handleOpenEditExerciseDialog(exercise)}
                          >
                            <Pencil className="size-3.5" />
                            <span className="sr-only">Edit exercise</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 text-muted-foreground"
                            onClick={() => handleDeleteExerciseClick(exercise)}
                          >
                            <Trash2 className="size-3.5" />
                            <span className="sr-only">Delete exercise</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleCloseExercisesDialog}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={exerciseDialogOpen} onOpenChange={setExerciseDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingExerciseId ? "Edit Exercise" : "Add Exercise"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleExerciseSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="exerciseName">Exercise Name</Label>
              <Input
                id="exerciseName"
                value={exerciseForm.exerciseName}
                onChange={(event) =>
                  setExerciseForm((current) => ({ ...current, exerciseName: event.target.value }))
                }
                placeholder="e.g. Barbell Squat"
              />
              {exerciseFormErrors.exerciseName ? (
                <p className="text-sm text-destructive">{exerciseFormErrors.exerciseName}</p>
              ) : null}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sets">Sets</Label>
                <Input
                  id="sets"
                  type="number"
                  min="1"
                  value={exerciseForm.sets}
                  onChange={(event) =>
                    setExerciseForm((current) => ({ ...current, sets: event.target.value }))
                  }
                  placeholder="e.g. 4"
                />
                {exerciseFormErrors.sets ? (
                  <p className="text-sm text-destructive">{exerciseFormErrors.sets}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="reps">Reps</Label>
                <Input
                  id="reps"
                  value={exerciseForm.reps}
                  onChange={(event) =>
                    setExerciseForm((current) => ({ ...current, reps: event.target.value }))
                  }
                  placeholder="e.g. 8-12"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration">Duration</Label>
                <Input
                  id="duration"
                  value={exerciseForm.duration}
                  onChange={(event) =>
                    setExerciseForm((current) => ({ ...current, duration: event.target.value }))
                  }
                  placeholder="e.g. 30s"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="restTime">Rest Time</Label>
                <Input
                  id="restTime"
                  value={exerciseForm.restTime}
                  onChange={(event) =>
                    setExerciseForm((current) => ({ ...current, restTime: event.target.value }))
                  }
                  placeholder="e.g. 60s"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={exerciseForm.notes}
                onChange={(event) =>
                  setExerciseForm((current) => ({ ...current, notes: event.target.value }))
                }
                placeholder="Form cues, tempo, coaching notes"
                rows={3}
              />
            </div>
            {exerciseSubmitError ? (
              <p className="text-sm text-destructive">{exerciseSubmitError}</p>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseExerciseDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={exerciseSaving}>
                {exerciseSaving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                {editingExerciseId ? "Save Changes" : "Add Exercise"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteExerciseDialogOpen} onOpenChange={setDeleteExerciseDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete exercise?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove {exerciseToDelete?.exercise_name ?? "this exercise"}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setExerciseToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteExerciseConfirm} disabled={deletingExercise}>
              {deletingExercise ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
