import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Digital Gift Cards Kenya — Instant M-Pesa Delivery",
  description:
    "Send a TouchGift digital gift card in Kenya instantly or schedule for birthdays, weddings & corporate rewards. Pay via M-Pesa or Visa/Mastercard.",
  alternates: { canonical: `${SITE_URL}/gift-cards` },
  openGraph: {
    title: "Digital Gift Cards Kenya | TouchGift",
    description:
      "Let them choose from 700+ gifts. Instant WhatsApp/email digital gift card valid across Nairobi and Kenya.",
    url: `${SITE_URL}/gift-cards`,
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
