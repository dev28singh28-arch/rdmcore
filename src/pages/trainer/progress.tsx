import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Loader as Loader2, MoveHorizontal as MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

interface MemberRow {
  id: string;
  full_name: string;
}

interface ProgressNoteRow {
  id: string;
  member_id: string;
  trainer_id: string;
  progress_date: string;
  note: string;
  created_at: string;
  updated_at: string;
}

interface NoteForm {
  member_id: string;
  progress_date: string;
  note: string;
}

type FormErrors = Partial<Record<keyof NoteForm, string>>;

const EMPTY_FORM: NoteForm = { member_id: "", progress_date: "", note: "" };

function todayISO(): string {
  const now = new Date();
  const tzOffset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - tzOffset).toISOString().slice(0, 10);
}

function formatDisplayDate(date: string): string {
  try {
    return format(parseISO(date), "MMM d, yyyy");
  } catch {
    return date;
  }
}

function validateForm(form: NoteForm, members: MemberRow[]): FormErrors {
  const errors: FormErrors = {};
  if (!form.member_id) {
    errors.member_id = "Please select a member.";
  } else if (!members.some((m) => m.id === form.member_id)) {
    errors.member_id = "Selected member is not assigned to you.";
  }
  if (!form.progress_date) {
    errors.progress_date = "Progress date is required.";
  }
  if (!form.note.trim()) {
    errors.note = "Note is required.";
  }
  return errors;
}

export default function TrainerProgress() {
  const { session, profile } = useAuth();
  const trainerId = session?.user?.id ?? null;

  const [members, setMembers] = useState<MemberRow[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [membersError, setMembersError] = useState<string | null>(null);

  const [notes, setNotes] = useState<ProgressNoteRow[]>([]);
  const [notesLoading, setNotesLoading] = useState(true);
  const [notesError, setNotesError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [form, setForm] = useState<NoteForm>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState<ProgressNoteRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const memberNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) map.set(m.id, m.full_name);
    return map;
  }, [members]);

  const loadMembers = useCallback(async () => {
    setMembersLoading(true);
    setMembersError(null);

    if (!profile?.email) {
      setMembersError("Trainer profile is missing an email address.");
      setMembers([]);
      setMembersLoading(false);
      return;
    }

    const staffResult = await supabase
      .from("staff")
      .select("id")
      .eq("email", profile.email)
      .maybeSingle();

    if (staffResult.error) {
      setMembersError(staffResult.error.message);
      setMembers([]);
      setMembersLoading(false);
      return;
    }

    const staff = staffResult.data as { id: string } | null;
    if (!staff) {
      setMembersError("No staff record found for this trainer account.");
      setMembers([]);
      setMembersLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("members")
      .select("id, full_name")
      .eq("trainer_id", staff.id)
      .order("full_name", { ascending: true });

    if (error) {
      setMembers([]);
      setMembersError(error.message);
      setMembersLoading(false);
      return;
    }

    setMembers((data as MemberRow[]) ?? []);
    setMembersLoading(false);
  }, [profile]);

  const loadNotes = useCallback(async () => {
    setNotesLoading(true);
    setNotesError(null);

    const { data, error } = await supabase
      .from("member_progress_notes")
      .select("id, member_id, trainer_id, progress_date, note, created_at, updated_at")
      .order("progress_date", { ascending: false })
      .order("created_at", { ascending: false });

    setNotesLoading(false);

    if (error) {
      console.error("[TrainerProgress] Failed to load notes", error);
      setNotes([]);
      setNotesError("Unable to load progress notes right now.");
      return;
    }

    setNotes((data as ProgressNoteRow[]) ?? []);
  }, []);

  useEffect(() => {
    void loadMembers();
    void loadNotes();
  }, [loadMembers, loadNotes]);

  const filteredNotes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return notes;
    return notes.filter((note) => {
      const memberName = memberNameById.get(note.member_id) ?? "";
      return (
        memberName.toLowerCase().includes(query) ||
        note.note.toLowerCase().includes(query) ||
        note.progress_date.includes(query)
      );
    });
  }, [notes, searchQuery, memberNameById]);

  const handleOpenDialog = () => {
    setForm({ ...EMPTY_FORM, progress_date: todayISO() });
    setEditingNoteId(null);
    setFormErrors({});
    setSubmitError(null);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingNoteId(null);
    setForm({ ...EMPTY_FORM });
    setFormErrors({});
    setSubmitError(null);
  };

  const handleOpenEditDialog = (note: ProgressNoteRow) => {
    setEditingNoteId(note.id);
    setForm({
      member_id: note.member_id,
      progress_date: note.progress_date,
      note: note.note,
    });
    setFormErrors({});
    setSubmitError(null);
    setDialogOpen(true);
  };

  const handleDeleteClick = (note: ProgressNoteRow) => {
    setNoteToDelete(note);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!noteToDelete) return;
    setDeleting(true);

    const { error } = await supabase
      .from("member_progress_notes")
      .delete()
      .eq("id", noteToDelete.id);

    setDeleting(false);

    if (error) {
      console.error("[TrainerProgress] Failed to delete note", error);
      toast.error("Unable to delete the note right now.");
      return;
    }

    toast.success("Progress note deleted.");
    setDeleteDialogOpen(false);
    setNoteToDelete(null);
    await loadNotes();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const errors = validateForm(form, members);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    if (!trainerId) {
      setSubmitError("Your session has expired. Please sign in again.");
      return;
    }

    setSaving(true);
    setSubmitError(null);

    const payload = {
      member_id: form.member_id,
      progress_date: form.progress_date,
      note: form.note.trim(),
    };

    let result;
    if (editingNoteId) {
      result = await supabase
        .from("member_progress_notes")
        .update({
          member_id: payload.member_id,
          progress_date: payload.progress_date,
          note: payload.note,
        })
        .eq("id", editingNoteId)
        .select()
        .maybeSingle();
    } else {
      result = await supabase
        .from("member_progress_notes")
        .insert({ ...payload, trainer_id: trainerId })
        .select()
        .maybeSingle();
    }

    setSaving(false);

    if (result.error) {
      console.error("[TrainerProgress] Failed to save note", result.error);
      setSubmitError("Unable to save the note right now.");
      return;
    }

    toast.success(editingNoteId ? "Progress note updated." : "Progress note added.");
    handleCloseDialog();
    await loadNotes();
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Progress Notes"
        description="Log and track member fitness progress and milestones."
        action={
          <Button onClick={handleOpenDialog} disabled={membersLoading || members.length === 0}>
            <Plus className="mr-2 size-4" />
            Add Note
          </Button>
        }
      />

      <Card className="border-none shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search notes by member or text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {notesLoading ? (
            <div className="mt-6 flex items-center justify-center rounded-lg border border-dashed border-muted-foreground/20 p-10 text-sm text-muted-foreground">
              <Spinner className="mr-2 size-4" />
              Loading notes...
            </div>
          ) : notesError ? (
            <div className="mt-6 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
              {notesError}
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-muted-foreground/20 p-10 text-center text-sm text-muted-foreground">
              {members.length === 0
                ? membersError
                  ? "Unable to load your assigned members."
                  : "No members are assigned to you yet."
                : "No progress notes found. Start by adding a new note."}
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Note</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredNotes.map((note) => (
                    <TableRow key={note.id}>
                      <TableCell className="font-medium">
                        {memberNameById.get(note.member_id) ?? "Unknown member"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDisplayDate(note.progress_date)}
                      </TableCell>
                      <TableCell className="max-w-md">
                        <p className="line-clamp-2 text-muted-foreground">{note.note}</p>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-muted-foreground">
                              <MoreHorizontal className="size-4" />
                              <span className="sr-only">Open note actions</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onSelect={() => handleOpenEditDialog(note)}>
                              <Pencil className="size-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => handleDeleteClick(note)}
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
            <DialogTitle>{editingNoteId ? "Edit Note" : "Add Note"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="member_id">Member</Label>
              <Select
                value={form.member_id}
                onValueChange={(value) =>
                  setForm((current) => ({ ...current, member_id: value }))
                }
              >
                <SelectTrigger id="member_id" className="w-full">
                  <SelectValue placeholder="Select a member" />
                </SelectTrigger>
                <SelectContent>
                  {members.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {formErrors.member_id ? (
                <p className="text-sm text-destructive">{formErrors.member_id}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="progress_date">Progress Date</Label>
              <Input
                id="progress_date"
                type="date"
                value={form.progress_date}
                onChange={(event) =>
                  setForm((current) => ({ ...current, progress_date: event.target.value }))
                }
              />
              {formErrors.progress_date ? (
                <p className="text-sm text-destructive">{formErrors.progress_date}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="note">Note</Label>
              <Textarea
                id="note"
                value={form.note}
                onChange={(event) =>
                  setForm((current) => ({ ...current, note: event.target.value }))
                }
                placeholder="Record progress, observations, milestones..."
                rows={5}
              />
              {formErrors.note ? (
                <p className="text-sm text-destructive">{formErrors.note}</p>
              ) : null}
            </div>
            {submitError ? <p className="text-sm text-destructive">{submitError}</p> : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                {editingNoteId ? "Save Changes" : "Add Note"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete note?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this progress note.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setNoteToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} disabled={deleting}>
              {deleting ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
