import type { Product } from "@/lib/types";
import { SHOP_LOCATION } from "@/lib/delivery";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://touchgiftshop.co.ke";

export function buildLocalBusinessSchema(supportEmail = "info@touchgiftshop.co.ke") {
  return {
    "@context": "https://schema.org",
    "@type": ["Store", "LocalBusiness"],
    "@id": `${SITE_URL}/#organization`,
    name: "TouchGift",
    legalName: process.env.NEXT_PUBLIC_LEGAL_ENTITY_NAME || "Touchline Branding",
    url: SITE_URL,
    logo: `${SITE_URL}/logo/logo.webp`,
    image: `${SITE_URL}/logo/logo.webp`,
    description:
      "Kenya's curated online gift shop in Nairobi offering same-day Nairobi gift delivery, custom hamper building, branded corporate gifting, group gift pools, fresh flowers, perfumes, fruits, wines, and digital gift cards.",
    telephone: "+254184831897",
    email: supportEmail,
    priceRange: "KES 160 - KES 50,000",
    currenciesAccepted: "KES",
    paymentAccepted: "M-Pesa, Visa, Mastercard, Corporate Invoice",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Viewpark Towers, Utalii Street",
      addressLocality: "Nairobi",
      addressRegion: "Nairobi County",
      addressCountry: "KE",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: SHOP_LOCATION.lat,
      longitude: SHOP_LOCATION.lng,
    },
    areaServed: [
      { "@type": "City", name: "Nairobi" },
      { "@type": "Country", name: "Kenya" },
    ],
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "08:00",
        closes: "19:15",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Saturday"],
        opens: "09:00",
        closes: "17:00",
      },
    ],
    sameAs: [
      "https://www.instagram.com/touchgiftshop?igsh=MXR2MWV5NGp3dnoxcg==",
      "https://www.facebook.com/share/185SzXR7nv/",
      "https://www.tiktok.com/@touchgiftshop001?_r=1&_t=ZS-98d5B03EZMr",
    ],
  };
}

export function buildWebSiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: "TouchGift",
    url: SITE_URL,
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/shop?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildFaqSchema(faqs: Array<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.answer,
      },
    })),
  };
}

export function buildBreadcrumbSchema(items: Array<{ name: string; url: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url.startsWith("http") ? item.url : `${SITE_URL}${item.url}`,
    })),
  };
}

export function buildProductSchema(
  product: Product,
  reviewStats?: { average: number; count: number } | null
) {
  const effectivePrice = product.sale_price ?? product.price;
  const images = [product.image_url, ...(product.images ?? [])].filter(
    (x): x is string => Boolean(x)
  );

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description:
      product.seo_description ||
      product.description ||
      `Send ${product.name} with same-day delivery in Nairobi and next-day delivery across Kenya from TouchGift.`,
    sku: product.sku || product.id,
    image: images.length > 0 ? images : [`${SITE_URL}/logo/logo.webp`],
    brand: {
      "@type": "Brand",
      name: "TouchGift",
    },
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/product/${product.slug || product.id}`,
      priceCurrency: "KES",
      price: Number(effectivePrice).toFixed(2),
      availability: product.in_stock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": `${SITE_URL}/#organization` },
      areaServed: { "@type": "Country", name: "Kenya" },
    },
    ...(reviewStats && reviewStats.count > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(reviewStats.average).toFixed(1),
            reviewCount: reviewStats.count,
          },
        }
      : {}),
  };
}

export function buildCorporateServiceSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    serviceType: "Corporate Gifting, Branded Hampers & Bulk Merchandising",
    name: "TouchGift Corporate Gifting Kenya",
    provider: { "@id": `${SITE_URL}/#organization` },
    areaServed: [
      { "@type": "City", name: "Nairobi" },
      { "@type": "Country", name: "Kenya" },
    ],
    description:
      "End-to-end corporate gifting in Kenya: custom branded gift hampers, employee milestone packs, client appreciation gifts, proforma VAT invoices, digital bulk gift cards, and multi-address Nairobi & nationwide courier delivery.",
    url: `${SITE_URL}/corporate`,
  };
}
