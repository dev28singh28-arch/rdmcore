import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function stringifyError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err);
  } catch {
    return "Unknown error";
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars");
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const body = await req.json();
    const { email, password, fullName, role, phone } = body as {
      email: string;
      password: string;
      fullName: string;
      role: string;
      phone?: string;
    };

    if (!email || !password || !fullName || !role) {
      return new Response(
        JSON.stringify({ error: "email, password, fullName, and role are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create the auth user with email confirmed
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (authError) throw new Error(`Auth error: ${stringifyError(authError)}`);
    if (!authData.user) throw new Error("Failed to create user: no user returned");

    const userId = authData.user.id;

    // Insert the profile row
    const { error: profileError } = await supabase
      .from("users")
      .insert({
        id: userId,
        full_name: fullName,
        email,
        phone: phone ?? null,
        role,
        status: "active",
      });

    if (profileError) {
      // Best-effort cleanup
      await supabase.auth.admin.deleteUser(userId);
      throw new Error(`Profile error: ${stringifyError(profileError)}`);
    }

    return new Response(
      JSON.stringify({ id: userId, email, role, fullName }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const message = stringifyError(err);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
