import { useCallback, useEffect, useState } from "react";
import { Loader as Loader2, Lock, Save } from "lucide-react";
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

export default function OwnerSettings() {
  const { session, refreshProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [staff, setStaff] = useState<StaffRow | null>(null);
  const [form, setForm] = useState({ full_name: "", phone: "", email: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pwForm, setPwForm] = useState({ password: "", confirm: "" });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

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
      const row = (data as StaffRow | null) ?? null;
      setStaff(row);
      setForm({ full_name: row?.full_name ?? "", phone: row?.phone ?? "", email: row?.email ?? "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!staff) return;

    if (!form.full_name.trim()) {
      setFormError("Full name is required.");
      return;
    }
    if (!form.email.trim()) {
      setFormError("Email is required.");
      return;
    }

    setSaving(true);
    setFormError(null);

    // Update staff table (full_name, phone, email)
    const { error: updateError } = await supabase
      .from("staff")
      .update({
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        email: form.email.trim(),
      })
      .eq("id", staff.id);

    if (updateError) {
      setSaving(false);
      toast.error("Unable to save changes right now. Please try again.");
      return;
    }

    // Keep the users table (auth-context profile source) in sync.
    // Only full_name and email are updated; role/status are never touched.
    const { error: usersUpdateError } = await supabase
      .from("users")
      .update({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
      })
      .eq("id", staff.id);

    if (usersUpdateError) {
      setSaving(false);
      toast.error("Unable to sync account profile. Please try again.");
      return;
    }

    // If email changed, update Supabase Auth email as well.
    // Compare against the live auth email (session.user.email), NOT staff.email,
    // because staff.email was already written to the new value above — comparing
    // against it would make emailChanged false on every subsequent save and
    // auth.updateUser would never fire, leaving auth.users permanently stale.
    const emailChanged = form.email.trim() !== (session?.user?.email ?? staff.email);
    if (emailChanged) {
      const { data: fnData, error: fnError } = await supabase.functions.invoke(
        "create-seed-user",
        {
          body: {
            action: "update-email",
            userId: staff.id,
            newEmail: form.email.trim(),
          },
        }
      );

      if (fnError || (fnData && (fnData as Record<string, unknown>).error)) {
        setSaving(false);
        const msg =
          (fnError as { message?: string })?.message ||
          (fnData as { error?: string })?.error ||
          "Unable to update email right now. Please try again.";
        toast.error(msg);
        return;
      }

      toast.success("Settings updated successfully.");
    } else {
      toast.success("Settings updated successfully.");
    }

    setSaving(false);
    await loadStaff();
    await refreshProfile();
  };

  const handlePasswordChange = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!pwForm.password) {
      setPwError("New password is required.");
      return;
    }
    if (pwForm.password.length < 8) {
      setPwError("Password must be at least 8 characters.");
      return;
    }
    if (pwForm.password !== pwForm.confirm) {
      setPwError("Passwords do not match.");
      return;
    }

    setPwSaving(true);
    setPwError(null);

    const { error: pwUpdateError } = await supabase.auth.updateUser({
      password: pwForm.password,
    });

    setPwSaving(false);

    if (pwUpdateError) {
      toast.error(pwUpdateError.message || "Unable to update password right now. Please try again.");
      return;
    }

    toast.success("Password updated successfully.");
    setPwForm({ password: "", confirm: "" });
  };

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Manage your account information and security preferences."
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
            No account record found for your user.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Account Information</CardTitle>
              <CardDescription className="mt-0.5">Update your personal details</CardDescription>
            </CardHeader>
            <CardContent>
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
                <div className="flex flex-col gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((c) => ({ ...c, email: e.target.value }))}
                    placeholder="Your email address"
                    required
                  />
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
                {formError && <p className="text-sm text-destructive">{formError}</p>}
                <div>
                  <Button type="submit" disabled={saving} className="gap-2">
                    {saving && <Loader2 className="size-4 animate-spin" />}
                    <Save className="size-4" />
                    Save Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Security</CardTitle>
              <CardDescription className="mt-0.5">Manage your credentials</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <Label className="text-xs text-muted-foreground">Password</Label>
                  <p className="text-sm font-medium text-foreground">************</p>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="new_password">New Password</Label>
                  <Input
                    id="new_password"
                    type="password"
                    value={pwForm.password}
                    onChange={(e) => setPwForm((c) => ({ ...c, password: e.target.value }))}
                    placeholder="Enter new password"
                    autoComplete="new-password"
                    required
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="confirm_password">Confirm Password</Label>
                  <Input
                    id="confirm_password"
                    type="password"
                    value={pwForm.confirm}
                    onChange={(e) => setPwForm((c) => ({ ...c, confirm: e.target.value }))}
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                    required
                  />
                </div>
                {pwError && <p className="text-sm text-destructive">{pwError}</p>}
                <div>
                  <Button type="submit" disabled={pwSaving} className="gap-2">
                    {pwSaving && <Loader2 className="size-4 animate-spin" />}
                    <Lock className="size-4" />
                    Change Password
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
