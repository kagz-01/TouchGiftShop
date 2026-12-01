import type { Metadata } from "next";
import CorporateHero from "@/components/corporate/CorporateHero";
import CorporateSeoSection, { CORPORATE_FAQS } from "@/components/seo/CorporateSeoSection";
import JsonLd from "@/components/seo/JsonLd";
import {
  SITE_URL,
  buildCorporateServiceSchema,
  buildBreadcrumbSchema,
  buildFaqSchema,
} from "@/lib/seo-schema";
import { getSiteConfig } from "@/lib/site-config";
import { sellerConfig } from "@/lib/invoicing";

export async function generateMetadata(): Promise<Metadata> {
  const { config } = await getSiteConfig();
  return {
    title: config.seo.corporateTitle,
    description: config.seo.corporateDescription,
    keywords: [
      "corporate gifting Kenya",
      "branded corporate gifts Nairobi",
      "corporate gift hampers Kenya",
      "client appreciation gifts Nairobi",
      "employee onboarding kits Kenya",
      "custom promotional merchandise Nairobi",
      "corporate bulk gifts Kenya",
    ],
    alternates: {
      canonical: `${SITE_URL}/corporate`,
    },
    openGraph: {
      title: `${config.seo.corporateTitle} | TouchGift`,
      description: config.seo.corporateDescription,
      url: `${SITE_URL}/corporate`,
      type: "website",
    },
  };
}

export default function CorporateHomePage() {
  const { vatRegistered, vatRate } = sellerConfig();
  return (
    <>
      <JsonLd
        data={[
          buildCorporateServiceSchema(),
          buildBreadcrumbSchema([
            { name: "Home", url: "/" },
            { name: "Corporate Gifting", url: "/corporate" },
          ]),
          buildFaqSchema(CORPORATE_FAQS),
        ]}
      />
      <CorporateHero vatRegistered={vatRegistered} vatRate={vatRate} />
      <CorporateSeoSection />
    </>
  );
}
