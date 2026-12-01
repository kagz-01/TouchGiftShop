import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Corporate Promo Merchandise & Branded Catalog Kenya",
  description:
    "Browse wholesale corporate merchandise ready for your company logo: branded drinkware, executive notebooks, apparel, trophies & bulk gifts in Nairobi, Kenya.",
  alternates: { canonical: `${SITE_URL}/corporate/catalog` },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
