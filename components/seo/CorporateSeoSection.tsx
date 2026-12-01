import Link from "next/link";

export const CORPORATE_FAQS = [
  {
    question: "How do minimum order quantities (MOQ) and bulk pricing work for corporate gifts in Kenya?",
    answer:
      "Volume discounts start from 10+ units with tiered pricing at 25, 50, and 100+ gifts. You can mix curated hampers or request custom branded merchandise quotes directly from our corporate catalog.",
  },
  {
    question: "Can TouchGift add our company logo and issue VAT proforma invoices?",
    answer:
      "Yes. We provide laser engraving, UV printing, heat-press, and custom branded ribbons/notes on gift sets, plus instant VAT-compliant proforma invoices and LPO/bank transfer support for Kenyan businesses.",
  },
  {
    question: "Can you deliver corporate hampers to multiple staff or client addresses across Kenya?",
    answer:
      "Yes. Upload a recipient spreadsheet or enter drop-off details once — we coordinate individual rider dispatches across Nairobi and next-day nationwide delivery across Kenya.",
  },
  {
    question: "How fast can branded corporate orders be fulfilled in Nairobi?",
    answer:
      "Unbranded curated hampers ship same-day within Nairobi. Custom logo branding and engraved orders typically turn around in 24 to 72 hours depending on unit count.",
  },
];

export default function CorporateSeoSection() {
  return (
    <section
      aria-labelledby="corporate-faq-heading"
      className="border-t border-[color:var(--corp-border)] bg-[color:var(--corp-bg)] py-14 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#9B1B5A] mb-2">
            Corporate Gifting Kenya
          </p>
          <h2
            id="corporate-faq-heading"
            className="font-display text-2xl sm:text-3xl font-bold text-[color:var(--corp-text)]"
          >
            Built for Kenyan Teams, HR &amp; Procurement
          </h2>
          <p className="text-sm text-[color:var(--corp-muted)] mt-2 max-w-2xl">
            From onboarding kits and client appreciation hampers to automated birthday &amp;
            workiversary gifting, TouchGift combines bespoke branding with reliable M-Pesa, card,
            and invoice workflows.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CORPORATE_FAQS.map((faq) => (
            <div
              key={faq.question}
              className="rounded-2xl border border-[color:var(--corp-border)] bg-[color:var(--corp-surface)] p-5"
            >
              <h3 className="font-semibold text-sm text-[color:var(--corp-text)] mb-1.5">
                {faq.question}
              </h3>
              <p className="text-xs sm:text-sm text-[color:var(--corp-muted)] leading-relaxed">
                {faq.answer}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 text-xs font-semibold">
          <Link href="/corporate/catalog" className="text-[#9B1B5A] hover:underline">
            Browse Corporate Catalog →
          </Link>
          <Link href="/corporate/build" className="text-[#9B1B5A] hover:underline">
            Build Custom Bulk Hampers →
          </Link>
          <Link href="/corporate/pools" className="text-[#9B1B5A] hover:underline">
            Start a Team Gift Pool →
          </Link>
          <Link href="/corporate/showroom" className="text-[#9B1B5A] hover:underline">
            Explore Virtual Showroom →
          </Link>
        </div>
      </div>
    </section>
  );
}
