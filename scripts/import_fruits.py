#!/usr/bin/env python3
"""
TouchGift — Fruits & Hampers Catalog Importer
==============================================
Steps:
  1. Ensure 'products' storage bucket exists
  2. Upload all WebP images from catalog/fruit-images/
     to products/fruits/ in Supabase Storage
  3. Upsert all 40 products from catalog/fruits-catalog.csv
  4. Link categories  (FRT → fruits, HMP → fruits + gift-sets)

Run from project root:
  python3 scripts/import_fruits.py
"""

import csv
import json
import os
import re
import sys
from pathlib import Path

from dotenv import load_dotenv
load_dotenv(".env.local")

SUPABASE_URL     = os.environ["NEXT_PUBLIC_SUPABASE_URL"]
SUPABASE_SERVICE = os.environ["SUPABASE_SERVICE_ROLE_KEY"]

from supabase import create_client, Client
sb: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE)

sys.path.insert(0, str(Path(__file__).resolve().parent))
from link_categories import link_categories  # noqa: E402

# ── Config ──────────────────────────────────────────────────────────────
CSV_FILE   = Path("catalog/fruits-catalog.csv")
IMAGES_DIR = Path("catalog/fruit-images")
BUCKET     = "products"
FOLDER     = "fruits"
BATCH_SIZE = 50

STORAGE_BASE = f"{SUPABASE_URL}/storage/v1/object/public/{BUCKET}/{FOLDER}"

# ── Step 1: Ensure bucket ────────────────────────────────────────────────
def ensure_bucket():
    print(f"\n── Step 1: Ensuring storage bucket '{BUCKET}' ──")
    try:
        buckets = sb.storage.list_buckets()
        names = [b.name for b in buckets]
        if BUCKET not in names:
            sb.storage.create_bucket(BUCKET, options={"public": True})
            print(f"  ✅  Bucket '{BUCKET}' created (public)")
        else:
            print(f"  ✅  Bucket '{BUCKET}' already exists")
    except Exception as e:
        print(f"  ❌  Bucket check failed: {e}")
        sys.exit(1)

# ── Step 2: Upload images ────────────────────────────────────────────────
def upload_images():
    print(f"\n── Step 2: Uploading images to {BUCKET}/{FOLDER}/ ──")
    webp_files = sorted(IMAGES_DIR.glob("*.webp"))
    total = len(webp_files)
    print(f"  Found {total} WebP files to upload\n")

    ok = skipped = errors = 0

    for i, path in enumerate(webp_files, 1):
        dest_path = f"{FOLDER}/{path.name}"

        try:
            with open(path, "rb") as f:
                data = f.read()

            # Check if already uploaded (upsert=True overwrites)
            sb.storage.from_(BUCKET).upload(
                dest_path,
                data,
                file_options={"content-type": "image/webp", "upsert": "true"},
            )
            ok += 1
            print(f"  [{i:>4}/{total}] ✅  {path.name}")
        except Exception as e:
            errors += 1
            print(f"  [{i:>4}/{total}] ❌  {path.name}: {e}")

    print(f"\n  Done uploading: {ok} uploaded | {skipped} skipped | {errors} errors")

# ── Helpers ──────────────────────────────────────────────────────────────
def parse_json_field(value: str, as_objects: bool = False) -> list:
    if not value or value.strip() in ("", "[]"):
        return []
    try:
        parsed = json.loads(value.strip())
        parsed_list = parsed if isinstance(parsed, list) else []
    except Exception:
        parsed_list = re.findall(r'"([^"]+)"', value)
    if as_objects and parsed_list and isinstance(parsed_list[0], str):
        return [{"name": item} for item in parsed_list]
    return parsed_list

def to_bool(value: str) -> bool:
    return value.strip().lower() in ("true", "1", "yes")

def build_image_url(sku: str) -> str | None:
    """
    Main image: e.g. FRT-001-kiwi.webp
    The CSV already stores the filename in image_url column but we prefer
    to look it up from IMAGES_DIR so the URL is the Supabase storage URL.
    Glob pattern: FRT-001-*.webp (the first match that has NO extra index).
    """
    if not sku:
        return None
    # Primary = files that match SKU-*.webp but NOT SKU-01-*.webp pattern
    candidates = sorted(IMAGES_DIR.glob(f"{sku}-*.webp"))
    # Filter out "extra" images (those whose stem has -01, -02 … after SKU)
    primary = [
        p for p in candidates
        if not re.search(rf"^{re.escape(sku)}-\d{{2}}", p.stem)
    ]
    if primary:
        return f"{STORAGE_BASE}/{primary[0].name}"
    # Fallback: any match
    if candidates:
        return f"{STORAGE_BASE}/{candidates[0].name}"
    return None

def build_images_array(sku: str) -> list[str]:
    """
    Extra images: FRT-001-01-kiwi.webp, FRT-001-02-kiwi.webp …
    """
    if not sku:
        return []
    extras = sorted(
        p for p in IMAGES_DIR.glob(f"{sku}-*.webp")
        if re.search(rf"^{re.escape(sku)}-\d{{2}}", p.stem)
    )
    return [f"{STORAGE_BASE}/{p.name}" for p in extras]

# ── Step 3: Import catalog ───────────────────────────────────────────────
def import_catalog():
    print(f"\n── Step 3: Importing catalog from {CSV_FILE} ──")

    with open(CSV_FILE, newline="", encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))

    total = len(rows)
    print(f"  {total} rows found in CSV\n")

    ok = skipped = errors = 0
    batch = []

    def flush(batch):
        if not batch:
            return 0, 0
        try:
            sb.table("products").upsert(
                batch, on_conflict="slug", returning="minimal"
            ).execute()
            return len(batch), 0
        except Exception as e:
            print(f"  BATCH ERROR: {e}")
            return 0, len(batch)

    for i, row in enumerate(rows, 1):
        name = row.get("name", "").strip()
        slug = row.get("slug", "").strip()

        if not name or not slug:
            skipped += 1
            print(f"  [{i:>3}/{total}] SKIP  (no name/slug)")
            continue

        sku = row.get("sku", "").strip()

        # Selling price first, fall back to price column
        selling  = row.get("selling price", "").strip()
        supplier = row.get("price", "").strip()
        try:
            price = float(selling) if selling else float(supplier or 0)
        except ValueError:
            price = 0.0

        try:
            weight = float(row.get("weight_kg", 0) or 0) or None
        except ValueError:
            weight = None
        try:
            stock_qty = int(row.get("stock_quantity", 0) or 0)
        except ValueError:
            stock_qty = 0

        # Images — use Supabase storage URLs for FRT-* SKUs
        # Hampers (HMP-FRT-*) have no images in folder → image_url stays None
        image_url  = build_image_url(sku)
        images_arr = build_images_array(sku)

        record = {
            "name":              name,
            "slug":              slug,
            "description":       row.get("description", "").strip() or None,
            "price":             price,
            "sale_price":        None,
            "image_url":         image_url,
            "images":            images_arr,
            "is_personalizable": to_bool(row.get("is_personalizable", "False")),
            "in_stock":          to_bool(row.get("in_stock", "True")),
            "stock_quantity":    stock_qty,
            "sku":               sku or None,
            "status":            row.get("status", "published").strip() or "published",
            "weight_kg":         weight,
            "tags":              parse_json_field(row.get("tags", "")),
            "color_variants":    parse_json_field(row.get("color_variants", ""), as_objects=True),
            "size_variants":     parse_json_field(row.get("size_variants", ""), as_objects=True),
        }

        batch.append(record)
        print(f"  [{i:>3}/{total}] QUEUED  {sku or '(no-sku)':12s}  {name[:45]}")

        if len(batch) >= BATCH_SIZE:
            b_ok, b_err = flush(batch)
            ok += b_ok; errors += b_err
            batch = []
            print(f"  → Batch of {BATCH_SIZE} upserted")

    b_ok, b_err = flush(batch)
    ok += b_ok; errors += b_err

    print(f"\n  Done importing: {ok} upserted | {skipped} skipped | {errors} errors")

# ── Run all steps ────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("=" * 60)
    print("  TouchGift — Fruits & Hampers Catalog Import")
    print("=" * 60)

    ensure_bucket()
    upload_images()
    import_catalog()
    link_categories()

    print("\n" + "=" * 60)
    print("  All done! Fruits are live in Supabase.")
    print(f"  Images at: {STORAGE_BASE}/")
    print("=" * 60)
