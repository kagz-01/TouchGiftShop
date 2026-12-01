import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "AI Gift Finder Kenya — T-Gifter Concierge",
  description:
    "Describe who you are shopping for and your KES budget — get instant curated gift ideas and custom gift notes in English or Kiswahili across Kenya.",
  alternates: { canonical: `${SITE_URL}/gift-finder` },
  openGraph: {
    title: "AI Gift Finder (T-Gifter) | TouchGift Kenya",
    description:
      "Smart Kenyan gift recommendations tailored to recipient, occasion, and budget.",
    url: `${SITE_URL}/gift-finder`,
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
