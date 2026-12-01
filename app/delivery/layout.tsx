import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Gift Delivery Policy — Same-Day Nairobi & Next-Day Kenya",
  description:
    "Transparent gift delivery timelines & rates across Nairobi metro, Mombasa, Kisumu, Nakuru, Eldoret & nationwide in Kenya.",
  alternates: { canonical: `${SITE_URL}/delivery` },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
