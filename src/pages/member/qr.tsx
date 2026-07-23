import { useEffect, useRef, useState } from "react";
import { Loader as Loader2, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

export default function MemberQR() {
  const { profile, session } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!session?.user?.id) return;
      setLoading(true);
      setError(null);
      try {
        const { data: memberRow, error: memberErr } = await supabase
          .from("members")
          .select("id")
          .eq("user_id", session.user.id)
          .maybeSingle();

        if (memberErr) throw memberErr;
        if (cancelled) return;

        if (!memberRow) {
          setError("No member record found for your account.");
          setLoading(false);
          return;
        }

        setMemberId(memberRow.id as string);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load QR code.");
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

  useEffect(() => {
    if (!memberId || loading || !canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, memberId, {
      width: 220,
      margin: 2,
      color: { dark: "#000000", light: "#ffffff" },
    });
  }, [memberId, loading]);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="QR Code"
        description="Your personal QR code for gym check-in."
      />

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <Card className="mx-auto w-full max-w-md">
        <CardHeader className="pb-3 text-center">
          <div className="mx-auto mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <QrCode className="size-5" />
          </div>
          <CardTitle className="text-base">Your Check-in QR Code</CardTitle>
          <CardDescription>
            Show this QR code at the reception for attendance.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4">
          {loading ? (
            <div className="flex items-center justify-center py-10 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : memberId ? (
            <>
              <div className="rounded-xl border bg-white p-4">
                <canvas ref={canvasRef} />
              </div>
              <div className="flex flex-col items-center gap-1">
                <p className="text-sm font-semibold text-foreground">
                  {profile?.full_name ?? "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Member ID: {memberId.slice(0, 8).toUpperCase()}
                </p>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
