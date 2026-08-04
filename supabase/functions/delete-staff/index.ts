import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })

    const {
      data: { user: callerUser },
      error: userError,
    } = await supabaseClient.auth.getUser()

    if (userError || !callerUser) {
      return new Response(JSON.stringify({ error: 'Unauthorized caller' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

    const { data: callerProfile, error: profileError } = await supabaseAdmin
      .from('users')
      .select('role, status, gym_id')
      .eq('id', callerUser.id)
      .single()

    if (
      profileError ||
      !callerProfile ||
      callerProfile.role !== 'owner' ||
      callerProfile.status !== 'active' ||
      !callerProfile.gym_id
    ) {
      return new Response(JSON.stringify({ error: 'Forbidden: Owner privileges required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { staffId } = await req.json()
    if (!staffId) {
      return new Response(JSON.stringify({ error: 'Missing staffId' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (staffId === callerUser.id) {
      return new Response(JSON.stringify({ error: 'Cannot delete your own owner account' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { data: targetUser, error: targetError } = await supabaseAdmin
      .from('users')
      .select('role, gym_id')
      .eq('id', staffId)
      .single()

    if (targetError || !targetUser) {
      return new Response(JSON.stringify({ error: 'Staff member not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (targetUser.gym_id !== callerProfile.gym_id) {
      return new Response(JSON.stringify({ error: 'Forbidden: Cross-gym access denied' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Allow deletion ONLY when target role is receptionist or trainer (reject owner and member)
    if (targetUser.role !== 'receptionist' && targetUser.role !== 'trainer') {
      return new Response(JSON.stringify({ error: 'Invalid target role: only receptionist and trainer staff can be deleted' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // 1. Delete Auth user
    const { error: deleteAuthError } = await supabaseAdmin.auth.admin.deleteUser(staffId)
    if (deleteAuthError) {
      return new Response(JSON.stringify({ error: `Failed to delete auth user: ${deleteAuthError.message}` }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // 2. Delete public.staff record with error check
    const { error: deleteStaffError } = await supabaseAdmin.from('staff').delete().eq('id', staffId)
    if (deleteStaffError) {
      return new Response(JSON.stringify({ error: `Failed to delete staff record: ${deleteStaffError.message}` }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // 3. Delete public.users record with error check
    const { error: deleteUserError } = await supabaseAdmin.from('users').delete().eq('id', staffId)
    if (deleteUserError) {
      return new Response(JSON.stringify({ error: `Failed to delete user profile record: ${deleteUserError.message}` }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ success: true, message: 'Staff member permanently deleted' }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
