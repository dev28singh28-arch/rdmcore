import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

type RegisterOwnerPayload = {
  gymName?: string;
  ownerFullName?: string;
  email?: string;
  password?: string;
  phone?: string;
  inviteCode?: string;
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isNonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function sanitizePhone(phone: string | undefined): string | null {
  if (!isNonEmpty(phone)) return null;
  return phone.trim();
}

function slugify(input: string): string {
  const slug = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "gym";
}

function shortSuffix(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 6);
}

Deno.serve(async (req: Request) => {
  // TODO: Before public launch, enforce abuse protection (rate-limit/captcha/upstream WAF).
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ success: false, message: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SERVICE_ROLE_KEY");
  const ownerRegistrationInviteCode = Deno.env.get("OWNER_REGISTRATION_INVITE_CODE")?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    console.error("register-owner missing required env", {
      hasSupabaseUrl: Boolean(supabaseUrl),
      hasSupabaseServiceRoleKey: Boolean(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")),
      hasServiceRoleKey: Boolean(Deno.env.get("SERVICE_ROLE_KEY")),
    });
    return jsonResponse({ success: false, message: "Server configuration error" }, 500);
  }

  let payload: RegisterOwnerPayload;
  try {
    payload = (await req.json()) as RegisterOwnerPayload;
  } catch {
    return jsonResponse({ success: false, message: "Invalid JSON payload" }, 400);
  }

  const gymName = payload.gymName?.trim() ?? "";
  const ownerFullName = payload.ownerFullName?.trim() ?? "";
  const email = payload.email?.trim().toLowerCase() ?? "";
  const password = payload.password ?? "";
  const inviteCode = payload.inviteCode?.trim() ?? "";

  if (!gymName || !ownerFullName || !email || !password) {
    return jsonResponse({ success: false, message: "Missing required fields" }, 400);
  }

  if (!ownerRegistrationInviteCode || inviteCode !== ownerRegistrationInviteCode) {
    return jsonResponse({ success: false, message: "Invalid invite code" }, 403);
  }

  if (!isValidEmail(email)) {
    return jsonResponse({ success: false, message: "Invalid email address" }, 400);
  }

  if (password.length < 8) {
    return jsonResponse({ success: false, message: "Password must be at least 8 characters" }, 400);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let createdGymId: string | null = null;
  let createdAuthUserId: string | null = null;

  try {
    const { data: existingUser, error: existingUserError } = await supabase
      .from("users")
      .select("id")
      .eq("email", email)
      .limit(1);

    if (existingUserError) {
      console.error("register-owner failed at users preflight", {
        message: existingUserError.message,
      });
      return jsonResponse({ success: false, message: "Unable to register owner" }, 400);
    }

    if ((existingUser?.length ?? 0) > 0) {
      return jsonResponse({ success: false, message: "Email already exists" }, 409);
    }

    const { data: existingGym, error: existingGymError } = await supabase
      .from("gyms")
      .select("id")
      .eq("name", gymName)
      .limit(1);

    if (existingGymError) {
      console.error("register-owner failed at gyms preflight", {
        message: existingGymError.message,
      });
      return jsonResponse({ success: false, message: "Unable to register owner" }, 400);
    }

    if ((existingGym?.length ?? 0) > 0) {
      return jsonResponse({ success: false, message: "Gym name already exists" }, 409);
    }

    const baseSlug = slugify(gymName);

    let gymInsertError: { code?: string; message?: string } | null = null;
    for (let attempt = 0; attempt < 6; attempt++) {
      const slug = attempt === 0 ? baseSlug : `${baseSlug}-${shortSuffix()}`;
      const { data: gymData, error } = await supabase
        .from("gyms")
        .insert({ name: gymName, slug, status: "active" })
        .select("id")
        .single();

      if (!error && gymData?.id) {
        createdGymId = gymData.id as string;
        gymInsertError = null;
        break;
      }

      gymInsertError = error as { code?: string; message?: string };
      if (gymInsertError?.code !== "23505") {
        break;
      }
    }

    if (!createdGymId) {
      console.error("register-owner failed at gyms insert", {
        code: gymInsertError?.code,
        message: gymInsertError?.message,
      });
      return jsonResponse({ success: false, message: "Unable to register owner" }, 400);
    }

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: ownerFullName },
    });

    if (authError || !authData?.user?.id) {
      console.error("register-owner failed at auth createUser", {
        gymId: createdGymId,
        message: authError?.message,
      });
      const { error: cleanupGymError } = await supabase.from("gyms").delete().eq("id", createdGymId);
      if (cleanupGymError) {
        console.error("Rollback cleanup failed: gym delete after auth create failure", {
          gymId: createdGymId,
          error: cleanupGymError.message,
        });
      }
      return jsonResponse({ success: false, message: "Unable to register owner" }, 400);
    }

    createdAuthUserId = authData.user.id;

    const phone = sanitizePhone(payload.phone);

    const userInsert: Record<string, unknown> = {
      id: createdAuthUserId,
      full_name: ownerFullName,
      email,
      role: "owner",
      status: "active",
      gym_id: createdGymId,
    };

    if (phone) {
      userInsert.phone = phone;
    }

    const { error: userError } = await supabase.from("users").insert(userInsert);

    if (userError) {
      console.error("register-owner failed at users insert", {
        gymId: createdGymId,
        authUserId: createdAuthUserId,
        message: userError.message,
      });
      const { error: cleanupAuthError } = await supabase.auth.admin.deleteUser(createdAuthUserId);
      if (cleanupAuthError) {
        console.error("Rollback cleanup failed: auth user delete after users insert failure", {
          authUserId: createdAuthUserId,
          error: cleanupAuthError.message,
        });
      }

      const { error: cleanupGymError } = await supabase.from("gyms").delete().eq("id", createdGymId);
      if (cleanupGymError) {
        console.error("Rollback cleanup failed: gym delete after users insert failure", {
          gymId: createdGymId,
          error: cleanupGymError.message,
        });
      }

      return jsonResponse({ success: false, message: "Unable to register owner" }, 400);
    }

    return jsonResponse({ success: true, message: "Owner registered successfully" }, 200);
  } catch {
    if (createdAuthUserId) {
      const { error: cleanupAuthError } = await supabase.auth.admin.deleteUser(createdAuthUserId);
      if (cleanupAuthError) {
        console.error("Rollback cleanup failed: auth user delete in catch", {
          authUserId: createdAuthUserId,
          error: cleanupAuthError.message,
        });
      }
    }
    if (createdGymId) {
      const { error: cleanupGymError } = await supabase.from("gyms").delete().eq("id", createdGymId);
      if (cleanupGymError) {
        console.error("Rollback cleanup failed: gym delete in catch", {
          gymId: createdGymId,
          error: cleanupGymError.message,
        });
      }
    }
    return jsonResponse({ success: false, message: "Unable to register owner" }, 500);
  }
});
