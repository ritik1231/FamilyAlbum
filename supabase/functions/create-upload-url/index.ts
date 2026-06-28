import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { S3Client, PutObjectCommand } from "npm:@aws-sdk/client-s3";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { group_id, mime_type, media_type } = await req.json() as {
      group_id: string;
      mime_type: string;
      media_type: "photo" | "video";
    };

    if (!group_id || !mime_type || !media_type) {
      return new Response(JSON.stringify({ error: "Missing required fields: group_id, mime_type, media_type" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify user is a non-viewer member of this group
    const { data: membership } = await supabase
      .from("group_members")
      .select("role")
      .eq("group_id", group_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!membership || membership.role === "viewer") {
      return new Response(JSON.stringify({ error: "Not authorised to upload to this group" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Derive file extension
    const extMap: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "video/mp4": "mp4",
      "video/quicktime": "mov",
    };
    const ext = extMap[mime_type] ?? "jpg";
    const fileId = crypto.randomUUID();
    const folder = media_type === "video" ? "videos" : "photos";
    const fileKey = `groups/${group_id}/${folder}/${fileId}.${ext}`;
    const thumbKey = `groups/${group_id}/thumbs/${fileId}.jpg`;

    const s3 = new S3Client({
      region: "auto",
      endpoint: `https://${Deno.env.get("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: Deno.env.get("R2_ACCESS_KEY_ID")!,
        secretAccessKey: Deno.env.get("R2_SECRET_ACCESS_KEY")!,
      },
    });

    const bucket = Deno.env.get("R2_BUCKET_NAME")!;
    const publicUrl = Deno.env.get("R2_PUBLIC_URL")!;

    const [uploadUrl, thumbUploadUrl] = await Promise.all([
      getSignedUrl(
        s3,
        new PutObjectCommand({ Bucket: bucket, Key: fileKey, ContentType: mime_type }),
        { expiresIn: 900 }
      ),
      getSignedUrl(
        s3,
        new PutObjectCommand({ Bucket: bucket, Key: thumbKey, ContentType: "image/jpeg" }),
        { expiresIn: 900 }
      ),
    ]);

    return new Response(
      JSON.stringify({
        upload_url: uploadUrl,
        thumb_upload_url: thumbUploadUrl,
        file_url: `${publicUrl}/${fileKey}`,
        thumb_url: `${publicUrl}/${thumbKey}`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
