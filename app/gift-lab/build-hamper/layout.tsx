import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Build a Custom Gift Hamper in Kenya",
  description:
    "Curate your own keepsake gift box, woven artisan basket, or eco-tote in Nairobi. Add perfumes, wines, fresh fruits, personalized items & a handwritten card.",
  alternates: { canonical: `${SITE_URL}/gift-lab/build-hamper` },
  openGraph: {
    title: "Build a Custom Gift Hamper | TouchGift Kenya",
    description:
      "Design a one-of-a-kind custom gift hamper with same-day Nairobi delivery and photo proof.",
    url: `${SITE_URL}/gift-lab/build-hamper`,
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
