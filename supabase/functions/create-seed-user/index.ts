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

    // --- update-email action: update auth.users.email via service-role admin API ---
    if (body.action === "update-email") {
      const { userId, newEmail } = body as { userId?: string; newEmail?: string };

      if (!userId || !newEmail) {
        return new Response(
          JSON.stringify({ error: "userId and newEmail are required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const authHeader = req.headers.get("Authorization");
      if (!authHeader) {
        return new Response(
          JSON.stringify({ error: "Missing authorization header" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const token = authHeader.replace("Bearer ", "");
      const {
        data: { user: callerUser },
        error: callerAuthError,
      } = await supabase.auth.getUser(token);

      const callerId = callerUser?.id ?? null;

      if (callerAuthError || !callerId) {
        return new Response(
          JSON.stringify({ error: "Invalid or missing caller identity" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (callerId !== userId) {
        return new Response(
          JSON.stringify({ error: "You can only update your own email" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: targetUser, error: targetUserError } = await supabase
        .from("users")
        .select("role, gym_id")
        .eq("id", userId)
        .single();

      if (targetUserError || !targetUser) {
        return new Response(
          JSON.stringify({ error: "Target user not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: callerProfile, error: callerProfileError } = await supabase
        .from("users")
        .select("role, status, gym_id")
        .eq("id", callerId)
        .single();

      if (callerProfileError || !callerProfile || !callerProfile.gym_id || targetUser.gym_id !== callerProfile.gym_id) {
        return new Response(
          JSON.stringify({ error: "Forbidden: Cross-gym access denied" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { error: updateAuthError } = await supabase.auth.admin.updateUserById(userId, {
        email: newEmail,
      });

      if (updateAuthError) {
        return new Response(
          JSON.stringify({ error: `Failed to update email: ${stringifyError(updateAuthError)}` }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, userId, email: newEmail }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    // --- end update-email action ---

    // --- delete-user action: remove auth.users account via service-role admin API ---
    if (body.action === "delete-user") {
      const { userId } = body as { userId?: string };

      if (!userId) {
        return new Response(
          JSON.stringify({ error: "userId is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const authHeader = req.headers.get("Authorization");
      if (!authHeader) {
        return new Response(
          JSON.stringify({ error: "Missing authorization header" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const token = authHeader.replace("Bearer ", "");
      const { data: { user: caller }, error: callerAuthError } =
        await supabase.auth.getUser(token);

      const callerId = caller?.id ?? null;

      if (!callerId) {
        return new Response(
          JSON.stringify({ error: "Invalid or missing caller identity" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: callerProfile, error: callerProfileError } = await supabase
        .from("users")
        .select("role, status, gym_id")
        .eq("id", callerId)
        .single();

      if (
        callerProfileError ||
        !callerProfile ||
        callerProfile.role !== "owner" ||
        callerProfile.status !== "active" ||
        !callerProfile.gym_id
      ) {
        return new Response(
          JSON.stringify({ error: "Forbidden: Owner privileges required" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: targetUser, error: targetError } = await supabase
        .from("users")
        .select("role, gym_id")
        .eq("id", userId)
        .single();

      if (
        targetError ||
        !targetUser ||
        targetUser.gym_id !== callerProfile.gym_id ||
        (targetUser.role !== "receptionist" && targetUser.role !== "trainer")
      ) {
        return new Response(
          JSON.stringify({ error: "Forbidden: Invalid target role or gym" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { error: deleteAuthError } = await supabase.auth.admin.deleteUser(userId);

      if (deleteAuthError) {
        return new Response(
          JSON.stringify({ error: `Failed to delete auth user: ${stringifyError(deleteAuthError)}` }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, userId }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    // --- end delete-user action ---

    const {
      email,
      password,
      fullName,
      role,
      phone,
      gender,
      dateOfBirth,
      joiningDate,
      salary,
      address,
      emergencyContact,
      status,
      memberId,
    } = body as {
      email: string;
      password?: string;
      fullName: string;
      role: string;
      phone?: string;
      gender?: string;
      dateOfBirth?: string | null;
      joiningDate?: string | null;
      salary?: number | null;
      address?: string | null;
      emergencyContact?: string | null;
      status?: string;
      memberId?: string;
    };

    if (!email || !fullName || !role) {
      return new Response(
        JSON.stringify({ error: "email, fullName, and role are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!password) {
      return new Response(
        JSON.stringify({ error: "Password is required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (password.length < 8) {
      return new Response(
        JSON.stringify({ error: "Password must be at least 8 characters." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = authHeader.slice(7);
    const {
      data: { user: callerUser },
      error: callerAuthError,
    } = await supabase.auth.getUser(token);

    if (callerAuthError || !callerUser) {
      return new Response(
        JSON.stringify({ error: "Invalid or missing caller identity" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const callerId = callerUser.id;

    const { data: callerProfile, error: callerProfileError } = await supabase
      .from("users")
      .select("role, status, gym_id")
      .eq("id", callerId)
      .single();

    if (
      callerProfileError ||
      !callerProfile ||
      callerProfile.role !== "owner" ||
      callerProfile.status !== "active" ||
      !callerProfile.gym_id
    ) {
      return new Response(
        JSON.stringify({ error: "Forbidden: Owner privileges required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const finalPassword = password;
    const callerGymId = callerProfile.gym_id as string;

    // Map UI role to users.role value
    const userRole = role.trim().toLowerCase();

    // Members must change their temporary password on first login
    const userMetadata: Record<string, unknown> = { full_name: fullName };
    if (userRole === "member") {
      userMetadata.must_change_password = true;
    }

    // Create the auth user with email confirmed
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password: finalPassword,
      email_confirm: true,
      user_metadata: userMetadata,
    });

    if (authError) throw new Error(`Auth error: ${stringifyError(authError)}`);
    if (!authData.user) throw new Error("Failed to create user: no user returned");

    const userId = authData.user.id;

    // Member branch: create auth account + profile, link existing members row
    if (userRole === "member") {
      if (!memberId) {
        await supabase.auth.admin.deleteUser(userId);
        return new Response(
          JSON.stringify({ error: "memberId is required for member accounts" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      let profileInserted = false;
      try {
        const { error: profileError } = await supabase
          .from("users")
          .insert({
            id: userId,
            full_name: fullName,
            email,
            phone: phone ?? null,
            role: userRole,
            status: status ? status.toLowerCase() : "active",
            gym_id: callerGymId,
          });

        if (profileError) {
          throw new Error(`Profile error: ${stringifyError(profileError)}`);
        }
        profileInserted = true;

        const { data: targetMember, error: targetMemberError } = await supabase
          .from("members")
          .select("id, gym_id")
          .eq("id", memberId)
          .single();

        if (
          targetMemberError ||
          !targetMember ||
          targetMember.gym_id !== callerGymId
        ) {
          if (profileInserted) {
            await supabase.from("users").delete().eq("id", userId);
          }
          await supabase.auth.admin.deleteUser(userId);
          return new Response(
            JSON.stringify({ error: "Forbidden: Member must belong to the caller's gym" }),
            { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const { error: memberLinkUpdateError } = await supabase
          .from("members")
          .update({ user_id: userId, gym_id: callerGymId })
          .eq("id", memberId)
          .eq("gym_id", callerGymId);

        if (memberLinkUpdateError) {
          throw new Error(`Member link error: ${stringifyError(memberLinkUpdateError)}`);
        }

        return new Response(
          JSON.stringify({ id: userId, memberId, email, role: userRole, fullName }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } catch (err) {
        if (profileInserted) {
          await supabase.from("users").delete().eq("id", userId);
        }
        await supabase.auth.admin.deleteUser(userId);
        throw err;
      }
    }

    // Staff branch (existing logic)
    let profileInserted = false;
    let staffRowId: string | null = null;

    try {
      // Insert the profile row
      const { error: profileError } = await supabase
        .from("users")
        .insert({
          id: userId,
          full_name: fullName,
          email,
          phone: phone ?? null,
          role: userRole,
          status: status ? status.toLowerCase() : "active",
          gym_id: callerGymId,
        });

      if (profileError) {
        throw new Error(`Profile error: ${stringifyError(profileError)}`);
      }
      profileInserted = true;

      // Insert the staff row with all staff fields
      const { data: staffData, error: staffError } = await supabase
        .from("staff")
        .insert({
          id: userId,
          full_name: fullName,
          phone: phone ?? null,
          email,
          gender: gender ?? null,
          date_of_birth: dateOfBirth || null,
          joining_date: joiningDate || null,
          role,
          salary: salary ?? null,
          address: address || null,
          emergency_contact: emergencyContact || null,
          status: status ?? "Active",
          gym_id: callerGymId,
        })
        .select("id")
        .single();

      if (staffError) {
        throw new Error(`Staff error: ${stringifyError(staffError)}`);
      }
      staffRowId = staffData?.id ?? null;

      return new Response(
        JSON.stringify({ id: userId, staffId: staffRowId, email, role, fullName }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } catch (err) {
      // Rollback in reverse order of insertion
      if (staffRowId) {
        await supabase.from("staff").delete().eq("id", staffRowId);
      }
      if (profileInserted) {
        await supabase.from("users").delete().eq("id", userId);
      }
      await supabase.auth.admin.deleteUser(userId);
      throw err;
    }
  } catch (err) {
    const message = stringifyError(err);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
