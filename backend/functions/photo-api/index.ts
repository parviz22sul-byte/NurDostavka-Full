/**
 * Photo upload API for verification documents (passport front/back, selfie).
 *
 * The mobile apps have no authenticated Supabase session (accounts live in the
 * `records` table, not in Supabase Auth), so direct Storage uploads would be
 * denied by RLS. This edge function accepts a downscaled JPEG as base64 and
 * writes it into a public Storage bucket using the service role.
 *
 * POST { dataBase64 }  — body may include a `data:image/...;base64,` prefix
 * Returns { ok: true, url } with the permanent public URL of the uploaded photo.
 *
 * Auth: callers must send the project anon key in the `apikey` header.
 * Photos are stored under a random UUID path, so URLs are unguessable.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const BUCKET = "verification-photos";
const MAX_BYTES = 6 * 1024 * 1024; // 6 MB after base64 decode
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function parseDataUrl(input: string): { bytes: Uint8Array; mime: string } | null {
  let mime = "image/jpeg";
  let b64 = input;
  const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/s.exec(input.trim());
  if (match) {
    mime = match[1];
    b64 = match[2];
  }
  if (!ALLOWED_MIME.includes(mime)) return null;
  try {
    const bin = atob(b64.replace(/\s/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (bytes.length === 0 || bytes.length > MAX_BYTES) return null;
    return { bytes, mime };
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed" }, 405);
  }

  const apiKey = req.headers.get("apikey");
  if (!apiKey || apiKey !== Deno.env.get("SUPABASE_ANON_KEY")) {
    return json({ ok: false, error: "unauthorized" }, 401);
  }

  let body: { dataBase64?: string };
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const parsed = parseDataUrl(String(body.dataBase64 ?? ""));
  if (!parsed) return json({ ok: false, error: "invalid_photo" }, 400);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Create the public bucket on first use so the owner never touches the dashboard.
  const { data: bucket } = await supabase.storage.getBucket(BUCKET);
  if (!bucket) {
    const { error: createError } = await supabase.storage.createBucket(BUCKET, { public: true });
    if (createError && !String(createError.message).includes("exists")) {
      return json({ ok: false, error: "bucket_failed", detail: createError.message }, 500);
    }
  }

  const ext = parsed.mime === "image/png" ? "png" : parsed.mime === "image/webp" ? "webp" : "jpg";
  const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, parsed.bytes, { contentType: parsed.mime, cacheControl: "2592000" });
  if (uploadError) {
    return json({ ok: false, error: "upload_failed", detail: uploadError.message }, 500);
  }

  return json({ ok: true, url: `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/${BUCKET}/${path}` });
});
