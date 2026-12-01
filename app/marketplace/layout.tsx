import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Kenya Gift Marketplace — Curated Hampers & Local Artisans",
  description:
    "Discover independent gift hampers, personalized creations & curated local sets available for Nairobi same-day delivery.",
  alternates: { canonical: `${SITE_URL}/marketplace` },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
