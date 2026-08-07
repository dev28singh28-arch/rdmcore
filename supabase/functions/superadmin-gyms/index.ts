import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ success: false, message: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ success: false, message: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" }, 500);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return jsonResponse({ success: false, message: "Missing authorization header" }, 401);
  }

  const token = authHeader.slice(7);

  const supabaseCaller = createClient(supabaseUrl, serviceRoleKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const {
    data: { user: callerUser },
    error: callerAuthError,
  } = await supabaseCaller.auth.getUser();

  if (callerAuthError || !callerUser) {
    return jsonResponse({ success: false, message: "Unauthorized caller" }, 401);
  }

  const { data: callerProfile, error: profileError } = await supabaseAdmin
    .from("users")
    .select("role, status, gym_id")
    .eq("id", callerUser.id)
    .single();

  if (
    profileError ||
    !callerProfile ||
    callerProfile.role !== "superadmin" ||
    callerProfile.status !== "active"
  ) {
    return jsonResponse({ success: false, message: "Forbidden: Superadmin privileges required" }, 403);
  }

  let body: { action?: string; gymId?: string; gym_id?: string; status?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ success: false, message: "Invalid JSON payload" }, 400);
  }

  if (body.action === "list") {
    const { data: gyms, error: gymsError } = await supabaseAdmin
      .from("gyms")
      .select("id, name, slug, status, created_at")
      .order("created_at", { ascending: false });

    if (gymsError) {
      return jsonResponse({ success: false, message: "Unable to load gyms" }, 400);
    }

    const gymIds = (gyms ?? []).map((gym) => gym.id);
    let ownerByGymId = new Map<string, { full_name: string | null; email: string | null }>();

    if (gymIds.length > 0) {
      const { data: owners, error: ownersError } = await supabaseAdmin
        .from("users")
        .select("gym_id, full_name, email, created_at")
        .eq("role", "owner")
        .in("gym_id", gymIds)
        .order("created_at", { ascending: true });

      if (ownersError) {
        return jsonResponse({ success: false, message: "Unable to load owner details" }, 400);
      }

      ownerByGymId = new Map(
        (owners ?? []).map((owner) => [
          owner.gym_id as string,
          { full_name: owner.full_name ?? null, email: owner.email ?? null },
        ])
      );
    }

    return jsonResponse({
      success: true,
      gyms: (gyms ?? []).map((gym) => {
        const owner = ownerByGymId.get(gym.id);
        return {
          ...gym,
          owner_name: owner?.full_name ?? null,
          owner_email: owner?.email ?? null,
        };
      }),
    });
  }

  if (body.action === "update-status") {
    const gymId = (body.gymId ?? body.gym_id ?? "").trim();
    const nextStatus = (body.status ?? "").trim().toLowerCase();

    if (!gymId || !nextStatus) {
      return jsonResponse({ success: false, message: "gymId and status are required" }, 400);
    }

    if (nextStatus !== "active" && nextStatus !== "suspended") {
      return jsonResponse({ success: false, message: "Invalid status" }, 400);
    }

    const { error: updateError } = await supabaseAdmin
      .from("gyms")
      .update({ status: nextStatus })
      .eq("id", gymId);

    if (updateError) {
      return jsonResponse({
        success: false,
        message: updateError.message || "Unable to update gym status",
        code: updateError.code ?? null,
        details: updateError.details ?? null,
        hint: updateError.hint ?? null,
      }, 400);
    }

    const { data: updatedGym, error: fetchError } = await supabaseAdmin
      .from("gyms")
      .select("id, status")
      .eq("id", gymId)
      .maybeSingle();

    if (fetchError) {
      return jsonResponse({
        success: false,
        message: fetchError.message || "Unable to load updated gym status",
        code: fetchError.code ?? null,
        details: fetchError.details ?? null,
        hint: fetchError.hint ?? null,
      }, 400);
    }

    if (!updatedGym) {
      return jsonResponse({ success: false, message: "Gym not found" }, 404);
    }

    return jsonResponse({ success: true, gym: updatedGym });
  }

  return jsonResponse({ success: false, message: "Invalid action" }, 400);
});