import Link from "next/link";
import { Building2, Gift, Sparkles, Truck, Users, CreditCard } from "lucide-react";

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
];

export default function KenyaGiftingGuide() {
  return (
    <section
      aria-labelledby="kenya-gifting-guide-heading"
      className="bg-[#FAF7F5] dark:bg-[#100A0D] border-t border-surface-border py-12 lg:py-16"
    >
      <div className="page-container-capped space-y-10">
        <div className="max-w-3xl">
          <p className="text-[12px] font-bold uppercase tracking-[0.25em] text-[#9B1B5A] mb-3">
            Gifting Across Kenya
          </p>
          <h2
            id="kenya-gifting-guide-heading"
            className="font-display text-3xl sm:text-4xl font-bold text-theme-heading leading-tight mb-3"
          >
            Your Online Gift Shop in Nairobi &amp; Nationwide Across Kenya
          </h2>
          <p className="text-sm sm:text-base text-theme-body leading-relaxed">
            Whether you are ordering a last-minute birthday bouquet in Nairobi, building a custom luxury
            hamper, launching an M-Pesa group gift pool, or scaling branded corporate gift kits across
            Kenya, TouchGift handles curation, personalization, wrapping, photo proof, and doorstep
            dispatch in one place.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <article className="rounded-2xl bg-white dark:bg-white/5 border border-surface-border p-6 space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#9B1B5A]/10 text-[#9B1B5A] flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <h3 className="font-display font-bold text-xl text-theme-heading">
              Corporate &amp; Branded Gifting
            </h3>
            <p className="text-xs sm:text-sm text-theme-body leading-relaxed">
              Reward staff milestones, onboard clients, and send branded year-end hampers with company
              logos, custom ribbons, KRA-compliant VAT invoices, and multi-recipient Excel imports.
            </p>
            <Link
              href="/corporate"
              className="inline-block text-xs font-bold text-[#9B1B5A] hover:underline pt-1"
            >
              Explore Corporate Gifting →
            </Link>
          </article>

          <article className="rounded-2xl bg-white dark:bg-white/5 border border-surface-border p-6 space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#9B1B5A]/10 text-[#9B1B5A] flex items-center justify-center">
              <Gift className="w-4 h-4" />
            </div>
            <h3 className="font-display font-bold text-xl text-theme-heading">
              Custom Hampers &amp; Engraving
            </h3>
            <p className="text-xs sm:text-sm text-theme-body leading-relaxed">
              Use the interactive Gift Lab to mix designer fragrances, wines &amp; spirits, fresh
              fruits, gourmet treats, engraved mugs, and handwritten calligraphy notes into keepsake
              boxes or artisan woven baskets.
            </p>
            <Link
              href="/gift-lab"
              className="inline-block text-xs font-bold text-[#9B1B5A] hover:underline pt-1"
            >
              Open Gift Lab Builder →
            </Link>
          </article>

          <article className="rounded-2xl bg-white dark:bg-white/5 border border-surface-border p-6 space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#9B1B5A]/10 text-[#9B1B5A] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <h3 className="font-display font-bold text-xl text-theme-heading">
              Group Gift Pools via M-Pesa
            </h3>
            <p className="text-xs sm:text-sm text-theme-body leading-relaxed">
              Organizing a wedding, baby shower, graduation, or colleague farewell gift? Launch a
              shared pool link so friends across Kenya and the diaspora chip in together securely.
            </p>
            <Link
              href="/pool/create"
              className="inline-block text-xs font-bold text-[#9B1B5A] hover:underline pt-1"
            >
              Start a Gift Pool →
            </Link>
          </article>

          <article className="rounded-2xl bg-white dark:bg-white/5 border border-surface-border p-6 space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#9B1B5A]/10 text-[#9B1B5A] flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
            <h3 className="font-display font-bold text-xl text-theme-heading">
              Instant Digital Gift Cards
            </h3>
            <p className="text-xs sm:text-sm text-theme-body leading-relaxed">
              Unsure of their exact scent, size, or favourite hamper? Send an instant digital gift
              card with custom message or schedule delivery on their exact celebration morning.
            </p>
            <Link
              href="/gift-cards"
              className="inline-block text-xs font-bold text-[#9B1B5A] hover:underline pt-1"
            >
              Send a Gift Card →
            </Link>
          </article>

          <article className="rounded-2xl bg-white dark:bg-white/5 border border-surface-border p-6 space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#9B1B5A]/10 text-[#9B1B5A] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="font-display font-bold text-xl text-theme-heading">
              AI Gift Finder &amp; Curated Picks
            </h3>
            <p className="text-xs sm:text-sm text-theme-body leading-relaxed">
              Tell T-Gifter who you are shopping for, the occasion, and your budget in KES — get
              tailored gift ideas paired with heartfelt messages in English or Kiswahili.
            </p>
            <Link
              href="/gift-finder"
              className="inline-block text-xs font-bold text-[#9B1B5A] hover:underline pt-1"
            >
              Try AI Gift Finder →
            </Link>
          </article>

          <article className="rounded-2xl bg-white dark:bg-white/5 border border-surface-border p-6 space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#9B1B5A]/10 text-[#9B1B5A] flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </div>
            <h3 className="font-display font-bold text-xl text-theme-heading">
              Same-Day Nairobi &amp; Nationwide Delivery
            </h3>
            <p className="text-xs sm:text-sm text-theme-body leading-relaxed">
              Direct dispatch from Viewpark Towers, Utalii Street across Nairobi (CBD, Westlands,
              Kilimani, Karen, Kileleshwa, Runda) and next-day courier delivery to Mombasa, Kisumu,
              Nakuru, Eldoret, and Kiambu.
            </p>
            <Link
              href="/delivery"
              className="inline-block text-xs font-bold text-[#9B1B5A] hover:underline pt-1"
            >
              View Delivery Zones →
            </Link>
          </article>
        </div>
      </div>
    </section>
  );
}
