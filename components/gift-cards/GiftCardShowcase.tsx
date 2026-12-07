"use client";

import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import {
  CalendarDays,
  Gift,
  Lock,
  Mail,
  Zap,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Palette,
  Type,
  Send,
  Share2,
  MessageCircle,
  Wallet,
  Sparkles,
  Check,
  ChevronDown,
  ChevronUp,
  UserRound,
} from "lucide-react";
import GiftCardPreview from "@/components/gift-cards/GiftCardPreview";
import StudioColorPicker from "@/components/gift-cards/StudioColorPicker";
import GiftCardBalancePanel from "@/components/gift-cards/GiftCardBalancePanel";
import {
  CARD_COLOR_PRESETS,
  CARD_FONTS,
  buildCardStyle,
  recommendedTextForBg,
  shadeCardGradient,
  type CardColorPreset,
} from "@/lib/gift-card-styles";

const PRESET_AMOUNTS = [1000, 2000, 3000, 5000, 10000, 15000];
const money = (v: number) => new Intl.NumberFormat("en-KE").format(v);

/** Must match the zod schema in app/api/gift-cards/route.ts */
const MIN_AMOUNT = 500;
const MAX_MESSAGE = 200;

const GOOGLE_FONTS_ID = "touchgift-giftcard-studio-fonts";
const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Cinzel:wght@600;800&family=Cormorant+Garamond:ital,wght@0,600;1,600&family=Dancing+Script:wght@600;700&family=Inter:wght@500;700&display=swap";

const WIZARD_STEPS = [
  { id: 1, title: "Value", Icon: Gift },
  { id: 2, title: "Who", Icon: UserRound },
  { id: 3, title: "Note", Icon: Sparkles },
  { id: 4, title: "Design", Icon: Palette },
  { id: 5, title: "Deliver", Icon: Send },
] as const;

const MESSAGE_IDEAS = [
  { label: "Birthday", text: "Happy Birthday! Choose something that makes your day unforgettable." },
  { label: "Thank You", text: "A heartfelt thank you for everything you do. Pick a treat on me!" },
  { label: "Anniversary", text: "Celebrating another beautiful chapter together. Enjoy choosing your gift!" },
  { label: "Congrats", text: "So proud of you! Pick whatever celebrates this milestone best." },
] as const;

const SNAP_VIEWS = [
  { key: "front", label: "FRONT", rotX: 0, rotY: 0, flipped: false, tilt: "" },
  { key: "back", label: "BACK", rotX: 0, rotY: 0, flipped: true, tilt: "" },
  { key: "tilt", label: "TILTED", rotX: 10, rotY: -28, flipped: false, tilt: " t" },
  { key: "side", label: "SIDE", rotX: 6, rotY: -72, flipped: false, tilt: " sd" },
  { key: "party", label: "SPARKLE", rotX: -4, rotY: -12, flipped: false, tilt: " pt" },
] as const;

const FEATURES = [
  { Icon: Zap, title: "INSTANT ACTIVATION", desc: "Share on WhatsApp, email, or link right away" },
  { Icon: Wallet, title: "CREDIT STAYS LIVE", desc: "Partial balance remains valid until spent" },
  { Icon: CalendarDays, title: "3-MONTH VALIDITY", desc: "Redeem across 700+ gifts & hampers" },
  { Icon: Lock, title: "SECURED BY PAYSTACK", desc: "M-Pesa, Airtel Money, Visa & Mastercard" },
];

const amountHint = (amt: number): string => {
  if (amt >= 10000) return "Unlocks executive hampers, signature perfumes & curated luxury boxes";
  if (amt >= 5000) return "Ideal for spa boxes, bouquets & engraved keepsakes";
  if (amt >= 2000) return "Great for custom mugs, chocolates & artisan gift sets";
  return "Applies toward any gift on TouchGift or tops up an order";
};

const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const isValidKenyanPhone = (v: string) => /^(\+?254|0)(7|1)\d{8}$/.test(v.trim().replace(/[\s-]/g, ""));

const tomorrowIso = (() => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
})();

export default function GiftCardShowcase() {
  const [studioMode, setStudioMode] = useState<"create" | "credits">("create");
  const [step, setStep] = useState<number>(1);

  // Card content state
  const [amount, setAmount] = useState(2000);
  const [customAmount, setCustomAmount] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [senderName, setSenderName] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [message, setMessage] = useState("");

  // Delivery & sharing state
  const [deliveryMode, setDeliveryMode] = useState<"share" | "send" | "schedule">("share");
  const [sendChannels, setSendChannels] = useState<{ email: boolean; whatsapp: boolean }>({
    whatsapp: true,
    email: true,
  });
  const [recipientEmail, setRecipientEmail] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [sendDate, setSendDate] = useState(tomorrowIso);

  // Visual style state
  const [presetKey, setPresetKey] = useState<string>(CARD_COLOR_PRESETS[0].key);
  const [cardBg, setCardBg] = useState<string>(CARD_COLOR_PRESETS[0].bg);
  const [cardTextColor, setCardTextColor] = useState<string>(CARD_COLOR_PRESETS[0].textPrimary);
  const [cardAccent, setCardAccent] = useState<string>(CARD_COLOR_PRESETS[0].accent);
  const [cardFont, setCardFont] = useState<string>(CARD_FONTS[0].key);
  const [colorTarget, setColorTarget] = useState<"bg" | "text" | "accent">("bg");

  // Checkout state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Mobile preview compact toggle
  const [mobileAnglesOpen, setMobileAnglesOpen] = useState(false);

  // 3D viewer state
  const stageRef = useRef<HTMLDivElement>(null);
  const startRef = useRef({ x: 0, y: 0, rotX: 0, rotY: 0 });
  const [rotation, setRotation] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [activeView, setActiveView] = useState("front");

  // Load Google Fonts for Typography Studio preview
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!document.getElementById(GOOGLE_FONTS_ID)) {
      const link = document.createElement("link");
      link.id = GOOGLE_FONTS_ID;
      link.rel = "stylesheet";
      link.href = GOOGLE_FONTS_HREF;
      document.head.appendChild(link);
    }
  }, []);

  // Auto-flip smoothly to back when entering Note step (Step 3), front elsewhere
  useEffect(() => {
    if (step === 3) {
      setFlipped(true);
      setActiveView("back");
      setRotation({ x: 0, y: 0 });
    } else if (step === 2 || step === 4) {
      setFlipped(false);
      setActiveView("front");
      setRotation({ x: 0, y: 0 });
    }
  }, [step]);

  const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

  const finalAmount = customAmount
    ? Math.max(0, parseInt(customAmount, 10) || 0)
    : amount;

  const senderLabel = isAnonymous ? "Anonymous" : senderName.trim() || "A friend";

  const cardStyle = useMemo(
    () =>
      buildCardStyle({
        theme: presetKey,
        bg: cardBg,
        accent: cardAccent,
        textPrimary: cardTextColor,
        font: cardFont,
      }),
    [presetKey, cardBg, cardAccent, cardTextColor, cardFont]
  );

  const applyPreset = (p: CardColorPreset) => {
    setPresetKey(p.key);
    setCardBg(p.bg);
    setCardAccent(p.accent);
    setCardTextColor(p.textPrimary);
  };

  const handleColorUpdate = (hex: string) => {
    setPresetKey("custom");
    if (colorTarget === "bg") {
      setCardBg(hex);
    } else if (colorTarget === "text") {
      setCardTextColor(hex);
    } else {
      setCardAccent(hex);
    }
  };

  const activeColorValue =
    colorTarget === "bg" ? cardBg : colorTarget === "text" ? cardTextColor : cardAccent;

  const activeColorLabel =
    colorTarget === "bg"
      ? "Card Surface Colour"
      : colorTarget === "text"
      ? "Font / Text Colour"
      : "Gold / Foil Accent";

  const validateStep = (targetStep: number): string => {
    if (targetStep === 1 && finalAmount < MIN_AMOUNT) {
      return `Please enter at least KSh ${MIN_AMOUNT} for your gift card.`;
    }
    if (targetStep === 2) {
      if (!recipientName.trim()) return "Please add the recipient's name.";
      if (!isAnonymous && !senderName.trim()) return "Please add your name or toggle Send Anonymously.";
    }
    if (targetStep === 3 && message.length > MAX_MESSAGE) {
      return `Message cannot exceed ${MAX_MESSAGE} characters.`;
    }
    if (targetStep === 5) {
      if (deliveryMode === "schedule") {
        if (!sendDate) return "Please choose a future delivery date.";
        if (sendDate <= new Date().toISOString().slice(0, 10)) {
          return "Scheduled date must be tomorrow or later.";
        }
      }
      if (deliveryMode === "send" || deliveryMode === "schedule") {
        const wantEmail = sendChannels.email;
        const wantWhatsapp = sendChannels.whatsapp;
        if (!wantEmail && !wantWhatsapp) {
          return "Choose at least one channel (WhatsApp/SMS or Email).";
        }
        if (wantEmail && !isValidEmail(recipientEmail)) {
          return "Enter a valid recipient email address (e.g. amira@example.com).";
        }
        if (wantWhatsapp && !isValidKenyanPhone(recipientPhone)) {
          return "Enter a valid Kenyan phone number (e.g. 0712 345 678).";
        }
      } else if (recipientEmail.trim() && !isValidEmail(recipientEmail)) {
        return "Enter a valid email address or leave email blank.";
      }
    }
    return "";
  };

  const goToStep = (next: number) => {
    setError("");
    if (next > step) {
      for (let s = step; s < next; s++) {
        const problem = validateStep(s);
        if (problem) {
          setError(problem);
          setStep(s);
          return;
        }
      }
    }
    setStep(next);
  };

  const handleCheckout = async () => {
    for (const s of [1, 2, 3, 5]) {
      const problem = validateStep(s);
      if (problem) {
        setError(problem);
        setStep(s);
        return;
      }
    }

    setError("");
    setSubmitting(true);

    const methods: ("email" | "whatsapp" | "sms")[] = [];
    if (deliveryMode === "share") {
      if (recipientEmail.trim()) methods.push("email");
    } else {
      if (sendChannels.email && recipientEmail.trim()) methods.push("email");
      if (sendChannels.whatsapp && recipientPhone.trim()) methods.push("whatsapp", "sms");
    }

    try {
      const res = await fetch("/api/gift-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: finalAmount,
          recipientName: recipientName.trim(),
          senderName: isAnonymous ? undefined : senderName.trim(),
          recipientEmail: recipientEmail.trim() || undefined,
          recipientPhone: recipientPhone.trim() ? recipientPhone.trim().replace(/[\s-]/g, "") : undefined,
          deliveryMethods: methods,
          message: message.trim() || undefined,
          isAnonymous,
          sendDate: deliveryMode === "schedule" ? sendDate : undefined,
          style: {
            theme: cardStyle.theme,
            bg: cardBg,
            accent: cardAccent,
            textPrimary: cardStyle.textPrimary,
            textSecondary: cardStyle.textSecondary,
            font: cardFont,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(typeof data?.error === "string" ? data.error : "Could not start checkout. Please try again.");
        setSubmitting(false);
        return;
      }
      if (data?.redirectUrl) {
        window.location.assign(data.redirectUrl);
      } else {
        setError("Checkout did not return a payment link.");
        setSubmitting(false);
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
      setSubmitting(false);
    }
  };

  // 3D Viewer Pointer Handlers
  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "touch" || dragging) return;
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      setRotation({
        x: clamp((0.5 - py) * 14, -10, 10),
        y: clamp((px - 0.5) * 18, -14, 14),
      });
      setActiveView("");
    },
    [dragging]
  );

  const resetPointer = useCallback(() => {
    if (!dragging) setRotation({ x: 0, y: 0 });
  }, [dragging]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      setDragging(true);
      startRef.current = { x: e.clientX, y: e.clientY, rotX: rotation.x, rotY: rotation.y };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    [rotation]
  );

  const handlePointerDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging) return;
      setRotation({
        x: clamp(startRef.current.rotX - (e.clientY - startRef.current.y) * 0.22, -28, 28),
        y: clamp(startRef.current.rotY + (e.clientX - startRef.current.x) * 0.28, -35, 35),
      });
      setActiveView("");
    },
    [dragging]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging) return;
      setDragging(false);
      const dx = e.clientX - startRef.current.x;
      const dy = e.clientY - startRef.current.y;
      if (Math.sqrt(dx * dx + dy * dy) < 8) {
        setFlipped((v) => !v);
        setRotation({ x: 0, y: 0 });
        setActiveView((prev) => (prev === "back" ? "front" : "back"));
      }
    },
    [dragging]
  );

  const snapTo = (view: (typeof SNAP_VIEWS)[number]) => {
    setFlipped(view.flipped);
    setRotation({ x: view.rotX, y: view.rotY });
    setActiveView(view.key);
  };

  const cardTransform = `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`;

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 pb-20">
      {/* Top Studio Mode Switcher */}
      <div className="flex justify-center mb-6">
        <div
          className="inline-flex rounded-2xl bg-white p-1.5 border border-brand/15 shadow-sm"
          role="tablist"
          aria-label="Gift Card Options"
        >
          <button
            type="button"
            role="tab"
            aria-selected={studioMode === "create"}
            onClick={() => setStudioMode("create")}
            className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${
              studioMode === "create"
                ? "bg-[#9B1B5A] text-white shadow-sm"
                : "text-brand-deep hover:bg-brand/5"
            }`}
          >
            <Gift className="w-4 h-4" />
            Create a Gift Card
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioMode === "credits"}
            onClick={() => setStudioMode("credits")}
            className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${
              studioMode === "credits"
                ? "bg-[#9B1B5A] text-white shadow-sm"
                : "text-brand-deep hover:bg-brand/5"
            }`}
          >
            <Wallet className="w-4 h-4" />
            Check Balance &amp; Credits
          </button>
        </div>
      </div>

      {studioMode === "credits" ? (
        <GiftCardBalancePanel />
      ) : (
        <>
          {/* Compact 5-Step Progress Rail */}
          <div className="max-w-3xl mx-auto mb-5">
            <div className="flex items-center justify-between bg-white/90 border border-brand/12 rounded-2xl px-3 py-2.5 shadow-sm">
              {WIZARD_STEPS.map((s, idx) => {
                const active = step === s.id;
                const done = step > s.id;
                const Icon = s.Icon;
                return (
                  <div key={s.id} className="flex items-center flex-1 last:flex-initial">
                    <button
                      type="button"
                      onClick={() => goToStep(s.id)}
                      className={`group flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 rounded-xl transition-all ${
                        active
                          ? "bg-[#9B1B5A] text-white shadow-sm"
                          : done
                          ? "bg-emerald-500/12 text-emerald-800 hover:bg-emerald-500/20"
                          : "text-brand-muted hover:text-brand-deep hover:bg-brand/5"
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                          active
                            ? "bg-white/20 text-white"
                            : done
                            ? "bg-emerald-600 text-white"
                            : "bg-brand/10 text-brand-deep"
                        }`}
                      >
                        {done ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                      </span>
                      <span className="text-[11px] sm:text-xs font-bold hidden xs:inline sm:inline">
                        {s.title}
                      </span>
                    </button>
                    {idx < WIZARD_STEPS.length - 1 && (
                      <div
                        className={`h-0.5 flex-1 mx-1 sm:mx-2 rounded-full transition-colors ${
                          done ? "bg-emerald-500/40" : "bg-brand/12"
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile Sticky Compact Live Preview Dock (keeps card visible with zero scrolling) */}
          <div className="lg:hidden sticky top-[68px] z-30 mb-4">
            <div className="rounded-2xl bg-[#FCF6F0]/95 backdrop-blur-md border border-brand/15 shadow-[0_10px_30px_rgba(94,15,51,0.12)] px-3 py-2.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/15"
                    style={{ background: shadeCardGradient(cardBg) }}
                  />
                  <span className="text-xs font-bold text-brand-deep">
                    KSh {money(finalAmount)} &middot; {recipientName.trim() || "Recipient"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFlipped((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-brand/15 text-[11px] font-bold text-brand-deep"
                  >
                    <RotateCw className="w-3 h-3 text-brand" />
                    {flipped ? "Front" : "Flip"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileAnglesOpen((v) => !v)}
                    className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full bg-white border border-brand/15 text-[11px] font-semibold text-brand-muted"
                    aria-expanded={mobileAnglesOpen}
                  >
                    Angles
                    {mobileAnglesOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                </div>
              </div>

              <div className="max-w-[270px] mx-auto">
                <GiftCardPreview
                  amount={finalAmount}
                  recipientName={recipientName || "Recipient Name"}
                  senderName={senderLabel}
                  message={message || "A gift, their choice."}
                  flipped={flipped}
                  style={cardStyle}
                  onFlip={() => setFlipped((v) => !v)}
                />
              </div>

              {mobileAnglesOpen && (
                <div className="grid grid-cols-5 gap-1.5 mt-2.5 pt-2 border-t border-brand/10">
                  {SNAP_VIEWS.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => snapTo(v)}
                      className={`p-1 rounded-lg border text-center transition-colors ${
                        activeView === v.key
                          ? "border-[#9B1B5A] bg-brand/8"
                          : "border-transparent bg-white"
                      }`}
                    >
                      <GiftCardPreview
                        amount={finalAmount}
                        recipientName={recipientName || "Recipient Name"}
                        senderName={senderLabel}
                        message={message}
                        flipped={v.flipped}
                        style={cardStyle}
                      />
                      <span className="block text-[9px] font-bold text-brand-muted mt-1">{v.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Desktop 12-Col Studio Layout (Step Panel + Viewport-Safe Sticky 3D Stage) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-start">
            {/* LEFT: Active Step Panel */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-3xl border border-brand/12 shadow-[0_20px_50px_rgba(94,15,51,0.08)] p-5 sm:p-7 space-y-5">
                {/* ── STEP 1: VALUE ── */}
                {step === 1 && (
                  <div className="space-y-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-widest text-brand">
                        Step 1 of 5
                      </span>
                      <h2 className="font-display text-2xl font-bold text-brand-deep mt-0.5">
                        Choose Gift Value
                      </h2>
                      <p className="text-xs text-brand-muted mt-1">
                        Any unspent balance stays live on the card for future orders.
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      {PRESET_AMOUNTS.map((v) => {
                        const selected = amount === v && !customAmount;
                        return (
                          <button
                            key={v}
                            type="button"
                            onClick={() => {
                              setAmount(v);
                              setCustomAmount("");
                            }}
                            className={`relative py-3.5 px-2 rounded-2xl border-2 text-sm font-bold transition-all ${
                              selected
                                ? "border-[#9B1B5A] bg-[#9B1B5A]/8 text-[#9B1B5A] shadow-sm"
                                : "border-brand/12 bg-white text-brand-deep hover:border-brand/35"
                            }`}
                          >
                            KSh {money(v)}
                            {selected && (
                              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#9B1B5A] text-white text-[10px] flex items-center justify-center shadow">
                                ✓
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="gc-custom-amt" className="text-xs font-bold uppercase tracking-wider text-brand-muted">
                        Or enter custom amount (Min. KSh 500)
                      </label>
                      <div className="flex items-center rounded-2xl border-2 border-brand/15 bg-[#FCF6F0]/40 overflow-hidden focus-within:border-[#9B1B5A]">
                        <span className="px-3.5 py-3 text-xs font-bold text-brand-muted bg-brand/5 border-r border-brand/10">
                          KSh
                        </span>
                        <input
                          id="gc-custom-amt"
                          type="number"
                          min={500}
                          step={500}
                          placeholder="e.g. 7500"
                          value={customAmount}
                          onChange={(e) => setCustomAmount(e.target.value)}
                          className="w-full px-3.5 py-3 text-sm font-bold text-brand-deep bg-transparent outline-none"
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#FCF6F0] border border-brand/10 px-3.5 py-2.5 text-xs text-brand-deep flex items-start gap-2">
                      <Sparkles className="w-4 h-4 text-[#D4A853] shrink-0 mt-0.5" />
                      <span>{amountHint(finalAmount)}</span>
                    </div>
                  </div>
                )}

                {/* ── STEP 2: RECIPIENT & SENDER ── */}
                {step === 2 && (
                  <div className="space-y-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-widest text-brand">
                        Step 2 of 5
                      </span>
                      <h2 className="font-display text-2xl font-bold text-brand-deep mt-0.5">
                        Who Is It For?
                      </h2>
                      <p className="text-xs text-brand-muted mt-1">
                        Printed right on the front face of their digital card.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold uppercase tracking-wider text-brand-muted" htmlFor="gc-recipient">
                        Recipient Name <span className="text-[#9B1B5A]">*</span>
                      </label>
                      <input
                        id="gc-recipient"
                        type="text"
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder="e.g. Amira"
                        className="w-full px-4 py-3 rounded-2xl border-2 border-brand/15 focus:border-[#9B1B5A] outline-none text-sm font-medium text-brand-deep bg-white"
                        autoComplete="name"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold uppercase tracking-wider text-brand-muted" htmlFor="gc-sender">
                        Your Name {!isAnonymous && <span className="text-[#9B1B5A]">*</span>}
                      </label>
                      <input
                        id="gc-sender"
                        type="text"
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder={isAnonymous ? "Hidden — displays Anonymous" : "Your name"}
                        disabled={isAnonymous}
                        className="w-full px-4 py-3 rounded-2xl border-2 border-brand/15 focus:border-[#9B1B5A] outline-none text-sm font-medium text-brand-deep bg-white disabled:opacity-50"
                        autoComplete="name"
                      />
                    </div>

                    <label
                      className={`flex items-center gap-3 p-3.5 rounded-2xl border cursor-pointer transition-colors ${
                        isAnonymous
                          ? "border-[#9B1B5A] bg-[#9B1B5A]/6"
                          : "border-brand/15 bg-[#FCF6F0]/60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isAnonymous}
                        onChange={(e) => setIsAnonymous(e.target.checked)}
                        className="sr-only"
                      />
                      <span
                        className={`w-11 h-6 rounded-full relative transition-colors shrink-0 ${
                          isAnonymous ? "bg-[#9B1B5A]" : "bg-brand/20"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                            isAnonymous ? "translate-x-5" : ""
                          }`}
                        />
                      </span>
                      <span className="text-xs">
                        <strong className="block text-brand-deep font-bold">Send Anonymously</strong>
                        <span className="text-brand-muted">Your name will stay hidden on the card</span>
                      </span>
                    </label>
                  </div>
                )}

                {/* ── STEP 3: PERSONAL MESSAGE ── */}
                {step === 3 && (
                  <div className="space-y-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-widest text-brand">
                        Step 3 of 5
                      </span>
                      <h2 className="font-display text-2xl font-bold text-brand-deep mt-0.5">
                        Add a Personal Note
                      </h2>
                      <p className="text-xs text-brand-muted mt-1">
                        Your card flipped to the back so you can watch your message appear live.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {MESSAGE_IDEAS.map((idea) => (
                        <button
                          key={idea.label}
                          type="button"
                          onClick={() => setMessage(idea.text)}
                          className="px-3 py-1.5 rounded-full bg-[#FCF6F0] hover:bg-brand/10 border border-brand/15 text-[11px] font-bold text-brand-deep transition-colors"
                        >
                          + {idea.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative rounded-2xl border-2 border-brand/15 focus-within:border-[#9B1B5A] bg-white overflow-hidden">
                      <textarea
                        maxLength={MAX_MESSAGE}
                        rows={4}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Write something heartfelt for the back of their card..."
                        className="w-full p-4 text-sm text-brand-deep bg-transparent outline-none resize-none leading-relaxed"
                      />
                      <span className="block px-4 pb-2.5 text-right text-[11px] font-semibold text-brand-muted">
                        {message.length} / {MAX_MESSAGE}
                      </span>
                    </div>
                  </div>
                )}

                {/* ── STEP 4: DESIGN STUDIO (COLOR PALETTE + FONT) ── */}
                {step === 4 && (
                  <div className="space-y-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-widest text-brand">
                        Step 4 of 5
                      </span>
                      <h2 className="font-display text-2xl font-bold text-brand-deep mt-0.5">
                        Card Colours &amp; Typography
                      </h2>
                      <p className="text-xs text-brand-muted mt-1">
                        Every card view updates live as you mix card, font ink, and foil accent colours.
                      </p>
                    </div>

                    {/* Curated presets */}
                    <div className="grid grid-cols-4 gap-2">
                      {CARD_COLOR_PRESETS.map((p) => {
                        const active = presetKey === p.key;
                        return (
                          <button
                            key={p.key}
                            type="button"
                            onClick={() => applyPreset(p)}
                            title={p.label}
                            className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border-2 transition-all ${
                              active
                                ? "border-[#9B1B5A] bg-[#9B1B5A]/6 scale-[1.02]"
                                : "border-brand/12 hover:border-brand/30"
                            }`}
                          >
                            <span
                              className="w-8 h-8 rounded-lg flex items-center justify-center shadow-inner border border-black/10"
                              style={{ background: shadeCardGradient(p.bg) }}
                            >
                              <span
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: p.accent }}
                              />
                            </span>
                            <span className="text-[10px] font-bold text-brand-deep truncate w-full text-center">
                              {p.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Active Layer Switcher: Card Surface vs Font Ink vs Accent Foil */}
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#FCF6F0] border border-brand/12">
                      {[
                        { key: "bg" as const, label: "Card Colour", swatch: cardBg },
                        { key: "text" as const, label: "Font Colour", swatch: cardTextColor },
                        { key: "accent" as const, label: "Foil Accent", swatch: cardAccent },
                      ].map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setColorTarget(tab.key)}
                          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[11px] font-bold transition-all ${
                            colorTarget === tab.key
                              ? "bg-white text-[#9B1B5A] shadow-sm border border-brand/15"
                              : "text-brand-muted hover:text-brand-deep"
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: tab.swatch }}
                          />
                          <span className="truncate">{tab.label}</span>
                        </button>
                      ))}
                    </div>

                    <StudioColorPicker
                      label={activeColorLabel}
                      value={activeColorValue}
                      onChange={handleColorUpdate}
                      onAutoContrast={
                        colorTarget === "text" || colorTarget === "bg"
                          ? () => setCardTextColor(recommendedTextForBg(cardBg))
                          : undefined
                      }
                      autoContrastLabel="Auto readability"
                    />

                    {/* Font Family Selector */}
                    <div className="space-y-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-brand-muted flex items-center gap-1.5">
                        <Type className="w-3.5 h-3.5 text-brand" /> Card Typography
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {CARD_FONTS.map((f) => {
                          const active = cardFont === f.key;
                          return (
                            <button
                              key={f.key}
                              type="button"
                              onClick={() => setCardFont(f.key)}
                              className={`px-3 py-1.5 rounded-xl border text-xs transition-all ${
                                active
                                  ? "border-[#9B1B5A] bg-[#9B1B5A] text-white font-bold"
                                  : "border-brand/15 bg-white text-brand-deep hover:border-brand/35"
                              }`}
                              style={{ fontFamily: f.css }}
                            >
                              {f.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* ── STEP 5: DELIVERY, SHARING & CHECKOUT ── */}
                {step === 5 && (
                  <div className="space-y-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-widest text-brand">
                        Step 5 of 5
                      </span>
                      <h2 className="font-display text-2xl font-bold text-brand-deep mt-0.5">
                        Delivery &amp; Sharing
                      </h2>
                      <p className="text-xs text-brand-muted mt-1">
                        Choose how the gift card should be sent after Paystack settles your payment.
                      </p>
                    </div>

                    {/* 3 Delivery Modes */}
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { key: "share" as const, Icon: Share2, title: "Share Link", sub: "WhatsApp / Copy" },
                        { key: "send" as const, Icon: Send, title: "Send Direct", sub: "Email / WhatsApp" },
                        { key: "schedule" as const, Icon: CalendarDays, title: "Schedule", sub: "Pick a date" },
                      ].map((opt) => {
                        const selected = deliveryMode === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setDeliveryMode(opt.key)}
                            className={`relative p-3 rounded-2xl border-2 text-center transition-all flex flex-col items-center gap-1 ${
                              selected
                                ? "border-[#9B1B5A] bg-[#9B1B5A]/7"
                                : "border-brand/15 bg-white hover:border-brand/35"
                            }`}
                          >
                            {selected && (
                              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#9B1B5A] text-white text-[10px] flex items-center justify-center">
                                ✓
                              </span>
                            )}
                            <opt.Icon className={`w-4 h-4 ${selected ? "text-[#9B1B5A]" : "text-brand-deep"}`} />
                            <strong className="text-xs text-brand-deep">{opt.title}</strong>
                            <span className="text-[10px] text-brand-muted">{opt.sub}</span>
                          </button>
                        );
                      })}
                    </div>

                    {deliveryMode === "share" ? (
                      <div className="rounded-2xl border border-brand/12 bg-[#FCF6F0]/75 p-4 space-y-3">
                        <p className="text-xs text-brand-deep leading-relaxed">
                          Right after payment, you&apos;ll unlock one-tap <strong>WhatsApp, Email, and Copy Link</strong> sharing buttons plus your live card code.
                        </p>
                        <div className="space-y-1">
                          <label htmlFor="gc-backup-email" className="text-[11px] font-bold uppercase tracking-wider text-brand-muted">
                            Backup receipt email (optional)
                          </label>
                          <input
                            id="gc-backup-email"
                            type="email"
                            value={recipientEmail}
                            onChange={(e) => setRecipientEmail(e.target.value)}
                            placeholder="your@email.com (receives the card link too)"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-brand/15 bg-white text-xs text-brand-deep outline-none focus:border-[#9B1B5A]"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-brand/12 bg-[#FCF6F0]/75 p-4 space-y-3">
                        {deliveryMode === "schedule" && (
                          <div className="space-y-1">
                            <label htmlFor="gc-senddate" className="text-[11px] font-bold uppercase tracking-wider text-brand-muted">
                              Delivery Date <span className="text-[#9B1B5A]">*</span>
                            </label>
                            <input
                              id="gc-senddate"
                              type="date"
                              value={sendDate}
                              min={tomorrowIso}
                              onChange={(e) => setSendDate(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-brand/15 bg-white text-xs font-semibold text-brand-deep outline-none focus:border-[#9B1B5A]"
                            />
                          </div>
                        )}

                        {/* Channel Toggle Pills */}
                        <div className="space-y-1.5">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-muted block">
                            Delivery Channels
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setSendChannels((prev) => ({ ...prev, whatsapp: !prev.whatsapp }))}
                              className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                                sendChannels.whatsapp
                                  ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                                  : "border-brand/15 bg-white text-brand-muted"
                              }`}
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              WhatsApp &amp; SMS
                            </button>
                            <button
                              type="button"
                              onClick={() => setSendChannels((prev) => ({ ...prev, email: !prev.email }))}
                              className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                                sendChannels.email
                                  ? "border-[#9B1B5A] bg-[#9B1B5A]/10 text-[#9B1B5A]"
                                  : "border-brand/15 bg-white text-brand-muted"
                              }`}
                            >
                              <Mail className="w-3.5 h-3.5" />
                              Branded Email
                            </button>
                          </div>
                        </div>

                        {sendChannels.whatsapp && (
                          <div className="space-y-1">
                            <label htmlFor="gc-rphone" className="text-[11px] font-bold uppercase tracking-wider text-brand-muted">
                              Recipient WhatsApp / Phone <span className="text-[#9B1B5A]">*</span>
                            </label>
                            <input
                              id="gc-rphone"
                              type="tel"
                              value={recipientPhone}
                              onChange={(e) => setRecipientPhone(e.target.value)}
                              placeholder="0712 345 678"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-brand/15 bg-white text-xs font-mono text-brand-deep outline-none focus:border-[#9B1B5A]"
                            />
                          </div>
                        )}

                        {sendChannels.email && (
                          <div className="space-y-1">
                            <label htmlFor="gc-remail" className="text-[11px] font-bold uppercase tracking-wider text-brand-muted">
                              Recipient Email <span className="text-[#9B1B5A]">*</span>
                            </label>
                            <input
                              id="gc-remail"
                              type="email"
                              value={recipientEmail}
                              onChange={(e) => setRecipientEmail(e.target.value)}
                              placeholder="recipient@example.com"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-brand/15 bg-white text-xs text-brand-deep outline-none focus:border-[#9B1B5A]"
                            />
                          </div>
                        )}

                        {/* Message Preview */}
                        <div className="rounded-xl bg-white border border-brand/10 p-3 text-[11px] text-brand-muted space-y-1">
                          <p className="font-bold text-brand-deep uppercase tracking-wider text-[10px]">
                            Message Delivery Preview
                          </p>
                          <p className="leading-relaxed">
                            &ldquo;Hi {recipientName.trim() || "there"}! You received a{" "}
                            <strong className="text-brand-deep">KSh {money(finalAmount)}</strong> TouchGift card from{" "}
                            <strong className="text-brand-deep">{senderLabel}</strong>
                            {message.trim() ? `: "${message.trim()}"` : ""}. Tap to unwrap &amp; redeem!&rdquo;
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Clean Order Summary */}
                    <div className="rounded-2xl border border-brand/12 bg-white px-4 py-3 text-xs space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-brand-muted">Recipient</span>
                        <span className="font-bold text-brand-deep">{recipientName.trim() || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-brand-muted">From</span>
                        <span className="font-semibold text-brand-deep">{senderLabel}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-brand-muted">Gift Card Credit</span>
                        <span className="font-bold text-[#9B1B5A]">KSh {money(finalAmount)}</span>
                      </div>
                    </div>
                  </div>
                )}

                {error && (
                  <p
                    className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
                    role="alert"
                  >
                    {error}
                  </p>
                )}

                {/* Navigation / Checkout Actions */}
                <div className="flex items-center gap-2.5 pt-2 border-t border-brand/10">
                  {step > 1 && (
                    <button
                      type="button"
                      onClick={() => goToStep(step - 1)}
                      className="px-4 py-3.5 rounded-2xl border border-brand/20 bg-white hover:bg-brand/5 text-xs font-bold text-brand-deep inline-flex items-center gap-1 transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Back
                    </button>
                  )}

                  {step < 5 ? (
                    <button
                      type="button"
                      onClick={() => goToStep(step + 1)}
                      className="flex-1 py-3.5 px-5 rounded-2xl bg-[#9B1B5A] hover:bg-[#7C1447] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-all shadow-sm"
                    >
                      <span>Continue to {WIZARD_STEPS[step].title}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleCheckout}
                      className="flex-1 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#9B1B5A] to-[#7C1447] hover:brightness-110 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-60"
                    >
                      {submitting
                        ? "Starting Paystack…"
                        : `Pay KSh ${money(finalAmount)} Securely →`}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT (Desktop): Viewport-Safe Sticky 3D Stage + Live Synced Angle Tiles */}
            <div className="hidden lg:block lg:col-span-7 lg:sticky lg:top-28">
              <div className="bg-white/60 border border-brand/10 rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold uppercase tracking-widest text-brand-muted">
                    Live Interactive Preview
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped((v) => !v);
                      setRotation({ x: 0, y: 0 });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-brand/15 font-bold text-brand-deep hover:border-brand/35 transition-colors"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-brand" />
                    {flipped ? "Show Front" : "Flip Card"}
                  </button>
                </div>

                <div
                  ref={stageRef}
                  role="button"
                  tabIndex={0}
                  aria-label="Interactive TouchGift card. Click to flip, drag to rotate."
                  onPointerMove={handlePointerMove}
                  onPointerLeave={resetPointer}
                  onPointerDown={handlePointerDown}
                  onPointerMoveCapture={handlePointerDrag}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={() => {
                    setDragging(false);
                    setRotation({ x: 0, y: 0 });
                  }}
                  className="gc-stage max-w-[540px] mx-auto"
                >
                  <div
                    style={{
                      width: "100%",
                      height: "100%",
                      position: "relative",
                      transformStyle: "preserve-3d" as const,
                      transition: dragging ? "none" : "transform 550ms cubic-bezier(0.2, 0.8, 0.2, 1)",
                      transform: cardTransform,
                      zIndex: 2,
                      willChange: "transform",
                    }}
                  >
                    <GiftCardPreview
                      amount={finalAmount}
                      recipientName={recipientName || "Recipient Name"}
                      senderName={senderLabel}
                      message={message || "A gift, their choice."}
                      flipped={flipped}
                      style={cardStyle}
                    />
                  </div>
                  <div className="gc-shadow" />
                </div>

                <p className="text-center text-[11px] font-medium tracking-wider text-brand/70">
                  Drag the card to tilt in 3D · Click to flip front &amp; back
                </p>

                {/* Synced 5 angle thumbnails — ALL receive style={cardStyle} */}
                <div className="grid grid-cols-5 gap-2.5 pt-1" role="group" aria-label="Card angle views">
                  {SNAP_VIEWS.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      aria-label={v.label}
                      aria-pressed={activeView === v.key}
                      onClick={() => snapTo(v)}
                      className={`gc-thumb${v.tilt} ${activeView === v.key ? "active" : ""}`}
                    >
                      <div className="gc-thumb-card">
                        <GiftCardPreview
                          amount={finalAmount}
                          recipientName={recipientName || "Recipient Name"}
                          senderName={senderLabel}
                          message={message}
                          flipped={v.flipped}
                          style={cardStyle}
                        />
                      </div>
                      <span className="gc-thumb-label">{v.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Trust & Validity Features */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-10 pt-7 border-t border-brand/12">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="flex items-start gap-3 rounded-2xl bg-white/80 border border-brand/10 p-3.5"
              >
                <span className="w-9 h-9 rounded-xl bg-brand/8 text-[#9B1B5A] flex items-center justify-center shrink-0">
                  <f.Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <strong className="block text-[11px] font-bold tracking-wider text-brand-deep">
                    {f.title}
                  </strong>
                  <span className="text-[11px] text-brand-muted leading-snug block mt-0.5">
                    {f.desc}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <style jsx>{`
        .gc-stage {
          width: 100%;
          aspect-ratio: 560 / 322;
          position: relative;
          perspective: 1600px;
          cursor: grab;
          touch-action: pan-y;
          user-select: none;
          outline: none;
        }
        .gc-shadow {
          position: absolute;
          left: 10%;
          right: 10%;
          bottom: -18px;
          height: 36px;
          background: rgba(75, 10, 40, 0.2);
          filter: blur(20px);
          border-radius: 50%;
          z-index: 1;
        }
        .gc-thumb {
          position: relative;
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding: 10px 8px 8px;
          border: 2px solid transparent;
          border-radius: 14px;
          background: #fcf6f0;
          cursor: pointer;
          text-align: center;
          transition: border-color 0.2s ease, transform 0.2s ease;
        }
        .gc-thumb:hover {
          border-color: rgba(155, 27, 90, 0.35);
          transform: translateY(-1px);
        }
        .gc-thumb.active {
          border-color: #9b1b5a;
          background: rgba(155, 27, 90, 0.05);
        }
        .gc-thumb-card {
          position: relative;
          width: 100%;
          pointer-events: none;
        }
        .gc-thumb.t .gc-thumb-card {
          transform: perspective(420px) rotateY(-24deg) rotateX(8deg);
        }
        .gc-thumb.sd .gc-thumb-card {
          transform: perspective(420px) rotateY(-64deg);
        }
        .gc-thumb-label {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.12em;
          color: #6b4c57;
        }
        .gc-thumb.active .gc-thumb-label {
          color: #9b1b5a;
        }
      `}</style>
    </div>
  );
}
