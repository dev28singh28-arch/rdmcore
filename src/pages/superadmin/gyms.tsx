import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/lib/supabase";

type GymStatus = "active" | "suspended" | "inactive";

interface GymRow {
  id: string;
  name: string;
  slug: string;
  status: GymStatus;
  created_at: string;
  owner_name: string | null;
  owner_email: string | null;
}

function formatDate(value: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function statusTone(status: GymStatus): string {
  if (status === "active") return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400";
  if (status === "suspended") return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
  return "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-300";
}

export default function SuperadminGymsPage() {
  const [gyms, setGyms] = useState<GymRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionGymId, setActionGymId] = useState<string | null>(null);

  const invokeStatusAction = async (gymId: string, status: GymStatus) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const accessToken = session?.access_token;
    if (!accessToken) {
      throw new Error("Your session expired. Please sign in again.");
    }

    const response = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/superadmin-gyms`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ action: "update-status", gymId, gym_id: gymId, status }),
      }
    );

    const payload = (await response.json().catch(() => null)) as
      | { success?: boolean; message?: string; error?: string; gym?: { id: string; status: GymStatus } }
      | null;

    if (!response.ok || !payload?.success) {
      throw new Error(payload?.error || payload?.message || `Unable to update gym status (${response.status}).`);
    }

    return payload.gym ?? null;
  };

  const loadGyms = async () => {
    setLoading(true);
    setError(null);

    const { data, error: fnError } = await supabase.functions.invoke("superadmin-gyms", {
      body: { action: "list" },
    });

    if (fnError) {
      setError(fnError.message || "Unable to load gyms.");
      setLoading(false);
      return;
    }

    if (!data?.success) {
      setError(data?.error || data?.message || "Unable to load gyms.");
      setLoading(false);
      return;
    }

    setGyms((data.gyms as GymRow[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void loadGyms();
  }, []);

  const handleToggleStatus = async (gym: GymRow) => {
    const nextStatus: GymStatus = gym.status === "active" ? "suspended" : "active";
    setActionGymId(gym.id);

    try {
      const updatedGym = await invokeStatusAction(gym.id, nextStatus);
      if (updatedGym?.status) {
        setGyms((current) =>
          current.map((item) =>
            item.id === gym.id ? { ...item, status: updatedGym.status } : item
          )
        );
      }
      toast.success(`Gym ${nextStatus === "active" ? "activated" : "suspended"}.`);
      await loadGyms();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to update gym status.");
    } finally {
      setActionGymId(null);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Gyms"
        description="Manage gym status for the superadmin portal."
      />

      {error && (
        <Card>
          <CardContent className="py-4 text-sm text-destructive">{error}</CardContent>
        </Card>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-10 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : gyms.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No gyms found.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {gyms.map((gym) => (
            <Card key={gym.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <CardTitle className="text-base">{gym.name}</CardTitle>
                    <CardDescription className="mt-1">{gym.slug}</CardDescription>
                  </div>
                  <Badge className={statusTone(gym.status)}>{gym.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="grid gap-1 text-sm text-muted-foreground">
                  <p>Created: {formatDate(gym.created_at)}</p>
                  <p>
                    Owner: {gym.owner_name ?? "Not available"}
                    {gym.owner_email ? ` (${gym.owner_email})` : ""}
                  </p>
                </div>
                <Button
                  variant={gym.status === "active" ? "outline" : "default"}
                  className="gap-2"
                  onClick={() => void handleToggleStatus(gym)}
                  disabled={actionGymId === gym.id}
                >
                  {actionGymId === gym.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : gym.status === "active" ? (
                    <ShieldAlert className="size-4" />
                  ) : (
                    <CheckCircle2 className="size-4" />
                  )}
                  {gym.status === "active" ? "Suspend" : "Activate"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}