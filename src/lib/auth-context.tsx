import * as React from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { UserProfile, UserRole } from "@/types";

interface AuthContextValue {
  session: Session | null;
  profile: UserProfile | null;
  role: UserRole | null;
  loading: boolean;
  isAuthenticated: boolean;
  mustChangePassword: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null>(null);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [loading, setLoading] = React.useState(true);

  const fetchProfile = React.useCallback(
    async (userId: string): Promise<UserProfile | null> => {
      const { data, error } = await supabase
        .from("users")
        .select("id, full_name, email, phone, gym_id, role, status, created_at")
        .eq("id", userId)
        .maybeSingle();

      if (error) {
        console.error("Failed to fetch user profile:", error.message);
        return null;
      }

      if (!data) {
        return null;
      }

      let gymName: string | null = null;
      if (data.gym_id) {
        const { data: gymData, error: gymError } = await supabase
          .from("gyms")
          .select("name")
          .eq("id", data.gym_id)
          .maybeSingle();

        if (!gymError) {
          gymName = gymData?.name ?? null;
        }
      }

      return {
        ...(data as UserProfile),
        gym_id: data.gym_id ?? null,
        gym_name: gymName,
      };
    },
    []
  );

  React.useEffect(() => {
    let mounted = true;

    // Bootstrap from any persisted session
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      const currentSession = data.session;
      setSession(currentSession);

      if (currentSession?.user) {
        const p = await fetchProfile(currentSession.user.id);
        if (mounted) setProfile(p);
      }
      if (mounted) setLoading(false);
    })();

    // Subscribe to auth state changes (login / logout / token refresh)
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      (async () => {
        setSession(newSession);
        if (newSession?.user) {
          const p = await fetchProfile(newSession.user.id);
          setProfile(p);
        } else {
          setProfile(null);
        }
        setLoading(false);
      })();
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signOut = React.useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
  }, []);

  const refreshProfile = React.useCallback(async () => {
    if (session?.user?.id) {
      const p = await fetchProfile(session.user.id);
      setProfile(p);
    }
  }, [session?.user?.id, fetchProfile]);

  const mustChangePassword =
    profile?.role === "member" &&
    session?.user?.user_metadata?.must_change_password === true;

  const value: AuthContextValue = {
    session,
    profile,
    role: profile?.role ?? null,
    loading,
    isAuthenticated: session !== null && profile !== null,
    mustChangePassword,
    signOut,
    refreshProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
