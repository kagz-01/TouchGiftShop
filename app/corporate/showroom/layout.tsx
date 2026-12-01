import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Corporate Virtual Gift Showroom Kenya",
  description:
    "Preview branded corporate gift boxes, luxury executive sets & custom merchandise before requesting a bulk quote in Nairobi.",
  alternates: { canonical: `${SITE_URL}/corporate/showroom` },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
