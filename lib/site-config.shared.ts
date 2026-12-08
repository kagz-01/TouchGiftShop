import { z } from "zod";
import { WRAP_OPTIONS } from "@/lib/gift-wrapping";

export const SiteNavLinkSchema = z.object({
  href: z.string().optional(),
  label: z.string().min(1).max(80),
  icon: z.string().max(40).optional(),
  description: z.string().max(160).optional(),
});

export const SiteNavSectionSchema = z.object({
  title: z.string().min(1).max(80),
  links: z.array(SiteNavLinkSchema).max(20),
});

export const SiteMegaMenuFeaturedSchema = z.object({
  title: z.string().min(1).max(80),
  description: z.string().max(240),
  href: z.string().min(1).max(200),
  buttonText: z.string().max(40).optional(),
});

export const SiteMegaMenuTabSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().min(1).max(50),
  highlight: z.boolean().optional(),
  hidden: z.boolean().optional(),
  sections: z.array(SiteNavSectionSchema).max(6),
  featured: SiteMegaMenuFeaturedSchema.optional(),
});

export const SiteVisionLineSchema = z.object({
  slug: z.string().nullable(),
  label: z.string().min(1).max(60),
  description: z.string().max(140),
  icon: z.string().max(40).optional(),
});

export const SiteHeroImagesSchema = z.object({
  default: z.string().min(1).max(500),
  corporate: z.string().min(1).max(500),
  flowers: z.string().min(1).max(500),
  liquor: z.string().min(1).max(500),
  perfumes: z.string().min(1).max(500),
  hampers: z.string().min(1).max(500),
});

export const SiteHeroSlideSchema = z.object({
  tagline: z.string().min(1).max(80),
  heroTitle: z.string().min(1).max(100),
  heroSub: z.string().min(1).max(280),
  cta: z.string().min(1).max(60),
  shopHref: z.string().max(160).optional(),
  comingSoon: z.string().max(280).optional(),
});

export const SiteWrapOptionSchema = z.object({
  id: z.string().min(1).max(60),
  category: z.enum(["none", "paper_fabric", "woven_baskets", "luxury_boxes", "wooden_crates"]),
  label: z.string().min(1).max(100),
  desc: z.string().min(1).max(200),
  price: z.number().int().min(0).max(50000),
  image: z.string().max(500).nullable(),
  active: z.boolean().default(true),
});

export const HomepageConfigSchema = z.object({
  heroEyebrow: z.string().min(1).max(60),
  heroTitleLead: z.string().min(1).max(60),
  heroTitleAccent: z.string().min(1).max(60),
  heroSubtitle: z.string().min(1).max(280),
  heroSecondaryCtaLabel: z.string().min(1).max(40),
  heroSecondaryCtaHref: z.string().min(1).max(120),
  heroImages: SiteHeroImagesSchema.optional(),
  heroSlides: z.record(z.string(), SiteHeroSlideSchema).optional(),
  showPoolShowcase: z.boolean(),
  showFruitsRow: z.boolean(),
  showCorporateBridge: z.boolean(),
  hampersRowTitle: z.string().min(1).max(80),
  hampersRowSubtitle: z.string().min(1).max(160),
  fruitsRowTitle: z.string().min(1).max(80),
  perfumesRowTitle: z.string().min(1).max(80),
});

export const SeoConfigSchema = z.object({
  homeTitle: z.string().min(5).max(120),
  homeDescription: z.string().min(10).max(260),
  corporateTitle: z.string().min(5).max(120),
  corporateDescription: z.string().min(10).max(260),
  keywords: z.array(z.string().min(1).max(80)).max(30),
  googleSiteVerification: z.string().max(200).optional(),
  ga4MeasurementId: z.string().max(40).optional(),
  consentEnabled: z.boolean().optional(),
  consentTitle: z.string().max(80).optional(),
  consentMessage: z.string().max(260).optional(),
  allowGpsPrompt: z.boolean().optional(),
});

export const SiteConfigSchema = z.object({
  announcements: z.array(z.string().min(1).max(200)).max(10),
  showSeasonalBar: z.boolean(),
  sameDayCutoffHour: z.number().int().min(8).max(22),
  sameDayCutoffMinute: z.number().int().min(0).max(59).optional(),
  supportEmail: z.string().email().or(z.string().min(3).max(120)),
  searchPlaceholder: z.string().min(1).max(120),
  searchTags: z.array(z.string().min(1).max(40)).max(12),
  corporateCtaLabel: z.string().min(1).max(40),
  corporateCtaHref: z.string().min(1).max(120),
  whatsappNumber: z.string().min(6).max(24),
  whatsappCtaLabel: z.string().min(1).max(40),
  homepage: HomepageConfigSchema,
  seo: SeoConfigSchema,
  megaMenuTabs: z.array(SiteMegaMenuTabSchema).max(10),
  visionLines: z.array(SiteVisionLineSchema).max(12),
  wrappingOptions: z.array(SiteWrapOptionSchema).max(30).optional(),
  suppressedCategorySlugs: z.array(z.string().min(1).max(80)).max(50),
  categoryDisplayNames: z.record(z.string(), z.string().min(1).max(80)),
});

export type SiteNavLink = z.infer<typeof SiteNavLinkSchema>;
export type SiteNavSection = z.infer<typeof SiteNavSectionSchema>;
export type SiteMegaMenuTab = z.infer<typeof SiteMegaMenuTabSchema>;
export type SiteVisionLine = z.infer<typeof SiteVisionLineSchema>;
export type SiteHeroImages = z.infer<typeof SiteHeroImagesSchema>;
export type SiteHeroSlide = z.infer<typeof SiteHeroSlideSchema>;
export type SiteWrapOption = z.infer<typeof SiteWrapOptionSchema>;
export type SiteConfig = z.infer<typeof SiteConfigSchema>;

export const SITE_CONFIG_KEY = "storefront_config";

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  announcements: [
    "Nairobi Same-Day Dispatch (CBD Free · Transparent distance rates) · Order by 2 PM",
    "Anonymous gifting available — surprise someone special",
    "Standard eco packaging included free · Custom ribbons, baskets & boxes available",
    "Corporate & bulk orders? Get a dedicated account manager",
  ],
  showSeasonalBar: true,
  sameDayCutoffHour: 16,
  sameDayCutoffMinute: 30,
  supportEmail: "info@touchgiftshop.co.ke",
  searchPlaceholder: "Search gifts, hampers, occasions...",
  searchTags: ["Birthday", "Corporate", "Flowers", "Under KSh 2,000", "Hampers"],
  corporateCtaLabel: "Corporate",
  corporateCtaHref: "/corporate",
  whatsappNumber: "254184831897",
  whatsappCtaLabel: "Chat on WhatsApp",
  homepage: {
    heroEyebrow: "TouchGift Signature",
    heroTitleLead: "Elevate the",
    heroTitleAccent: "art of gifting",
    heroSubtitle:
      "Beautifully curated gifts for every occasion. Thoughtful, elegant and delivered with impeccable care.",
    heroSecondaryCtaLabel: "Build a hamper",
    heroSecondaryCtaHref: "/gift-lab/build-hamper",
    heroImages: {
      default: "/hero/hero-all-vibe.webp",
      corporate: "/hero/hero-corporate.webp",
      flowers: "/hero/hero-flowers.webp",
      liquor: "/hero/hero-liqour.webp",
      perfumes: "/hero/hero-perfume.webp",
      hampers: "/hero/hero-fruits.webp",
    },
    heroSlides: {
      default: {
        tagline: "The Full TouchGift Experience",
        heroTitle: "Elevate the art of gifting",
        heroSub:
          "Beautifully curated gifts for every occasion. Thoughtful, elegant and delivered with impeccable care.",
        cta: "Explore the Collection",
        shopHref: "/shop",
      },
      corporate: {
        tagline: "For Corporate & Teams",
        heroTitle: "Make business feel personal",
        heroSub:
          "Executive gifting and branded merchandise that leaves a lasting impression on clients and teams alike.",
        cta: "Explore Corporate Gifting",
        shopHref: "/corporate",
      },
      flowers: {
        tagline: "When only flowers will do",
        heroTitle: "Say more without saying more",
        heroSub:
          "Breathtaking floral arrangements designed to feel intimate, intentional and completely unforgettable.",
        cta: "Send a Bouquet Today",
        shopHref: "/shop?category=flowers",
      },
      liquor: {
        tagline: "Pop the champagne",
        heroTitle: "Raise a glass to the milestone",
        heroSub:
          "Premium spirits, champagne, and curated boxes to mark the moments that truly matter.",
        cta: "Find the Perfect Bottle",
        shopHref: "/shop?category=drinks",
      },
      perfumes: {
        tagline: "A scent they'll never forget",
        heroTitle: "A memory in a bottle",
        heroSub:
          "Authentic designer fragrances and beauty curations for the ultimate, deeply personal sensory gift.",
        cta: "Find Their Signature Scent",
        shopHref: "/shop?category=perfumes",
      },
      hampers: {
        tagline: "Picked at peak ripeness",
        heroTitle: "Picked for them, not off a shelf",
        heroSub:
          "Sun-ripened fruit, hand-selected at its sweetest and packed the day it leaves us.",
        cta: "Shop Fresh Fruits",
        shopHref: "/shop?category=fruits",
      },
    },
    showPoolShowcase: true,
    showFruitsRow: true,
    showCorporateBridge: true,
    hampersRowTitle: "Gift Sets & Hampers",
    hampersRowSubtitle: "Hand-packed hampers & curated sets",
    fruitsRowTitle: "Fresh From The Orchard 🍎",
    perfumesRowTitle: "The one they'll wear on you.",
  },
  seo: {
    homeTitle: "TouchGift — Gift Shop in Kenya | Same-Day Gift Delivery Nairobi",
    homeDescription:
      "Kenya's curated online gift shop for custom hampers, corporate gifting, fresh flowers, perfumes, fresh fruits, wines, group gift pools, and digital gift cards. Same-day delivery in Nairobi, next-day nationwide.",
    corporateTitle: "Corporate Gifting & Branded Gift Hampers in Kenya",
    corporateDescription:
      "Custom corporate gifts, branded merchandise, client appreciation kits, and team gift pools across Nairobi and Kenya. Bulk pricing, logo branding, proforma invoices & same-day Nairobi dispatch.",
    keywords: [
      "gift shops in Kenya",
      "gift shop Nairobi",
      "online gift shop Kenya",
      "corporate gifting Kenya",
      "corporate gift hampers Nairobi",
      "branded corporate gifts Kenya",
      "custom gift hampers Nairobi",
      "same-day gift delivery Nairobi",
      "personalized gifts Kenya",
      "digital gift cards Kenya",
      "group gift pool M-Pesa",
      "fresh flowers delivery Nairobi",
      "gift baskets Kenya",
    ],
    googleSiteVerification: "",
    ga4MeasurementId: "",
    consentEnabled: true,
    consentTitle: "Privacy & Location Preferences",
    consentMessage:
      "Allow analytics & approximate Kenyan delivery region so we can improve gift recommendations and measure store reach.",
    allowGpsPrompt: true,
  },
  suppressedCategorySlugs: ["fruits-edibles", "fruit-hampers", "hampers"],
  categoryDisplayNames: {
    fruits: "Fresh Fruits",
    "gift-sets": "Gift Sets & Hampers",
    perfumes: "Luxury Fragrances",
    drinks: "Drinks & Spirits",
    flowers: "Fresh Flowers",
  },
  visionLines: [
  { slug: "hampers", label: "Custom Holiday Hampers", description: "Signature themed hampers launching soon.", icon: "ShoppingBasket" },
    { slug: "apparel", label: "Wearables & Apparel", description: "Branded polos, caps & teamwear soon.", icon: "Shirt" },
    { slug: "flowers", label: "Fresh Flowers", description: "Same-day bouquets across Nairobi.", icon: "Flower2" },
    { slug: "fruits", label: "Fresh Fruits", description: "Sun-ripened, hand-selected daily.", icon: "Apple" },
    { slug: "perfumes", label: "Luxury Fragrances", description: "Authentic designer scents.", icon: "Sparkles" },
  ],
  megaMenuTabs: [
    {
      id: "find-gift",
      label: "Find a Gift",
      sections: [
        {
          title: "Popular Gift Aisles",
          links: [
            { href: "/shop?category=flowers", label: "Fresh Flowers", icon: "Flower2", description: "Same-day roses, lilies & seasonal blooms." },
            { href: "/shop?category=perfumes", label: "Luxury Fragrances", icon: "Sparkles", description: "Authentic designer scents for him & her." },
            { href: "/shop?category=drinks", label: "Wines & Spirits", icon: "Wine", description: "Fine bottles & alcohol-free reserves." },
            { href: "/shop?category=fruits", label: "Fresh Fruits", icon: "Apple", description: "Sun-ripened tropical baskets daily." },
            { href: "/shop?category=gift-sets", label: "Gift Boxes & Sets", icon: "Gift", description: "Curated boxed sets ready to gift." },
          ],
        },
        {
          title: "Keepsakes & Office",
          links: [
            { href: "/shop?category=awards-trophies", label: "Awards & Trophies", icon: "Trophy", description: "Crystal plaques & milestone honours." },
            { href: "/shop?category=drinkware", label: "Drinkware & Flasks", icon: "Coffee", description: "Insulated mugs, tumblers & thermal bottles." },
            { href: "/shop?category=stationery-office", label: "Stationery & Office", icon: "PenLine", description: "Executive notebooks, pens & desk sets." },
            { href: "/shop?category=accessories", label: "Accessories, Bags & Clocks", icon: "Gem", description: "Watches, bags & curated keepsakes." },
            { href: "/shop?category=tech-gadgets", label: "Tech & Desk Gadgets", icon: "Target", description: "Everyday smart desk upgrades." },
          ],
        },
        {
          title: "Fast Cuts & Budget",
          links: [
            { href: "/shop?onSale=1", label: "On Sale Now", icon: "Tag", description: "Featured savings across categories." },
            { href: "/shop?newArrivals=7d", label: "New Arrivals (7 Days)", icon: "Sparkles", description: "Freshly added gifts this week." },
            { href: "/shop?minPrice=0&maxPrice=2000", label: "Under KSh 2,000", icon: "Tag", description: "Thoughtful tokens under 2K." },
            { href: "/shop?minPrice=2000&maxPrice=5000", label: "KSh 2,000 – 5,000", icon: "Tag", description: "Our most popular gifting range." },
            { href: "/shop?minPrice=10000", label: "Luxury KSh 10,000+", icon: "Gem", description: "Grand milestone gestures." },
          ],
        },
      ],
      featured: {
        title: "Not sure what to pick?",
        description: "Answer 4 quick questions and get tailored suggestions matched to their vibe and your budget.",
        href: "/gift-quiz",
        buttonText: "Try Gift Match",
      },
    },
    {
      id: "gift-lab",
      label: "Gift Lab",
      highlight: true,
      sections: [
        {
          title: "Build & Personalize",
          links: [
            { href: "/gift-lab", label: "Custom Gift Builder", icon: "Package", description: "Combine fragrances, bottles, fruit & cards." },
            { href: "/shop?personalizable=1", label: "Engraved & Custom Picks", icon: "PenLine", description: "Live name & custom logo preview." },
            { label: "Signature Hampers", icon: "ShoppingBasket", description: "Themed multi-item hampers arriving soon." },
          ],
        },
        {
          title: "Group & Surprise Modes",
          links: [
            { href: "/pool/create", label: "Pool a Gift (M-Pesa)", icon: "Users", description: "Share one link so everyone chips in easily." },
            { href: "/surprise", label: "Send Anonymously", icon: "Heart", description: "Hide sender name & prices until unboxing." },
            { href: "/pin-drop", label: "Recipient Pin-Drop", icon: "Map", description: "No address? Let them drop a private pin." },
          ],
        },
        {
          title: "Auto-Gifting & Perks",
          links: [
            { href: "/subscriptions", label: "Gift Subscriptions", icon: "CalendarDays", description: "Set once — auto-deliver on future dates." },
            { href: "/delivery", label: "Photo Proof & Same-Day", icon: "Clock", description: "We snap every wrapped gift before dispatch." },
            { href: "/referrals", label: "Earn 1,000-pt Rewards", icon: "Sparkles", description: "Share your code for store credit." },
          ],
        },
      ],
      featured: {
        title: "TouchGift Exclusives",
        description: "Pool gifts via M-Pesa, send anonymously, schedule birthdays ahead, or customize live in Gift Lab.",
        href: "/gift-lab",
        buttonText: "Open Gift Studio",
      },
    },
    {
      id: "occasions",
      label: "Occasions",
      sections: [
        {
          title: "Love & Celebrations",
          links: [
            { href: "/shop?occasion=anniversary", label: "Anniversaries", icon: "HeartPulse", description: "Roses, scents & timeless keepsakes." },
            { href: "/shop?occasion=valentines", label: "Valentine's & Romance", icon: "Heart", description: "Romantic bouquets, perfumes & wine." },
            { href: "/shop?occasion=wedding", label: "Weddings", icon: "Church", description: "Reserve bottles, clocks & luxury sets." },
          ],
        },
        {
          title: "Family & Personal Milestones",
          links: [
            { href: "/shop?occasion=birthday", label: "Birthdays", icon: "Cake", description: "Fresh blooms, fragrances & festive treats." },
            { href: "/shop?occasion=mothers-day", label: "Mother's Day", icon: "Flower2", description: "Lily bouquets, floral scents & fresh fruit." },
            { href: "/shop?occasion=fathers-day", label: "Father's Day & For Him", icon: "Briefcase", description: "Single malts, woody EDPs & leather bags." },
          ],
        },
        {
          title: "Corporate Events",
          links: [
            { href: "/shop?occasion=workiversary", label: "Workiversaries", icon: "Trophy", description: "Awards, engraved pens & milestone gifts." },
            { href: "/shop?occasion=onboarding", label: "Client Onboarding", icon: "HeartHandshake", description: "Executive notebooks, flasks & desk kits." },
            { href: "/shop?occasion=end-of-year", label: "End of Year & Festive", icon: "CalendarDays", description: "Holiday bottles, hampers & team treats." },
          ],
        },
      ],
      featured: {
        title: "Never miss a date",
        description: "Save birthdays, anniversaries, and team milestones once — we remind you early with curated picks.",
        href: "/reminders",
        buttonText: "Set Reminders",
      },
    },
    {
      id: "collections",
      label: "Collections",
      sections: [
        {
          title: "Curated Edits",
          links: [
            { href: "/shop?tag=premium", label: "The Platinum Edit", icon: "Gem", description: "Our highest-tier luxury selection." },
            { href: "/shop?tag=corporate", label: "Corporate Essentials", icon: "Briefcase", description: "Ready for company logos & bulk orders." },
            { href: "/shop?personalizable=1", label: "Personalized & Engraved", icon: "Target", description: "Add custom names, dates & monograms." },
            { href: "/shop?minRating=4", label: "Top Rated (4+ ★)", icon: "Trophy", description: "Highest-rated customer favourites." },
            { href: "/shop?tag=sustainable", label: "Eco-Friendly", icon: "Leaf", description: "Sustainable bamboo & conscious gifts." },
          ],
        },
      ],
      featured: {
        title: "Browse the full shelf",
        description: "Filter all stocked categories by price, rating, sale status, or personalization.",
        href: "/shop",
        buttonText: "Open Catalog",
      },
    },
    {
      id: "corporate",
      label: "Corporate",
      sections: [
        {
          title: "Programs & Teams",
          links: [
            { href: "/corporate", label: "Corporate Portal", icon: "Building2", description: "Enterprise gifting with account support." },
            { href: "/corporate/clients", label: "Client Appreciation", icon: "Briefcase", description: "Curated VIP loyalty & retention gifts." },
            { href: "/corporate/pools", label: "Team Gift Pools", icon: "Users", description: "Collect staff contributions in one link." },
            { href: "/corporate/milestones", label: "Milestone Automation", icon: "CalendarDays", description: "Birthdays & workiversaries on autopilot." },
          ],
        },
        {
          title: "Branding & Bulk",
          links: [
            { href: "/corporate/catalog", label: "Logo & Promo Catalog", icon: "ScrollText", description: "Items ready for engraving & printing." },
            { href: "/corporate/showroom", label: "Virtual Showroom", icon: "Store", description: "Explore curated executive setups live." },
            { href: "/corporate/bulk-upload", label: "Bulk CSV / Excel Upload", icon: "Package", description: "Dispatch to entire staff lists at once." },
            { href: "/corporate/checkout", label: "Proforma & eTIMS Quotes", icon: "CreditCard", description: "LPO support & KRA-compliant invoices." },
          ],
        },
        {
          title: "Plan & Track",
          links: [
            { href: "/corporate/calendar", label: "Gifting Calendar", icon: "CalendarDays", description: "Map out Q1–Q4 gifting budgets." },
            { href: "/corporate/dashboard", label: "Impact Dashboard", icon: "LayoutDashboard", description: "Monitor spend & dispatch proofs." },
            { href: "/corporate/whatsapp", label: "WhatsApp B2B Desk", icon: "MessageCircle", description: "Brief our corporate team in chat." },
          ],
        },
      ],
      featured: {
        title: "The Executive Suite",
        description: "10%–25% volume pricing, logo branding proofs, and KRA eTIMS tax invoices.",
        href: "/corporate",
        buttonText: "Corporate Dashboard",
      },
    },
    {
      id: "gift-cards",
      label: "Gift Cards",
      sections: [
        {
          title: "Send Instant Credit",
          links: [
            { href: "/gift-cards", label: "Digital Gift Card", icon: "CreditCard", description: "Sent via Email or WhatsApp in seconds." },
            { href: "/corporate", label: "Cards for Your Team", icon: "Building2", description: "Bulk staff & client vouchers, one invoice." },
            { href: "/reminders", label: "Schedule Future Send", icon: "Clock", description: "Buy today, unlock on their birthday morning." },
          ],
        },
        {
          title: "Track & Manage",
          links: [
            { href: "/account/wallet", label: "Check Card Balance", icon: "Sparkles", description: "View wallet balance & loyalty rewards." },
            { href: "/track", label: "Track a Gift Live", icon: "Map", description: "Follow same-day Nairobi deliveries." },
            { href: "/orders", label: "Your Orders & Proofs", icon: "Package", description: "View invoices and dispatch photos." },
            { href: "/wishlist", label: "Saved Wishlists", icon: "Heart", description: "Revisit lists saved for friends & family." },
          ],
        },
      ],
      featured: {
        title: "Let them choose",
        description: "Instant digital gift card with custom note — redeemable across flowers, scents, drinks & more.",
        href: "/gift-cards",
        buttonText: "Buy Gift Card",
      },
    },
  ],
  wrappingOptions: WRAP_OPTIONS.map((w) => ({
    id: w.id,
    category: w.category,
    label: w.label,
    desc: w.desc,
    price: w.price,
    image: w.image,
    active: true,
  })),
};
