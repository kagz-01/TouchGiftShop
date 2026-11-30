"use client";

import Link from "next/link";
import Image from "next/image";
import { Package, Gift, FileText } from "lucide-react";
import { formatKsh } from "@/lib/utils";
import type { CatalogProduct } from "@/app/corporate/catalog/page";

// Reuse helper functions from page (we can import them if exported) – for simplicity, duplicate implementations
function getMOQ(name: string): number {
  const t = name.toLowerCase();
  if (t.match(/clock|watch|timepiece/)) return 5;
  if (t.match(/award|trophy|plaque|crystal/)) return 10;
  if (t.match(/mug|tumbler|bottle|flask/)) return 12;
  if (t.match(/notebook|journal|planner/)) return 20;
  return 25;
}

function getBrandingMethods(name: string): string[] {
  const t = name.toLowerCase();
  const m: string[] = [];
  if (t.match(/polo|cap|hat|jacket|vest|apron|embroid/)) m.push("Embroidery");
  if (t.match(/bag|tote|hoodie|fleece|screen/)) m.push("Screen Print");
  if (t.match(/mug|bottle|tumbler|thermos|sublim/)) m.push("Sublimation");
  if (t.match(/metal|flask|pen|usb|key|steel|laser|engrav/)) m.push("Laser Engraving");
  if (t.match(/notebook|journal|leather|planner/)) m.push("Debossing");
  if (m.length === 0) m.push("Screen Print");
  return m.slice(0, 2);
}

interface CorporateProductCardProps {
  product: CatalogProduct;
  onQuote: (p: CatalogProduct) => void;
}

export default function CorporateProductCard({ product, onQuote }: CorporateProductCardProps) {
  const base = product.sale_price && product.sale_price < product.price ? product.sale_price : product.price;
  const bulkPrice = Math.round(base * 0.85);
  const moq = getMOQ(product.name);
  const methods = getBrandingMethods(product.name);

  return (
    <div className="group bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-md hover:border-amber-300 transition-all duration-200">
      {/* Image */}
      <Link href={`/product/${product.slug}`} className="block relative aspect-square bg-gray-50 overflow-hidden">
        {product.image_url ? (
          <Image src={product.image_url} alt={product.name} fill sizes="(max-width:768px) 50vw, 25vw"
            className="object-cover group-hover:scale-105 transition-transform duration-500" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Package className="w-12 h-12 text-gray-300" />
          </div>
        )}
        {/* MOQ badge */}
        <div className="absolute top-2 left-2 px-2 py-0.5 bg-amber-500 text-white text-[10px] font-bold rounded">
          MOQ: {moq}
        </div>
        {product.is_personalizable && (
          <div className="absolute top-2 right-2 px-2 py-0.5 bg-white border border-gray-200 text-gray-700 text-[10px] font-semibold rounded shadow-sm">
            Customisable
          </div>
        )}
      </Link>

      {/* Info */}
      <div className="p-3">
        <Link href={`/product/${product.slug}`}>
          <h3 className="text-sm font-semibold text-gray-900 leading-snug line-clamp-2 hover:text-amber-700 transition-colors">
            {product.name}
          </h3>
        </Link>

        {/* Branding methods */}
        <div className="flex flex-wrap gap-1 mt-1.5">
          {methods.map(m => (
            <span key={m} className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded font-medium">
              {m}
            </span>
          ))}
        </div>

        {/* Pricing */}
        <div className="mt-2.5">
          <div className="flex items-baseline justify-between mb-2">
            <div>
              <p className="text-[10px] text-gray-400 leading-none">From {moq} units</p>
              <p className="text-base font-bold text-gray-900">{formatKsh(base)}</p>
            </div>
            <p className="text-[10px] text-green-600 font-semibold bg-green-50 px-2 py-0.5 rounded-md">
              50+ units: {formatKsh(bulkPrice)}
            </p>
          </div>

          {/* Dual Action: Buy / Gift Instant + Get Quote */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Link
              href={`/product/${product.slug}`}
              className="py-2.5 px-3 min-h-[44px] bg-brand hover:bg-brand-light active:scale-95 text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 text-center"
              aria-label={`Buy or gift ${product.name}`}
            >
              <Gift className="w-3.5 h-3.5 shrink-0" />
              <span>Buy / Gift</span>
            </Link>
            <button
              type="button"
              onClick={() => onQuote(product)}
              className="py-2.5 px-3 min-h-[44px] bg-amber-50 hover:bg-amber-100 active:scale-95 text-amber-900 border border-amber-300 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 text-center"
              aria-label={`Get quote for ${product.name}`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0 text-amber-700" />
              <span>Get Quote</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
