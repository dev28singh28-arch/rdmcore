import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Dumbbell, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ModeToggle } from "@/components/mode-toggle";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth-context";
import type { UserRole } from "@/types";

const DASHBOARD_PATHS: Record<UserRole, string> = {
  superadmin: "/superadmin/gyms",
  owner: "/owner/dashboard",
  receptionist: "/receptionist/dashboard",
  trainer: "/trainer/dashboard",
  member: "/member/dashboard",
};

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { session, profile } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) throw signInError;
      if (!data.user) throw new Error("No user returned from sign-in");

      // Fetch the user's profile to determine role
      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("role, status")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profile) {
        throw new Error("Profile not found. Please contact an administrator.");
      }
      if (profile.status !== "active") {
        await supabase.auth.signOut();
        throw new Error("Your account is inactive. Please contact an administrator.");
      }

      const role = profile.role as UserRole;
      const dest = from || DASHBOARD_PATHS[role];
      navigate(dest, { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to sign in";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // If already authenticated and profile is loaded, redirect to dashboard
  useEffect(() => {
    if (session && profile) {
      const dest = from || DASHBOARD_PATHS[profile.role];
      navigate(dest, { replace: true });
    }
  }, [session, profile, from, navigate]);

  return (
    <div className="relative flex min-h-svh flex-col bg-background">
      <div className="absolute right-4 top-4">
        <ModeToggle />
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        {/* Logo */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary shadow-lg">
            <Dumbbell className="size-6 text-primary-foreground" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Gym Management SaaS by RDM Core
            </h1>
          </div>
        </div>

        {/* Auth Card */}
        <Card className="w-full max-w-sm shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Welcome back</CardTitle>
            <CardDescription>Sign in to your account to continue</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@fitnesshub.com"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <button
                    type="button"
                    className="text-xs text-primary hover:underline"
                    onClick={() => setShowPassword((s) => !s)}
                    tabIndex={-1}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {error}
                </p>
              )}

              <Button type="submit" className="mt-1 w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign in"
                )}
              </Button>
            </form>

            <Separator className="my-4" />

            <p className="text-center text-[11px] text-muted-foreground">
              Don't have an account?
              <br />
              <Link to="/register" className="font-medium text-primary hover:underline">
                Register as a gym owner
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
