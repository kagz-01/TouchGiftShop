import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Corporate Team Gift Pools Kenya",
  description:
    "Run collaborative workplace milestone & farewell gift pools with company matching across Kenyan teams.",
  alternates: { canonical: `${SITE_URL}/corporate/pools` },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
