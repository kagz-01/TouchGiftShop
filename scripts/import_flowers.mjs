#!/usr/bin/env node
/**
 * TouchGift — Flowers Catalog Importer
 * =====================================
 * 1. Uploads all WebP images from catalog/flowers-pictures/ to
 *    Supabase Storage bucket `products/flowers/<filename>`.
 * 2. Upserts all 16 bouquets from catalog/flowers-catalog.csv into `products`.
 * 3. Ensures every flower product is linked to the `flowers` category in
 *    `product_categories` and unlocks live `heroSlides.flowers` if needed.
 *
 * Usage:
 *   node --env-file=.env.local scripts/import_flowers.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { parse } from "csv-parse/sync";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const BUCKET = "products";
const STORAGE_FOLDER = "flowers";
const CSV_PATH = path.join(process.cwd(), "catalog", "flowers-catalog.csv");
const IMAGES_DIR = path.join(process.cwd(), "catalog", "flowers-pictures");
const STORAGE_BASE = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${STORAGE_FOLDER}`;

function parseJsonList(raw, asObjects = false) {
  if (!raw || raw.trim() === "" || raw.trim() === "[]") return [];
  let arr = [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) arr = parsed;
  } catch {
    arr = [];
  }
  if (asObjects && arr.length > 0 && typeof arr[0] === "string") {
    return arr.map((name) => ({ name }));
  }
  return arr;
}

function toStorageUrl(csvRef) {
  if (!csvRef) return null;
  const filename = path.basename(csvRef.trim());
  if (!filename) return null;
  const localPath = path.join(IMAGES_DIR, filename);
  if (!fs.existsSync(localPath)) {
    throw new Error(`Referenced flower image not found locally: ${localPath}`);
  }
  return `${STORAGE_BASE}/${filename}`;
}

async function ensureBucket() {
  const { data: buckets, error } = await sb.storage.listBuckets();
  if (error) throw new Error(`Failed listing buckets: ${error.message}`);
  if (!buckets.some((b) => b.name === BUCKET)) {
    const { error: createErr } = await sb.storage.createBucket(BUCKET, { public: true });
    if (createErr) throw new Error(`Failed creating bucket: ${createErr.message}`);
  }
}

async function uploadImages() {
  const files = fs
    .readdirSync(IMAGES_DIR)
    .filter((f) => /\.(webp|jpg|jpeg|png)$/i.test(f))
    .sort();

  console.log(`Found ${files.length} flower images to upload -> ${BUCKET}/${STORAGE_FOLDER}/`);
  let uploaded = 0;

  for (const file of files) {
    const buf = fs.readFileSync(path.join(IMAGES_DIR, file));
    const objectPath = `${STORAGE_FOLDER}/${file}`;
    const ext = path.extname(file).slice(1).toLowerCase();
    const { error } = await sb.storage.from(BUCKET).upload(objectPath, buf, {
      upsert: true,
      contentType: ext === "jpg" ? "image/jpeg" : `image/${ext}`,
      cacheControl: "31536000",
    });
    if (error) {
      throw new Error(`Upload failed for ${file}: ${error.message}`);
    }
    uploaded += 1;
  }
  console.log(`Uploaded ${uploaded}/${files.length} flower images cleanly.`);
}

async function importFlowers() {
  const csvContent = fs.readFileSync(CSV_PATH, "utf8");
  const rows = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    relax_column_count: true,
  });

  const records = [];
  for (const row of rows) {
    const name = String(row.name ?? "").trim();
    const slug = String(row.slug ?? "").trim();
    if (!name || !slug) continue;

    const sellingRaw = String(row["selling price"] ?? "").trim();
    const fallbackRaw = String(row.price ?? "").trim();
    const price = Number(sellingRaw || fallbackRaw || 0);

    const primaryUrl = toStorageUrl(row.image_url);
    const allGallery = parseJsonList(row.images)
      .map((item) => toStorageUrl(String(item)))
      .filter(Boolean);
    const extraGallery = allGallery.filter((url) => url !== primaryUrl);

    const rawTags = parseJsonList(row.tags).map((t) => String(t).trim()).filter(Boolean);
    const subCategoryTag = String(row.category ?? "").trim().toLowerCase();
    const tags = Array.from(
      new Set([
        ...rawTags,
        ...(subCategoryTag && subCategoryTag !== "mixed" ? [subCategoryTag] : []),
        "flowers",
      ])
    );

    records.push({
      name,
      slug,
      description: String(row.description ?? "").trim() || null,
      price,
      sale_price: null,
      image_url: primaryUrl,
      images: extraGallery,
      is_personalizable: String(row.is_personalizable ?? "").trim().toLowerCase() === "true",
      in_stock: String(row.in_stock ?? "true").trim().toLowerCase() === "true",
      stock_quantity: Number(row.stock_quantity ?? 24) || 0,
      sku: String(row.sku ?? "").trim() || null,
      status: String(row.status ?? "published").trim() || "published",
      weight_kg: Number(row.weight_kg ?? 0) || null,
      tags,
      color_variants: parseJsonList(row.color_variants, true),
      size_variants: parseJsonList(row.size_variants, true),
      is_coming_soon: false,
    });
  }

  const { data: upserted, error: upsertErr } = await sb
    .from("products")
    .upsert(records, { onConflict: "slug" })
    .select("id, sku, slug, price, image_url");

  if (upsertErr) {
    throw new Error(`Products upsert failed: ${upsertErr.message}`);
  }
  console.log(`Upserted ${upserted.length} flower bouquets into products table.`);

  // Ensure `flowers` category exists and link every uploaded bouquet cleanly
  let { data: flowerCat } = await sb
    .from("categories")
    .select("id, slug")
    .eq("slug", "flowers")
    .maybeSingle();

  if (!flowerCat) {
    const { data: insertedCat, error: catErr } = await sb
      .from("categories")
      .insert({ name: "Flowers", slug: "flowers", kind: "practical" })
      .select("id, slug")
      .single();
    if (catErr) throw new Error(`Failed creating flowers category: ${catErr.message}`);
    flowerCat = insertedCat;
  }

  const edges = upserted.map((p) => ({
    product_id: p.id,
    category_id: flowerCat.id,
  }));

  const { error: linkErr } = await sb
    .from("product_categories")
    .upsert(edges, { onConflict: "product_id,category_id" });

  if (linkErr) {
    throw new Error(`Failed linking flower categories: ${linkErr.message}`);
  }
  console.log(`Linked ${edges.length} bouquets to category "flowers" (${flowerCat.id}).`);

  // Ensure live `site_settings.storefront_config` heroSlides.flowers is unlocked
  const { data: settingsRow } = await sb
    .from("site_settings")
    .select("value")
    .eq("key", "storefront_config")
    .maybeSingle();

  if (settingsRow?.value && typeof settingsRow.value === "object") {
    const val = { ...settingsRow.value };
    const hp = { ...(val.homepage ?? {}) };
    const slides = { ...(hp.heroSlides ?? {}) };
    if (slides.flowers) {
      const { comingSoon: _removed, ...restFlowerSlide } = slides.flowers;
      slides.flowers = {
        ...restFlowerSlide,
        shopHref: restFlowerSlide.shopHref || "/shop?category=flowers",
      };
      hp.heroSlides = slides;
      val.homepage = hp;
      await sb
        .from("site_settings")
        .upsert(
          { key: "storefront_config", value: val, updated_at: new Date().toISOString() },
          { onConflict: "key" }
        );
      console.log("Unlocked storefront_config.homepage.heroSlides.flowers -> /shop?category=flowers.");
    }
  }
}

await ensureBucket();
await uploadImages();
await importFlowers();
console.log("Flowers import complete.");
