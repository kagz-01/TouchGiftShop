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
    "Nairobi Same-Day Dispatch (from KES 300 · Free above KES 8,000) · Order by 2 PM",
    "Anonymous gifting available — surprise someone special",
    "Free gift wrapping on all orders above KSh 3,000",
    "Corporate & bulk orders? Get a dedicated account manager",
  ],
  showSeasonalBar: true,
  sameDayCutoffHour: 18,
  supportEmail: "info@touchgiftshop.co.ke",
  searchPlaceholder: "Search gifts, hampers, occasions...",
  searchTags: ["Birthday", "Corporate", "Flowers", "Under KSh 2,000", "Hampers"],
  corporateCtaLabel: "Corporate",
  corporateCtaHref: "/corporate",
  whatsappNumber: "254183172111",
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
        comingSoon:
          "We're in the fields right now — cutting, conditioning and wrapping every stem by hand. Fresh blooms land here shortly.",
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
    { slug: "apparel", label: "Wearables & Apparel", description: "Branded polos, caps, jackets.", icon: "Shirt" },
    { slug: null, label: "Wine & Spirits", description: "Bottles worth toasting to.", icon: "Wine" },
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
          title: "Signature Gifts",
          links: [
            { href: "/shop?category=gift-sets", label: "Gift Sets & Hampers", icon: "Gift", description: "Curated boxes ready to impress." },
            { href: "/shop?category=perfumes", label: "Luxury Fragrances", icon: "Sparkles", description: "Designer scents for him & her." },
            { href: "/shop?category=flowers", label: "Fresh Flowers", icon: "Flower2", description: "Same-day Nairobi delivery." },
            { href: "/shop?category=drinks", label: "Wine & Spirits", icon: "Wine", description: "Alcoholic & non-alcoholic." },
            { href: "/shop?category=fruits", label: "Fresh Fruits", icon: "Apple", description: "Sun-ripened, picked daily." },
          ],
        },
        {
          title: "Corporate & Merch",
          links: [
            { href: "/shop?category=apparel", label: "Wearables", icon: "Shirt", description: "Hoodies, shirts, and socks." },
            { href: "/shop?category=drinkware", label: "Drinkware", icon: "Coffee", description: "Flasks and thermal mugs." },
            { href: "/shop?category=stationery-office", label: "Stationery", icon: "PenLine", description: "Premium notebooks and pens." },
            { href: "/shop?category=awards-trophies", label: "Awards & Trophies", icon: "Trophy", description: "Recognition done right." },
          ],
        },
        {
          title: "By Budget",
          links: [
            { href: "/shop?minPrice=0&maxPrice=2000", label: "Under KSh 2,000", icon: "Tag", description: "Small tokens, big meaning." },
            { href: "/shop?minPrice=2000&maxPrice=5000", label: "KSh 2,000-5,000", icon: "Tag", description: "Our most popular tier." },
            { href: "/shop?minPrice=5000&maxPrice=10000", label: "KSh 5,000-10,000", icon: "Tag", description: "For the bigger moments." },
            { href: "/shop?minPrice=10000", label: "Luxury KSh 10,000+", icon: "Gem", description: "The grand gesture." },
          ],
        },
      ],
      featured: {
        title: "Not sure what to gift?",
        description: "Answer 4 quick questions and we will curate the picks that actually suit them.",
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
          title: "Step 1: The Base",
          links: [
            { href: "/gift-lab?step=base&type=box", label: "Premium Keepsake Box", icon: "Package", description: "Signature magnetic boxes." },
            { href: "/gift-lab?step=base&type=basket", label: "Woven Artisan Basket", icon: "ShoppingBasket", description: "Hand-woven traditional baskets." },
            { href: "/gift-lab?step=base&type=tote", label: "Eco-Friendly Tote", icon: "Leaf", description: "Heavy-canvas reusable totes." },
          ],
        },
        {
          title: "Step 2: The Goodies",
          links: [
            { href: "/gift-lab?step=items&cat=fragrances", label: "Designer Fragrances", icon: "Sparkles", description: "Add a signature scent." },
            { href: "/gift-lab?step=items&cat=drinks", label: "Wines & Spirits", icon: "Wine", description: "Add a celebratory bottle." },
            { href: "/gift-lab?step=items&cat=treats", label: "Gourmet & Fruits", icon: "Apple", description: "Fresh fruits, nuts & sweets." },
          ],
        },
        {
          title: "Step 3: The Finish",
          links: [
            { href: "/gift-lab?step=finish&type=notes", label: "Handwritten Notes", icon: "ScrollText", description: "Penned by our calligraphers." },
            { href: "/gift-lab?step=finish&type=ribbon", label: "Corporate Branding", icon: "Briefcase", description: "Custom logo ribbons & tags." },
            { href: "/gift-lab?step=finish&type=flowers", label: "Add Fresh Flowers", icon: "Flower2", description: "Top it with a mini bouquet." },
          ],
        },
      ],
      featured: {
        title: "The Ultimate Customizer",
        description: "Be the curator. Mix premium items into a one-of-one gift they will not forget.",
        href: "/gift-lab",
        buttonText: "Start Building",
      },
    },
    {
      id: "occasions",
      label: "Occasions",
      sections: [
        {
          title: "Corporate Events",
          links: [
            { href: "/shop?occasion=end-of-year", label: "End of Year", icon: "CalendarDays", description: "Appreciate clients & staff." },
            { href: "/shop?occasion=onboarding", label: "Client Onboarding", icon: "HeartHandshake", description: "Start the relationship right." },
            { href: "/shop?occasion=workiversary", label: "Workiversaries", icon: "Trophy", description: "Celebrate employee loyalty." },
          ],
        },
        {
          title: "Personal Milestones",
          links: [
            { href: "/shop?occasion=birthday", label: "Birthdays", icon: "Cake", description: "Make their new year count." },
            { href: "/shop?occasion=anniversary", label: "Anniversaries", icon: "HeartPulse", description: "Celebrate years together." },
            { href: "/shop?occasion=wedding", label: "Weddings", icon: "Church", description: "For the newly-weds." },
          ],
        },
        {
          title: "Seasonal",
          links: [
            { href: "/shop?occasion=valentines", label: "Valentine's Day", icon: "Heart", description: "Curated romantic sets." },
            { href: "/shop?occasion=mothers-day", label: "Mother's Day", icon: "Flower2", description: "Spoil the moms." },
            { href: "/shop?occasion=fathers-day", label: "Father's Day", icon: "Briefcase", description: "Premium picks for him." },
          ],
        },
      ],
      featured: {
        title: "Never miss a date",
        description: "Set reminders for birthdays, workiversaries, and renewals. We'll send curated suggestions before the day.",
        href: "/reminders",
        buttonText: "Set Reminders",
      },
    },
    {
      id: "collections",
      label: "Collections",
      sections: [
        {
          title: "The Edits",
          links: [
            { href: "/shop?tag=premium", label: "The Platinum Edit", icon: "Gem", description: "Our most luxurious items." },
            { href: "/shop?tag=corporate", label: "Corporate Essentials", icon: "Briefcase", description: "Branded kits & merch." },
            { href: "/shop?personalizable=1", label: "Personalized", icon: "Target", description: "Engraved and monogrammed." },
            { href: "/shop?tag=sustainable", label: "Eco-Friendly", icon: "Leaf", description: "Earth-conscious picks." },
          ],
        },
      ],
      featured: {
        title: "Browse the full shelf",
        description: "Everything we carry, filterable by category, budget, colour, and stock.",
        href: "/shop",
        buttonText: "Open Catalog",
      },
    },
    {
      id: "corporate",
      label: "Corporate",
      sections: [
        {
          title: "For Your Team",
          links: [
            { href: "/corporate/clients", label: "Client Appreciation", icon: "Briefcase", description: "Keep your VIPs loyal." },
            { href: "/corporate/pools", label: "Team Gift Pools", icon: "Users", description: "Chip in together, gift bigger." },
            { href: "/corporate/milestones", label: "Milestone Gifting", icon: "CalendarDays", description: "Birthdays and workiversaries, automated." },
          ],
        },
        {
          title: "Catalog & Bulk",
          links: [
            { href: "/corporate/catalog", label: "Promo Catalog", icon: "ScrollText", description: "Browse items for your logo." },
            { href: "/corporate/showroom", label: "Virtual Showroom", icon: "Store", description: "See the range before you buy." },
            { href: "/corporate/build", label: "Hamper Builder", icon: "ShoppingBasket", description: "Assemble hampers in bulk." },
          ],
        },
        {
          title: "Plan & Track",
          links: [
            { href: "/corporate/calendar", label: "Gifting Calendar", icon: "CalendarDays", description: "Plan the whole year at once." },
            { href: "/corporate/dashboard", label: "Impact Dashboard", icon: "LayoutDashboard", description: "Spend and delivery, tracked." },
            { href: "/corporate/whatsapp", label: "WhatsApp Bot", icon: "MessageCircle", description: "Gifting straight from chat." },
          ],
        },
      ],
      featured: {
        title: "The Executive Suite",
        description: "Account managers, bulk pricing, and white-labelled gifting for enterprises.",
        href: "/corporate",
        buttonText: "Corporate Dashboard",
      },
    },
    {
      id: "gift-cards",
      label: "Gift Cards",
      sections: [
        {
          title: "Send",
          links: [
            { href: "/gift-cards", label: "Digital Gift Card", icon: "Sparkles", description: "Straight to their inbox." },
            { href: "/corporate", label: "Cards for Your Team", icon: "Building2", description: "Bulk cards, one invoice." },
            { href: "/reminders", label: "Schedule a Delivery", icon: "Clock", description: "Buy now, send on the day." },
          ],
        },
        {
          title: "Manage",
          links: [
            { href: "/account", label: "Check Balance", icon: "CreditCard", description: "See what is left to spend." },
            { href: "/orders", label: "Your Orders", icon: "Package", description: "Track what you have sent." },
            { href: "/track", label: "Track a Gift", icon: "Map", description: "Follow the delivery live." },
          ],
        },
      ],
      featured: {
        title: "Let them choose",
        description: "Send a beautifully designed digital card instantly, or schedule it for their day.",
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
