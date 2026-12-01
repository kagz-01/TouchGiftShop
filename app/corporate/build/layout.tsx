import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Corporate Bulk Hamper Builder Kenya",
  description:
    "Assemble custom branded hampers in bulk for staff onboarding, client appreciation & events across Nairobi and Kenya with VAT proforma quotes.",
  alternates: { canonical: `${SITE_URL}/corporate/build` },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
