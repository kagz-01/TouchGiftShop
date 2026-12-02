import { NextResponse } from "next/server";
import sharp from "sharp";
import { verifyAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";
import { recordAdminAudit } from "@/lib/site-config";

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);
const MAX_BYTES = 6 * 1024 * 1024;
const BUCKET = "products";

export async function POST(req: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason === "unavailable" ? "Session check unavailable" : "Unauthorized" },
      { status: auth.reason === "unavailable" ? 503 : 401 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") || "admin-uploads");
    const folder = folderRaw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "admin-uploads";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided" }, { status: 400 });
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json({ error: `Unsupported image type: ${file.type}` }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "Image must be under 6 MB" }, { status: 400 });
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());
    const baseName = file.name
      .replace(/\.[^/.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 50) || "product";

    let outBuffer: Buffer = inputBuffer;
    let contentType = file.type;
    let ext = file.name.split(".").pop()?.toLowerCase() || "webp";
    let width: number | undefined;
    let height: number | undefined;

    const maxDims =
      folder === "hero"
        ? { w: 1920, h: 1080 }
        : folder === "wraps"
        ? { w: 1200, h: 1200 }
        : { w: 1400, h: 1400 };

    // Optimize static images to WebP cleanly (skip animated GIFs)
    if (file.type !== "image/gif") {
      try {
        outBuffer = await sharp(inputBuffer)
          .rotate()
          .resize(maxDims.w, maxDims.h, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 86 })
          .toBuffer();
        contentType = "image/webp";
        ext = "webp";
        const meta = await sharp(outBuffer).metadata();
        width = meta.width;
        height = meta.height;
      } catch {
        // Fall back to original buffer if sharp fails on an unusual encoding
      }
    }

    const objectPath = `${folder}/${Date.now()}-${baseName}-${Math.random().toString(36).slice(2, 6)}.${ext}`;

    let { error: uploadError } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(objectPath, outBuffer, { contentType, upsert: false });

    if (uploadError?.message?.includes("Bucket not found")) {
      await supabaseAdmin.storage.createBucket(BUCKET, {
        public: true,
        fileSizeLimit: MAX_BYTES,
        allowedMimeTypes: Array.from(ALLOWED_MIME),
      });
      const retry = await supabaseAdmin.storage
        .from(BUCKET)
        .upload(objectPath, outBuffer, { contentType, upsert: false });
      uploadError = retry.error;
    }

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    const { data: urlData } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(objectPath);

    await recordAdminAudit({
      action: "media.upload",
      entity_type: "storage",
      entity_id: objectPath,
      summary: `Uploaded media (${objectPath})`,
    });

    return NextResponse.json({
      url: urlData.publicUrl,
      path: objectPath,
      width: width ?? null,
      height: height ?? null,
      bytes: outBuffer.byteLength,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
