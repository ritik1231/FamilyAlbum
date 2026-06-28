import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function generateInviteCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Missing authorization header' }, 401);

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: 'Unauthorized' }, 401);

    const { name } = await req.json() as { name?: string };
    const trimmed = (name ?? '').trim();
    if (trimmed.length < 3 || trimmed.length > 50) {
      return json({ error: 'Group name must be between 3 and 50 characters' }, 400);
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Generate a unique invite code, retrying on the rare collision
    let inviteCode = '';
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateInviteCode();
      const { data: existing } = await admin
        .from('groups')
        .select('id')
        .eq('invite_code', candidate)
        .maybeSingle();
      if (!existing) {
        inviteCode = candidate;
        break;
      }
    }
    if (!inviteCode) {
      return json({ error: 'Could not generate a unique invite code. Please try again.' }, 500);
    }

    const { data: group, error: groupError } = await admin
      .from('groups')
      .insert({ name: trimmed, invite_code: inviteCode, owner_id: user.id })
      .select('id')
      .single();
    if (groupError) throw groupError;

    const { error: memberError } = await admin
      .from('group_members')
      .insert({ group_id: group.id, user_id: user.id, role: 'owner' });
    if (memberError) throw memberError;

    return json({ group_id: group.id, group_name: trimmed });
  } catch (_err) {
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
});
