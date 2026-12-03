import { ChevronDown } from "lucide-react";

export const HOME_FAQS = [
  {
    question: "Do you offer same-day delivery in Nairobi?",
    answer:
      "Yes! Place your order before the daily cutoff and we dispatch same-day across Nairobi (CBD, Westlands, Kilimani, Karen, Lavington, Kileleshwa, Runda, and surrounds). Upcountry orders across Mombasa, Kisumu, Nakuru, Eldoret, and major Kenyan towns arrive next day.",
  },
  {
    question: "Can I schedule a gift for a future date?",
    answer:
      "Yes. Choose any future delivery date at checkout and TouchGift stores, wraps, and dispatches your gift right on the occasion morning.",
  },
  {
    question: "Do you offer corporate branding and bulk corporate gift hampers in Kenya?",
    answer:
      "Yes. TouchGift handles logo engraving, embroidery, branded packaging, custom gift ribbons, proforma VAT invoices, and multi-address corporate dispatch across Kenya.",
  },
  {
    question: "Can friends or colleagues chip in together for one gift?",
    answer:
      "Yes! With Pool a Gift, one organizer starts a shared link and friends or teammates contribute any amount via M-Pesa or card toward a bigger present.",
  },
  {
    question: "Can I send a gift anonymously or let the recipient enter their delivery pin?",
    answer:
      "Yes. You can hide sender details for surprise deliveries and request a Recipient Pin-Drop so our rider coordinates delivery directly without ruining the surprise.",
  },
  {
    question: "What happens if the recipient isn't home?",
    answer:
      "Our riders always call before arrival to coordinate a safe drop-off, leave it with a trusted neighbor or reception, or reschedule for a convenient window.",
  },
];

export default function KenyaGiftingGuide() {
  return (
    <section
      aria-labelledby="kenya-gifting-guide-heading"
      className="bg-[#FAF7F5] dark:bg-[#100A0D] border-t border-surface-border py-10 lg:py-14"
    >
      <div className="page-container-capped space-y-6">
        <div className="max-w-3xl">
          <p className="text-[12px] font-bold uppercase tracking-[0.25em] text-[#9B1B5A] mb-2">
            Gifting Across Kenya
          </p>
          <h2
            id="kenya-gifting-guide-heading"
            className="font-display text-2xl sm:text-3xl font-bold text-theme-heading leading-tight mb-2"
          >
            Delivery &amp; Gifting FAQs
          </h2>
          <p className="text-sm text-theme-body leading-relaxed">
            Same-day dispatch from Viewpark Towers across Nairobi and next-day delivery across Kenya.
          </p>
        </div>

        <div className="divide-y divide-surface-border rounded-2xl bg-white dark:bg-white/[0.04] border border-surface-border px-5 sm:px-6">
          {HOME_FAQS.map((faq) => (
            <details key={faq.question} className="group py-4">
              <summary className="flex cursor-pointer items-center justify-between gap-4 list-none font-display text-base sm:text-lg font-semibold text-theme-heading">
                <span>{faq.question}</span>
                <ChevronDown className="w-4 h-4 shrink-0 text-brand-muted transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className="mt-2.5 text-sm text-theme-body leading-relaxed pr-6">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
