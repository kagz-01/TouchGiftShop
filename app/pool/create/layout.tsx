import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Pool a Gift Kenya — Group Gifting via M-Pesa",
  description:
    "Start a shared group gift pool for birthdays, weddings, baby showers & office farewells in Kenya. Invite friends to chip in together via M-Pesa.",
  alternates: { canonical: `${SITE_URL}/pool/create` },
  openGraph: {
    title: "Group Gift Pools in Kenya | TouchGift",
    description:
      "Chip in together via M-Pesa or card to send a bigger, unforgettable gift.",
    url: `${SITE_URL}/pool/create`,
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
