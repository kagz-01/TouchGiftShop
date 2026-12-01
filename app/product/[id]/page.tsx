import Image from "next/image";
import Link from "next/link";
import { formatKsh } from "@/lib/utils";
import type { Product } from "@/lib/types";
import AddToCartButton from "@/components/product/AddToCartButton";
import ProductAIHelper from "@/components/product/ProductAIHelper";
import WishlistButton from "@/components/product/WishlistButton";
import ProductReviews from "@/components/reviews/ProductReviews";
import ProductGallery from "@/components/product/ProductGallery";
import { ArrowLeft, Zap, Camera, EyeOff, CheckCircle, ShoppingBag, Building2 } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase";
import { optimizeImageUrl, optimizeImageArray } from "@/lib/image-url";
import JsonLd from "@/components/seo/JsonLd";
import { SITE_URL, buildProductSchema, buildBreadcrumbSchema } from "@/lib/seo-schema";

/* generateMetadata() and the page body both need the product, and without this
   each one issued its own Supabase round-trip — two identical queries per
   product page view. React 18.3.1 in this build does not export cache(), so a
   short-TTL memo collapses them to one. 60s matches the homepage revalidate;
   admin edits go through revalidatePath, and the worst case is a product edit
   appearing within a minute. */
const productMemo = new Map<string, { at: number; product: Product | null }>();
const MEMO_TTL_MS = 60_000;
const MEMO_MAX = 500;

async function getProduct(id: string): Promise<Product | null> {
  const hit = productMemo.get(id);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit.product;

  const product = await fetchProduct(id);

  if (productMemo.size >= MEMO_MAX) {
    // cheap eviction: drop the oldest entry
    const oldest = productMemo.keys().next().value;
    if (oldest !== undefined) productMemo.delete(oldest);
  }
  productMemo.set(id, { at: Date.now(), product });
  return product;
}

async function fetchProduct(id: string): Promise<Product | null> {
  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    let query = supabaseAdmin.from("products").select("*").eq("status", "published");
    if (isUuid) {
      query = query.eq("id", id);
    } else {
      query = query.eq("slug", id);
    }
    const { data, error } = await query.single();
    if (error || !data) return null;
    return data as Product;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const product = await getProduct(params.id);

  // Throw here, not in the page: this await is long enough that Next flushes
  // the streaming shell (status 200) first, and a later notFound() can no
  // longer downgrade the response to 404. getProduct never throws.
  if (!product) notFound();

  const effectivePrice = product.sale_price ?? product.price;
  const canonicalUrl = `${SITE_URL}/product/${product.slug || product.id}`;
  const description =
    product.seo_description ||
    product.description?.slice(0, 155) ||
    `Send ${product.name} (KES ${effectivePrice.toLocaleString()}) in Kenya. Same-day delivery in Nairobi, next-day nationwide.`;
  const ogImages = product.image_url ? [{ url: optimizeImageUrl(product.image_url, 1200) || product.image_url, alt: product.name }] : [];

  return {
    title: product.seo_title || `${product.name} — Kenya Gift Delivery`,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${product.name} | TouchGift Kenya`,
      description,
      url: canonicalUrl,
      ...(ogImages.length > 0 ? { images: ogImages } : {}),
    },
  };
}

function StructuredDescription({ text }: { text: string }) {
  if (!text) return null;

  // ── Perfume Format Parsing ──
  // Check if it follows the exact fragrance description pattern from the CSV
  if (text.includes("is for") && text.includes("Notes lean")) {
    let hook = "";
    let whoFor = "";
    let notes = "";
    let bestFor = "";
    let ifYouLike = "";
    let whyBuy = "";
    
    // The hook is usually the first sentence.
    const firstPeriod = text.indexOf(".");
    if (firstPeriod !== -1) {
      hook = text.substring(0, firstPeriod + 1).trim();
    }
    
    // Who it's for
    const isForMatch = text.match(/is for (.*?)\./);
    if (isForMatch) whoFor = isForMatch[1].trim();
    
    // Notes
    const notesMatch = text.match(/Notes lean (.*?)\./);
    if (notesMatch) notes = notesMatch[1].trim();
    
    // Best for
    const bestForMatch = text.match(/Best for (.*?)\./);
    if (bestForMatch) bestFor = bestForMatch[1].trim();
    
    // If you like
    const likeMatch = text.match(/If you like (.*?)\./);
    if (likeMatch) ifYouLike = likeMatch[1].trim();
    
    // Why buy (usually the last sentence, after "If you like..." or at the end)
    const sentences = text.split(". ").map(s => s.trim()).filter(Boolean);
    whyBuy = sentences[sentences.length - 1];
    if (!whyBuy.endsWith(".")) whyBuy += ".";

    return (
      <div className="space-y-5">
        {hook && (
          <p className="text-[15px] font-medium italic text-brand-deep dark:text-white/90">
            {hook}
          </p>
        )}
        
        {whoFor && (
          <div>
            <p className="text-[12px] font-semibold text-brand-muted uppercase tracking-wider mb-1">Who it's for</p>
            <p className="text-sm text-brand-deep/80 dark:text-white/70">{whoFor}.</p>
          </div>
        )}
        
        {notes && (
          <div>
            <p className="text-[12px] font-semibold text-brand-muted uppercase tracking-wider mb-1">Notes</p>
            <div className="flex flex-wrap gap-2 mt-1.5">
              {notes.replace(/and/g, "·").split(/·|,/).map(n => n.trim()).filter(Boolean).map(note => (
                <span key={note} className="text-[12px] font-semibold bg-brand/10 dark:bg-brand/20 border border-brand/20 text-brand dark:text-brand-light px-2 py-1 rounded-md">
                  {note}
                </span>
              ))}
            </div>
          </div>
        )}
        
        {bestFor && (
          <div>
            <p className="text-[12px] font-semibold text-brand-muted uppercase tracking-wider mb-1">Best worn</p>
            <p className="text-sm text-brand-deep/80 dark:text-white/70">{bestFor}.</p>
          </div>
        )}
        
        {ifYouLike && (
          <div>
            <p className="text-[12px] font-semibold text-brand-muted uppercase tracking-wider mb-1">If you like</p>
            <p className="text-sm text-brand-deep/80 dark:text-white/70">{ifYouLike}.</p>
          </div>
        )}
        
        {whyBuy && whyBuy !== hook && (
          <div className="pt-2 mt-2 border-t border-black/5 dark:border-white/10">
            <p className="text-[12px] font-semibold text-brand-muted uppercase tracking-wider mb-1">Why gift them</p>
            <p className="text-sm text-brand-deep/80 dark:text-white/70">{whyBuy}</p>
          </div>
        )}
      </div>
    );
  }

  // ── Standard Format Parsing ──
  let mainText = text;
  let features: string[] = [];

  if (text.includes("Features:")) {
    const parts = text.split("Features:");
    mainText = parts[0].trim();
    features = parts[1]
      .split(/(?:\. | - )/)
      .map((f) => f.replace(/&amp;/g, "&").trim())
      .filter((f) => f.length > 3);
  } else if (text.length > 200) {
    const sentences = text.split(". ");
    mainText = sentences.slice(0, 2).join(". ") + ".";
    features = sentences
      .slice(2)
      .map((s) => s.trim())
      .filter((s) => s.length > 3);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-brand-muted leading-relaxed">{mainText}</p>
      {features.length > 0 && (
        <ul className="space-y-2">
          {features.map((feature, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm text-brand-muted">
              <CheckCircle className="w-4 h-4 text-brand flex-shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                {feature.endsWith(".") ? feature : feature + "."}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default async function ProductPage({
  params,
}: {
  params: { id: string };
}) {
  const product = await getProduct(params.id);

  // Must be a real 404 — returning 200 with a "not found" body tells Google to
  // index every missing product URL.
  if (!product) notFound();

  const PERSONALIZE_KEYWORDS = [
    "custom", "personali", "engrav", "monogram", "bespoke",
    "print", "logo", "name on", "your text", "your photo",
    "your message", "inscri", "embroid",
  ];
  const haystack = `${product.name} ${product.description ?? ""}`.toLowerCase();
  const autoPersonalizable =
    product.is_personalizable || PERSONALIZE_KEYWORDS.some((kw) => haystack.includes(kw));

  return (
    <div className="min-h-screen section-theme-a">
      <JsonLd
        data={[
          buildProductSchema(product),
          buildBreadcrumbSchema([
            { name: "Home", url: "/" },
            { name: "Shop Gifts", url: "/shop" },
            { name: product.name, url: `/product/${product.slug || product.id}` },
          ]),
        ]}
      />
      {/* ── Top bar ── */}
      <div className="bg-white dark:bg-[#0B0B0E] border-b border-black/5 dark:border-white/10 sticky top-0 z-30">
        <div className="page-container-capped py-3 flex items-center gap-3">
          <Link
            href="/shop"
            className="flex items-center gap-2 text-sm text-brand-muted hover:text-brand dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Shop</span>
          </Link>
          <span className="text-black/15 dark:text-white/20 hidden sm:inline">/</span>
          <span className="text-sm text-brand-deep dark:text-white font-medium truncate max-w-[200px] hidden sm:inline">
            {product.name}
          </span>
        </div>
      </div>

      {/* ── Main grid ── */}
      <div className="page-container-capped py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 xl:gap-16 items-start">

          {/* ── Gallery ── */}
          <ProductGallery
            productName={product.name}
            image_url={optimizeImageUrl(product.image_url, 1200) ?? null}
            images={optimizeImageArray(product.images, 1200)}
            in_stock={product.in_stock}
            is_personalizable={autoPersonalizable}
            materialType={
              product.material_type ??
              (() => {
                const t = [...(product.tags ?? []), product.category ?? "", product.name].join(" ").toLowerCase();

                // Large format print (banners, flags, displays, tents) — check FIRST
                if (
                  t.includes("banner") || t.includes("roll-up") || t.includes("rollup") ||
                  t.includes("x-banner") || t.includes("media wall") || t.includes("pop-up") ||
                  t.includes("a-frame") || t.includes("gazebo") || t.includes("tent") ||
                  t.includes("flag") || t.includes("bunting") || t.includes("display") ||
                  t.includes("sail banner") || t.includes("feather") || t.includes("lectern") ||
                  t.includes("table cloth") || t.includes("table skirt") || t.includes("chair cover") ||
                  t.includes("table textile") || t.includes("table runner") || t.includes("desk pad")
                ) return "largeformat";

                // Apparel & Wearables
                if (
                  t.includes("polo") || t.includes("shirt") || t.includes("hoodie") ||
                  t.includes("overall") || t.includes("coverall") || t.includes("conti") ||
                  t.includes("workwear") || t.includes("vest") || t.includes("jacket") ||
                  t.includes("parka") || t.includes("puffer") || t.includes("softshell") ||
                  t.includes("varsity") || t.includes("blazer") || t.includes("bodywarmer") ||
                  t.includes("apron") || t.includes("beanie") || t.includes("cap") ||
                  t.includes("hat") || t.includes("trucker") || t.includes("snapback") ||
                  t.includes("bucket hat") || t.includes("visor") || t.includes("safari") ||
                  t.includes("sock") || t.includes("mask") || t.includes("sweatshirt") ||
                  t.includes("t-shirt") || t.includes("tshirt") || t.includes("apparel") ||
                  t.includes("wristband") || t.includes("lanyard") || t.includes("backpack") ||
                  t.includes("sash") || t.includes("bib") || t.includes("scrub") ||
                  t.includes("hi-vis") || t.includes("high vis") || t.includes("reflective") ||
                  t.includes("security") || t.includes("chef") || t.includes("dust coat") ||
                  t.includes("chino") || t.includes("cargo") || t.includes("trouser") ||
                  t.includes("pants") || t.includes("jogger") || t.includes("tactical") ||
                  t.includes("sportswear") || t.includes("quarter-zip") || t.includes("fleece")
                ) return "apparel";

                // Bags, Totes, Fabric items
                if (
                  t.includes("tote") || t.includes("duffel") || t.includes("messenger") ||
                  t.includes("drawstring") || t.includes("cooler bag") || t.includes("laptop bag") ||
                  t.includes("fabric") || t.includes("cotton") || t.includes("canvas") ||
                  t.includes("jute") || t.includes("non-woven") || t.includes("polyester") ||
                  t.includes("blanket") || t.includes("throw") || t.includes("towel") ||
                  t.includes("beach") || t.includes("picnic") || t.includes("travel kit")
                ) return "fabric";

                // Umbrellas
                if (t.includes("umbrella") || t.includes("golf umbrella") || t.includes("compact")) return "umbrella";

                // Drinkware
                if (
                  t.includes("mug") || t.includes("tumbler") || t.includes("bottle") ||
                  t.includes("thermos") || t.includes("drinkware") || t.includes("cup") ||
                  t.includes("flask")
                ) return "drinkware";

                // Leather / Notebooks
                if (
                  t.includes("leather") || t.includes("notebook") || t.includes("journal") ||
                  t.includes("planner") || t.includes("diary") || t.includes("card holder")
                ) return "leather";

                // Metal / Tech
                if (
                  t.includes("metal") || t.includes("steel") || t.includes("pen") ||
                  t.includes("engraving") || t.includes("usb") || t.includes("power bank") ||
                  t.includes("keychain") || t.includes("charger") || t.includes("speaker") ||
                  t.includes("phone case") || t.includes("stress ball") || t.includes("frisbee") ||
                  t.includes("golf ball")
                ) return "metal";

                // Wood
                if (t.includes("wood") || t.includes("bamboo") || t.includes("timber")) return "wood";

                // Glass / Acrylic
                if (t.includes("glass") || t.includes("crystal") || t.includes("acrylic")) return "glass";

                return "default";
              })()
            }
          />

          {/* ── Details panel ── */}
          <div className="space-y-5 lg:sticky lg:top-20">

            {/* Title & price */}
            <div>
              {product.category && (
                <p className="text-[12px] font-semibold text-brand/70 dark:text-white/60 uppercase tracking-wider mb-2">
                  {product.category.replace(/-/g, " ")}
                </p>
              )}
              <h1 className="font-display text-2xl md:text-3xl font-bold text-brand-deep dark:text-white leading-tight mb-3">
                {product.name}
              </h1>
              <div className="flex items-baseline gap-3">
                {product.sale_price && product.sale_price < product.price ? (
                  <>
                    <span className="text-3xl font-bold text-red-500">{formatKsh(product.sale_price)}</span>
                    <span className="text-xl text-gray-400 line-through">{formatKsh(product.price)}</span>
                    <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-bold">
                      Save {Math.round(((product.price - product.sale_price) / product.price) * 100)}%
                    </span>
                  </>
                ) : (
                  <span className="text-3xl font-bold text-brand-deep dark:text-white">{formatKsh(product.price)}</span>
                )}
                {!product.in_stock && (
                  <span className="text-sm text-red-500 font-semibold">Out of stock</span>
                )}
              </div>
            </div>

            {/* Color Variants */}
            {product.color_variants && product.color_variants.length > 0 && (
              <div>
                <p className="text-[12px] font-semibold text-brand-muted uppercase tracking-wider mb-2">Color</p>
                <div className="flex flex-wrap gap-2">
                  {product.color_variants.map((cv, i) => (
                    <button
                      key={i}
                      className="flex items-center gap-2 px-3 py-2 border border-black/10 dark:border-white/15 rounded-xl text-sm font-medium hover:border-brand hover:bg-brand/5 transition-colors"
                    >
                      <span className="w-4 h-4 rounded-full border border-gray-200" style={{ backgroundColor: cv.name.toLowerCase() }} />
                      {cv.name}
                      {cv.priceOverride && (
                        <span className="text-xs text-brand font-bold">{formatKsh(cv.priceOverride)}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Size Variants */}
            {product.size_variants && product.size_variants.length > 0 && (
              <div>
                <p className="text-[12px] font-semibold text-brand-muted uppercase tracking-wider mb-2">Size</p>
                <div className="flex flex-wrap gap-2">
                  {product.size_variants.map((sv, i) => (
                    <button
                      key={i}
                      className="flex items-center gap-2 px-4 py-2 border border-black/10 dark:border-white/15 rounded-xl text-sm font-medium hover:border-brand hover:bg-brand/5 transition-colors"
                    >
                      {sv.name}
                      {sv.priceOverride && (
                        <span className="text-xs text-brand font-bold">{formatKsh(sv.priceOverride)}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Tags */}
            {product.tags && product.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {product.tags.map((tag) => (
                  <span key={tag} className="text-[12px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Trust pills */}
            <div className="flex flex-wrap gap-2">
              {[
                { icon: <Zap className="w-3.5 h-3.5 text-gold-dark" />, label: "Same-day delivery" },
                { icon: <Camera className="w-3.5 h-3.5 text-brand" />, label: "Photo proof" },
                { icon: <EyeOff className="w-3.5 h-3.5 text-brand-muted" />, label: "Anonymous option" },
              ].map((pill, i) => (
                <div
                  key={i}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-black/8 rounded-full text-[12px] font-semibold text-brand-muted shadow-sm"
                >
                  {pill.icon}
                  {pill.label}
                </div>
              ))}
            </div>

            {/* Description */}
            {product.description && (
              <div className="bg-white dark:bg-white/5 rounded-2xl border border-black/6 dark:border-white/10 p-5">
                <p className="text-[12px] font-semibold text-brand-muted uppercase tracking-wider mb-3">
                  About this gift
                </p>
                <StructuredDescription text={product.description} />
              </div>
            )}

            {/* Add to cart button */}
            <AddToCartButton product={product} />

            {/* Corporate Bulk Awareness Banner */}
            <Link
              href={`/corporate/catalog?q=${encodeURIComponent(product.name)}`}
              className="group flex items-center gap-3.5 bg-gradient-to-r from-slate-900 to-slate-800 dark:from-white/5 dark:to-white/3 border border-slate-700/60 dark:border-white/10 hover:border-amber-500/40 rounded-2xl p-3.5 transition-all min-h-[44px]"
            >
              <div className="w-10 h-10 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-amber-500/20 transition-colors">
                <Building2 className="w-5 h-5 inline-block" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-amber-400 group-hover:text-amber-300 transition-colors">
                  Need this in bulk?
                </p>
                <p className="text-[12px] text-slate-400 dark:text-white/40 leading-snug mt-0.5">
                  Brand with your logo · Bulk names · Invoice / LPO · From 10 units
                </p>
              </div>
              <span className="text-[12px] font-bold px-2.5 py-1 bg-amber-500/10 text-amber-400 rounded-lg border border-amber-500/20 whitespace-nowrap group-hover:bg-amber-500/20 transition-colors">
                Get Quote →
              </span>
            </Link>

            {/* Add to wishlist */}
            <WishlistButton productId={product.id} />

            {/* AI Helper */}
            <ProductAIHelper productName={product.name} productId={product.id} />

            {/* Gift Lab upsell */}
            <div className="bg-white dark:bg-white/5 border border-black/6 dark:border-white/10 rounded-2xl p-4 flex items-center gap-4">
              <div className="w-10 h-10 bg-brand/8 dark:bg-brand/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <ShoppingBag className="w-5 h-5 text-brand" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-brand-deep">Want to add more items?</p>
                <p className="text-xs text-brand-muted">Build a custom hamper with this + other gifts.</p>
              </div>
              <Link
                href="/gift-lab/build-hamper"
                className="flex-shrink-0 px-3 py-1.5 text-xs font-bold text-brand bg-brand/8 rounded-xl hover:bg-brand/15 transition-colors"
              >
                Build →
              </Link>
            </div>

            {/* Guarantees strip */}
            <div className="bg-gradient-to-br from-brand-dark to-brand rounded-2xl p-5 space-y-3">
              {[
                "On-time delivery or it's free",
                "Photo proof before dispatch",
                "Your identity stays private",
              ].map((g, i) => (
                <div key={i} className="flex items-center gap-3">
                  <CheckCircle className="w-4 h-4 text-gold flex-shrink-0" />
                  <p className="text-sm text-white/85">{g}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Reviews ── */}
        <div className="mt-16">
          <ProductReviews productId={product.id} />
        </div>
      </div>
    </div>
  );
}
