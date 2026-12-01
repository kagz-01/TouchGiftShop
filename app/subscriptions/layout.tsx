import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Gift Subscriptions Kenya — Automated Milestone Gifting",
  description:
    "Schedule recurring flowers, fresh fruit boxes, or birthday & anniversary surprises delivered on time across Nairobi and Kenya.",
  alternates: { canonical: `${SITE_URL}/subscriptions` },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
