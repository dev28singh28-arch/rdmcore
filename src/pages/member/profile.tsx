import { useCallback, useEffect, useState } from "react";
import { Loader as Loader2, Save } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

interface MemberRow {
  id: string;
  membership_plan: string;
  status: string | null;
  expiry_date: string | null;
  phone: string | null;
  address: string | null;
  emergency_contact: string | null;
}

interface EditForm {
  phone: string;
  address: string;
  emergency_contact: string;
}

export default function MemberProfile() {
  const { session, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [member, setMember] = useState<MemberRow | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditForm>({ phone: "", address: "", emergency_contact: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadMember = useCallback(async () => {
    if (!session?.user?.id) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("members")
        .select("id, membership_plan, status, expiry_date, phone, address, emergency_contact")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (err) throw err;
      setMember((data as MemberRow | null) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile.");
    } finally {
      setLoading(false);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    void loadMember();
  }, [loadMember]);

  const startEdit = () => {
    setForm({
      phone: member?.phone ?? "",
      address: member?.address ?? "",
      emergency_contact: member?.emergency_contact ?? "",
    });
    setFormError(null);
    setSuccessMessage(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setFormError(null);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!member) return;
    setSaving(true);
    setFormError(null);
    setSuccessMessage(null);

    const { error: updateError } = await supabase
      .from("members")
      .update({
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        emergency_contact: form.emergency_contact.trim() || null,
      })
      .eq("id", member.id);

    setSaving(false);

    if (updateError) {
      setFormError("Unable to save changes right now. Please try again.");
      return;
    }

    setSuccessMessage("Profile updated successfully.");
    setEditing(false);
    await loadMember();
  };

  const isExpired = member
    ? member.expiry_date
      ? new Date(member.expiry_date) < new Date()
      : false
    : false;

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Profile"
        description="View and update your personal information"
      />

      {successMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400">
          {successMessage}
        </div>
      )}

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
                <Label className="text-xs text-muted-foreground">Name</Label>
                <p className="text-sm font-medium text-foreground">{profile?.full_name ?? "—"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">Email</Label>
                <p className="text-sm font-medium text-foreground">{profile?.email ?? "—"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">Role</Label>
                <Badge variant="outline" className="w-fit capitalize">{profile?.role ?? "—"}</Badge>
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">Membership Plan</Label>
                <Badge variant="secondary" className="w-fit capitalize">{member.membership_plan ?? "—"}</Badge>
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">Membership Status</Label>
                <Badge
                  variant="outline"
                  className={cn(
                    "w-fit capitalize",
                    isExpired
                      ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-400"
                      : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400"
                  )}
                >
                  {isExpired ? "Expired" : (member.status ?? "active")}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Contact Information</CardTitle>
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
                    <Label htmlFor="address">Address</Label>
                    <Input
                      id="address"
                      value={form.address}
                      onChange={(e) => setForm((c) => ({ ...c, address: e.target.value }))}
                      placeholder="Your address"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="emergency_contact">Emergency Contact</Label>
                    <Input
                      id="emergency_contact"
                      value={form.emergency_contact}
                      onChange={(e) => setForm((c) => ({ ...c, emergency_contact: e.target.value }))}
                      placeholder="Emergency contact name and number"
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
                    <Label className="text-xs text-muted-foreground">Phone</Label>
                    <p className="text-sm font-medium text-foreground">{member.phone ?? "—"}</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs text-muted-foreground">Address</Label>
                    <p className="text-sm font-medium text-foreground">{member.address ?? "—"}</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs text-muted-foreground">Emergency Contact</Label>
                    <p className="text-sm font-medium text-foreground">{member.emergency_contact ?? "—"}</p>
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
