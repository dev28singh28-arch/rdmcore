import { useCallback, useEffect, useState } from "react";
import { Loader as Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

interface StaffRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
}

interface EditForm {
  full_name: string;
  phone: string;
}

export default function ReceptionistProfile() {
  const { session } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [staff, setStaff] = useState<StaffRow | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditForm>({ full_name: "", phone: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadStaff = useCallback(async () => {
    if (!session?.user?.id) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("staff")
        .select("id, full_name, email, phone, role, status")
        .eq("id", session.user.id)
        .maybeSingle();

      if (err) throw err;
      setStaff((data as StaffRow | null) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile.");
    } finally {
      setLoading(false);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const startEdit = () => {
    setForm({
      full_name: staff?.full_name ?? "",
      phone: staff?.phone ?? "",
    });
    setFormError(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setFormError(null);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!staff) return;

    if (!form.full_name.trim()) {
      setFormError("Full name is required.");
      return;
    }

    setSaving(true);
    setFormError(null);

    const { error: updateError } = await supabase
      .from("staff")
      .update({
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
      })
      .eq("id", staff.id);

    setSaving(false);

    if (updateError) {
      toast.error("Unable to save changes right now. Please try again.");
      return;
    }

    toast.success("Profile updated successfully.");
    setEditing(false);
    await loadStaff();
  };

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Profile"
        description="View and update your receptionist profile"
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
      ) : !staff ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No profile record found for your account.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Account Details</CardTitle>
              <CardDescription className="mt-0.5">Read-only information</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">Email</Label>
                <p className="text-sm font-medium text-foreground">{staff.email ?? "—"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">Role</Label>
                <Badge variant="outline" className="w-fit capitalize">
                  {staff.role ?? "—"}
                </Badge>
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">Status</Label>
                <Badge variant="outline" className="w-fit capitalize">
                  {staff.status ?? "—"}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Personal Information</CardTitle>
                  <CardDescription className="mt-0.5">Editable details</CardDescription>
                </div>
                {!editing && (
                  <Button variant="outline" size="sm" onClick={startEdit}>
                    Edit
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {editing ? (
                <form onSubmit={handleSave} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="full_name">Full Name</Label>
                    <Input
                      id="full_name"
                      value={form.full_name}
                      onChange={(e) => setForm((c) => ({ ...c, full_name: e.target.value }))}
                      placeholder="Your full name"
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input
                      id="phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm((c) => ({ ...c, phone: e.target.value }))}
                      placeholder="Your phone number"
                    />
                  </div>
                  {formError && <p className="text-sm text-destructive">{formError}</p>}
                  <div className="flex gap-2">
                    <Button type="submit" disabled={saving} className="gap-2">
                      {saving && <Loader2 className="size-4 animate-spin" />}
                      <Save className="size-4" />
                      Save Changes
                    </Button>
                    <Button type="button" variant="outline" onClick={cancelEdit} disabled={saving}>
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs text-muted-foreground">Full Name</Label>
                    <p className="text-sm font-medium text-foreground">{staff.full_name ?? "—"}</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs text-muted-foreground">Phone</Label>
                    <p className="text-sm font-medium text-foreground">{staff.phone ?? "—"}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
