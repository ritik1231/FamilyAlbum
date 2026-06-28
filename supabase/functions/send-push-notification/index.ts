import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization header" }, 401);

    // Verify caller identity
    const authSupabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: { user }, error: authError } = await authSupabase.auth.getUser();
    if (authError || !user) return json({ error: "Unauthorized" }, 401);

    const { photo_id, group_id } = await req.json() as { photo_id: string; group_id: string };
    if (!photo_id || !group_id) return json({ error: "Missing photo_id or group_id" }, 400);

    // Use service role for cross-user queries (push tokens, member list)
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify caller is a member of this group
    const { data: membership } = await admin
      .from("group_members")
      .select("role")
      .eq("group_id", group_id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!membership) return json({ error: "Not a group member" }, 403);

    // Get members who have notifications enabled (skip the uploader)
    const { data: members } = await admin
      .from("group_members")
      .select("user_id")
      .eq("group_id", group_id)
      .eq("notifications_enabled", true)
      .neq("user_id", user.id);

    if (!members || members.length === 0) return json({ sent: 0 });

    const recipientIds = members.map((m: { user_id: string }) => m.user_id);

    // Fetch push tokens for recipients
    const { data: recipients } = await admin
      .from("users")
      .select("id, expo_push_token")
      .in("id", recipientIds)
      .not("expo_push_token", "is", null);

    if (!recipients || recipients.length === 0) return json({ sent: 0 });

    // Get uploader display name
    const { data: uploader } = await admin
      .from("users")
      .select("display_name")
      .eq("id", user.id)
      .single();
    const uploaderName = uploader?.display_name ?? "Someone";

    // Build Expo push messages
    const messages = recipients
      .filter((r: { expo_push_token: string | null }) => r.expo_push_token)
      .map((r: { id: string; expo_push_token: string }) => ({
        to: r.expo_push_token,
        title: "New photo! 📸",
        body: `${uploaderName} added a photo to the family album`,
        data: { photoId: photo_id, groupId: group_id },
        sound: "default",
      }));

    if (messages.length === 0) return json({ sent: 0 });

    // Send to Expo Push API
    const pushRes = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Accept-Encoding": "gzip, deflate",
      },
      body: JSON.stringify(messages),
    });

    const pushResult = await pushRes.json();

    // Record notifications in DB (best-effort, don't throw on failure)
    await admin.from("push_notifications").insert(
      recipients.map((r: { id: string }) => ({
        photo_id,
        recipient_id: r.id,
        status: "sent" as const,
        sent_at: new Date().toISOString(),
      }))
    );

    return json({ sent: messages.length, result: pushResult });
  } catch (err) {
    console.error(err);
    return json({ error: "Internal server error" }, 500);
  }
});
