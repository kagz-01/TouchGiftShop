"use client";

import { useState, useCallback, useEffect } from "react";
import MapPinPicker, {
  type DeliveryMode,
  type SavedCheckoutAddress,
} from "./MapPinPicker";
import SurpriseToggle from "./SurpriseToggle";
import CountrySelect from "@/components/ui/CountrySelect";
import { formatKsh } from "@/lib/utils";
import { getDeliveryZone, type DeliveryZone } from "@/lib/delivery";
import { maxRedeemablePoints, pointsDiscountKsh, pointsToKsh, MIN_REDEEM_POINTS, POINTS_PER_KSH_REDEEM } from "@/lib/points";
import { CardIcon, MobileMoneyIcon, SecureIcon } from "@/components/ui/icons/PaymentIcons";
import { ShieldCheck, Package, Zap, ArrowLeft, ExternalLink, Copy, CheckCircle2, Gift, Tag, Crown, UserRound, Layers, Users, CreditCard, Smartphone, AlertTriangle, Wallet } from "lucide-react";
import type { PackagingMode } from "@/components/checkout/PackagingDecision";
import type { CartItem } from "@/lib/cart";
import { createClient } from "@/lib/supabase-browser";
import { isGuest, setGuest } from "@/lib/guest";
import GiftWrapSelector, {
  WrapType,
  WRAP_OPTIONS,
  getWrapOption,
} from "@/components/shared/GiftWrapSelector";
import { normalizeWrapType } from "@/lib/gift-wrapping";
import { useSiteConfig } from "@/components/layout/useSiteConfig";
import type { SiteConfig } from "@/lib/site-config.shared";
import { validatePhone } from "@/lib/phone";

type Step = "form" | "redirecting" | "error";

/* ── Payment method pill data ─────────────────────────────────────────────── */
type PaymentMethodId = "mpesa" | "card" | "airtel" | "bank";
const PAYMENT_METHODS: { id: PaymentMethodId; label: string; sublabel: string; bg: string; activeBg: string; badge: string }[] = [
  { id: "mpesa",  label: "M-Pesa",       sublabel: "STK push to phone",       bg: "border-gray-200 bg-white hover:border-green-300",   activeBg: "border-green-500 bg-green-50 ring-2 ring-green-400/30",  badge: "bg-[#00B300] text-white" },
  { id: "card",   label: "Debit / Credit", sublabel: "Visa · Mastercard · Amex", bg: "border-gray-200 bg-white hover:border-blue-300", activeBg: "border-blue-500 bg-blue-50 ring-2 ring-blue-400/30",     badge: "bg-[#1A1F71] text-white" },
  { id: "airtel", label: "Airtel Money",  sublabel: "Airtel mobile wallet",    bg: "border-gray-200 bg-white hover:border-red-300",     activeBg: "border-red-500 bg-red-50 ring-2 ring-red-400/30",       badge: "bg-[#E40000] text-white" },
  { id: "bank",   label: "Bank Transfer", sublabel: "Any Kenyan bank",          bg: "border-gray-200 bg-white hover:border-amber-300",   activeBg: "border-amber-500 bg-amber-50 ring-2 ring-amber-400/30",  badge: "bg-[#7C5C2E] text-white" },
];

interface LoyaltyInfo {
  tier: string;
  tierConfig?: { name: string; color: string; discount: number };
  discountPercent: number;
  totalOrders: number;
  totalSpend: number;
  totalPoints?: number;
  nextTier: string | null;
  ordersToNext: number;
}

function getNairobiClock() {
  const now = new Date();
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  const [y, m, d] = todayStr.split("-").map(Number);
  const tomorrowUtc = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + 1, 12, 0, 0));
  const tomorrowStr = tomorrowUtc.toISOString().split("T")[0];

  const hourStr =
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Nairobi",
      hour: "2-digit",
      hour12: false,
    }).formatToParts(now).find((p) => p.type === "hour")?.value ?? "12";

  return { todayStr, tomorrowStr, nairobiHour: Number(hourStr) };
}

const INPUT =
  "w-full bg-gray-50 border border-black/8 rounded-xl px-4 py-3 text-sm text-brand-deep placeholder:text-brand-muted/50 focus:outline-none focus:border-brand focus:bg-white transition-all";

export default function CheckoutForm({
  productId,
  amount,
  quantity = 1,
  engraving = "",
  giftNote = "",
  customizationImageUrl = "",
  hamperRef = "",
  initialSiteConfig,
}: {
  productId: string;
  amount: number;
  quantity?: number;
  engraving?: string;
  giftNote?: string;
  customizationImageUrl?: string;
  hamperRef?: string;
  initialSiteConfig?: SiteConfig;
}) {
  const siteConfig = useSiteConfig(initialSiteConfig);
  const wrapOptions = siteConfig.wrappingOptions ?? WRAP_OPTIONS;
  const [step, setStep] = useState<Step>("form");
  const [errorMessage, setErrorMessage] = useState("");
  const [redirectUrl, setRedirectUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [safeguards, setSafeguards] = useState({ anonymous: false, dontCall: false });
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>("area");
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone | null>(null);
  const [landmark, setLandmark] = useState("");
  const [deliveryLat, setDeliveryLat] = useState<number | null>(null);
  const [deliveryLng, setDeliveryLng] = useState<number | null>(null);
  const usePinDrop = deliveryMode === "recipient_pin";
  const [senderPhone, setSenderPhone] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [senderCountry, setSenderCountry] = useState<string>("+254");
  const [recipientCountry, setRecipientCountry] = useState<string>("+254");
  const [recipientName, setRecipientName] = useState("");
  const [senderPhoneError, setSenderPhoneError] = useState<string | null>(null);
  const [recipientPhoneError, setRecipientPhoneError] = useState<string | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethodId>("mpesa");

  // Cart items
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartCheckout, setIsCartCheckout] = useState(false);

  // Packaging mode set by PackagingDecision
  const [packagingMode, setPackagingMode] = useState<PackagingMode | null>(null);
  const [extraWrapCost, setExtraWrapCost] = useState(0);

  // Gift wrapping
  const [giftWrapStyle, setGiftWrapStyle] = useState<WrapType>("none");

  // Loyalty
  const [loyaltyInfo, setLoyaltyInfo] = useState<LoyaltyInfo | null>(null);

  // Points redemption
  const [pointsToRedeem, setPointsToRedeem] = useState(0);
  const [pointsError, setPointsError] = useState<string | null>(null);

  // Gift card redemption
  const [giftCardCode, setGiftCardCode] = useState("");
  const [giftCardBalance, setGiftCardBalance] = useState<number | null>(null);
  const [giftCardError, setGiftCardError] = useState<string | null>(null);
  const [giftCardChecking, setGiftCardChecking] = useState(false);

  // Wallet redemption
  const [walletPhone, setWalletPhone] = useState("");
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [walletApply, setWalletApply] = useState(0);
  const [walletChecking, setWalletChecking] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [walletVerified, setWalletVerified] = useState(false);

  // Delivery slots
  const [nairobiToday, setNairobiToday] = useState("");
  const [nairobiTomorrow, setNairobiTomorrow] = useState("");
  const [deliverySlots, setDeliverySlots] = useState<Array<{
    id: string; name: string; key: string; description: string;
    extraFee: number; isAvailable: boolean; cutoffPassed?: boolean; cutoffNote?: string | null; remainingSlots: number;
  }>>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [deliveryDate, setDeliveryDate] = useState("");

  // Saved addresses
  const [savedAddresses, setSavedAddresses] = useState<SavedCheckoutAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);

  // Auth prompt — account vs guest split at checkout
  const [authState, setAuthState] = useState<"loading" | "signed_in" | "anonymous">("loading");
  const [guestMode, setGuestMode] = useState(false);
  const [promptDismissed, setPromptDismissed] = useState(false);

  // Load cart items + packaging decisions from URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cartParam = params.get("cart");
    const wrappingParam = params.get("wrapping");
    const packagingParam = params.get("packaging") as PackagingMode | null;
    const wrapCostParam = params.get("wrapCost");

    if (cartParam === "true") {
      setIsCartCheckout(true);
      try {
        const raw = localStorage.getItem("touchgift_cart");
        if (raw) setCartItems(JSON.parse(raw));
      } catch {}
    }

    if (packagingParam) setPackagingMode(packagingParam);
    if (wrapCostParam) setExtraWrapCost(Number(wrapCostParam));

    if (wrappingParam) {
      setGiftWrapStyle(normalizeWrapType(wrappingParam, wrapOptions));
    }
  }, [wrapOptions]);

  // Load hamper build from server
  useEffect(() => {
    if (!hamperRef) return;
    setIsCartCheckout(true);
    fetch(`/api/hamper-builds?ref=${encodeURIComponent(hamperRef)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.hamper?.resolvedItems) {
          const items = data.hamper.resolvedItems
            .filter((i: any) => i.product)
            .map((i: any) => ({
              productId: i.productId,
              name: i.product.name,
              price: i.product.price,
              image_url: i.product.image_url,
              quantity: i.quantity,
            }));
          setCartItems(items);
        }
      })
      .catch(() => {});
  }, [hamperRef]);

  // Load loyalty info
  useEffect(() => {
    fetch("/api/loyalty")
      .then((r) => r.json())
      .then((data) => { if (data.tier) setLoyaltyInfo(data); })
      .catch(() => {});
  }, []);

  // Initialize Nairobi today/tomorrow date defaults cleanly
  useEffect(() => {
    const { todayStr, tomorrowStr, nairobiHour } = getNairobiClock();
    setNairobiToday(todayStr);
    setNairobiTomorrow(tomorrowStr);
    // Default to today if before same-day courier cutoff (2 PM), else tomorrow
    setDeliveryDate(nairobiHour < 14 ? todayStr : tomorrowStr);
  }, []);

  // Load delivery slots whenever deliveryDate updates
  useEffect(() => {
    if (!deliveryDate) return;
    let active = true;
    fetch(`/api/delivery-slots?date=${encodeURIComponent(deliveryDate)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const nextSlots: Array<{
          id: string; name: string; key: string; description: string;
          extraFee: number; isAvailable: boolean; cutoffPassed?: boolean; cutoffNote?: string | null; remainingSlots: number;
        }> = data.slots ?? [];
        setDeliverySlots(nextSlots);

        const preferred =
          nextSlots.find((s) => s.isAvailable && s.extraFee === 0) ?? null;
        setSelectedSlotId((prevId) => {
          const stillValid = nextSlots.find((s) => s.id === prevId && s.isAvailable);
          if (stillValid) return stillValid.id;
          return preferred ? preferred.id : null;
        });
      })
      .catch(() => {});
    return () => { active = false; };
  }, [deliveryDate]);

  // Load saved addresses
  useEffect(() => {
    fetch("/api/addresses")
      .then((r) => r.json())
      .then((data) => setSavedAddresses(data.addresses ?? []))
      .catch(() => {});
  }, []);

  // Detect auth state for the checkout prompt
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setAuthState("signed_in");
      else {
        setAuthState("anonymous");
        setGuestMode(isGuest());
      }
    }).catch(() => {
      setAuthState("anonymous");
      setGuestMode(isGuest());
    });
  }, []);

  const loginNext =
    typeof window !== "undefined"
      ? encodeURIComponent(window.location.pathname + window.location.search)
      : "/checkout";

  function chooseGuest() {
    setGuest();
    setGuestMode(true);
    setPromptDismissed(true);
  }

  // Gift card lookup
  const lookupGiftCard = useCallback(async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean || clean.length < 5) {
      setGiftCardBalance(null);
      setGiftCardError(null);
      return;
    }
    setGiftCardChecking(true);
    try {
      const res = await fetch(`/api/gift-cards?code=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (data.card?.is_usable && Number(data.card.balance) > 0) {
        setGiftCardCode(clean);
        setGiftCardBalance(Number(data.card.balance));
        setGiftCardError(null);
      } else {
        setGiftCardBalance(null);
        setGiftCardError(
          data.card?.is_expired
            ? "Gift card has expired"
            : data.card?.status === "claimed"
            ? "This card was already claimed into a TouchGift Wallet"
            : "Gift card invalid or has zero balance"
        );
      }
    } catch {
      setGiftCardBalance(null);
      setGiftCardError("Failed to check gift card");
    }
    setGiftCardChecking(false);
  }, []);

  // Auto-load gift card code from URL (?gc=TG-...) or saved active card
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get("gc")?.trim();
      const fromStorage = localStorage.getItem("touchgift_active_gift_card")?.trim();
      const candidate = fromUrl || fromStorage;
      if (candidate && candidate.length >= 5) {
        setGiftCardCode(candidate.toUpperCase());
        void lookupGiftCard(candidate);
      }
    } catch {}
  }, [lookupGiftCard]);

  async function lookupWallet(ph: string) {
    if (!ph || ph.replace(/\D/g, "").length < 9) return;
    setWalletChecking(true);
    setWalletError(null);
    try {
      const res = await fetch(`/api/wallet?phone=${encodeURIComponent(ph)}`);
      const data = await res.json();
      if (data.wallet) {
        setWalletBalance(Number(data.wallet.balance));
        setWalletVerified(true);
        setWalletApply(Math.min(Number(data.wallet.balance), total));
      } else {
        setWalletBalance(0);
        setWalletError("No wallet found for this number.");
      }
    } catch {
      setWalletError("Failed to check wallet.");
    }
    setWalletChecking(false);
  }

  const lookupDelivery = useCallback(async (value: string, lat?: number | null, lng?: number | null) => {
    setLandmark(value);
    setDeliveryLat(lat ?? null);
    setDeliveryLng(lng ?? null);

    if (lat != null && lng != null) {
      // Immediate local calculation while also resolving human-readable place from reverse geocode
      setDeliveryZone(getDeliveryZone(value, lat, lng));
      try {
        const res = await fetch(`/api/delivery?landmark=${encodeURIComponent(value)}&lat=${lat}&lng=${lng}`);
        const data = await res.json();
        if (data.zone) setDeliveryZone(data.zone);
        if (data.resolvedPlace && !value.trim()) {
          setLandmark(data.resolvedPlace);
        }
      } catch {}
      return;
    }

    if (value.trim().length < 2) {
      setDeliveryZone(null);
      return;
    }

    // Immediate instant client-side zone match (no lag), synced with API
    setDeliveryZone(getDeliveryZone(value, null, null));
  }, []);

  function normalizePhone(v: string, countryCode?: string) {
    const clean = v.replace(/[^0-9+]/g, "");
    if (!clean) return v;
    if (clean.startsWith("+")) return clean;
    if (countryCode === "+254") {
      if (clean.startsWith("07")) return "+254" + clean.slice(1);
      if (clean.startsWith("7") && clean.length === 9) return "+254" + clean;
      if (clean.startsWith("254")) return "+" + clean;
    }
    if (countryCode) {
      const noLead = clean.replace(/^0+/, "");
      return countryCode + noLead;
    }
    return clean;
  }

  function isPhoneValid(v: string) {
    if (!v || !v.trim()) return false;
    return validatePhone(v.trim()).isValid;
  }

  useEffect(() => { setSenderPhoneError(senderPhone ? (isPhoneValid(senderPhone) ? null : "Invalid number") : null); }, [senderPhone]);
  useEffect(() => { setRecipientPhoneError(recipientPhone ? (isPhoneValid(recipientPhone) ? null : "Invalid number") : null); }, [recipientPhone]);

  // Calculate totals
  const itemsTotal = isCartCheckout
    ? cartItems.reduce((sum, i) => sum + i.price * i.quantity, 0)
    : amount;
  const deliveryFee = usePinDrop ? 0 : (deliveryZone?.fee ?? 0);
  // wrappingCost: single-product checkout uses the in-form selector;
  // multi-item cart checkout uses the amount pre-decided in PackagingDecision (extraWrapCost)
  const selectedWrapOption = getWrapOption(giftWrapStyle, wrapOptions);
  const wrappingCost = packagingMode != null
    ? extraWrapCost
    : selectedWrapOption.price;
  const selectedSlot = deliverySlots.find((s) => s.id === selectedSlotId) ?? null;
  const activeSlotFee = selectedSlot ? selectedSlot.extraFee : 0;
  const loyaltyDiscount = loyaltyInfo && loyaltyInfo.discountPercent > 0
    ? Math.round(itemsTotal * (loyaltyInfo.discountPercent / 100))
    : 0;

  // Points redemption — mirrors server-side validation in /api/orders
  const pointsBalance = loyaltyInfo?.totalPoints ?? 0;
  const maxPoints = maxRedeemablePoints(pointsBalance, itemsTotal);
  const effectivePoints = Math.min(Math.max(0, Math.floor(pointsToRedeem || 0)), maxPoints);
  const pointsDiscount = pointsDiscountKsh(effectivePoints);

  const subtotal = itemsTotal + deliveryFee + wrappingCost - loyaltyDiscount + activeSlotFee;
  const giftCardDiscount =
    giftCardBalance != null
      ? Math.min(giftCardBalance, Math.max(0, subtotal - pointsDiscount))
      : 0;
  const giftCardRemainingAfter =
    giftCardBalance != null ? Math.max(0, giftCardBalance - giftCardDiscount) : 0;
  const walletDiscount = walletVerified
    ? Math.min(walletApply, walletBalance ?? 0, Math.max(0, subtotal - pointsDiscount - giftCardDiscount))
    : 0;
  const total = Math.max(0, subtotal - giftCardDiscount - pointsDiscount - walletDiscount);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");
    setRedirectUrl(null);

    if (deliveryMode === "area" && !landmark.trim()) {
      setErrorMessage("Please type a delivery area or landmark, drop a live pin, or choose Ask Recipient.");
      setStep("error");
      return;
    }
    if (deliveryMode === "live_pin" && (deliveryLat == null || deliveryLng == null)) {
      setErrorMessage("Please tap on the map or click Use My Current GPS to drop your delivery pin.");
      setStep("error");
      return;
    }

    setStep("redirecting");

    const normalizedSender = normalizePhone(senderPhone);
    const normalizedRecipient = normalizePhone(recipientPhone);
    const form = new FormData(e.currentTarget);

    try {
      // Create orders for each item (or single item)
      const itemsToOrder = isCartCheckout && cartItems.length > 0
        ? cartItems
        : [{ productId, name: "", price: amount, image_url: null, quantity }];

      const orderIds: string[] = [];

      for (const item of itemsToOrder) {
        const isPrimaryRow = orderIds.length === 0;
        const rowBaseDelivery = isPrimaryRow ? deliveryFee : 0;
        const rowSlotFee = isPrimaryRow ? activeSlotFee : 0;
        const rowWrapCost = isPrimaryRow ? wrappingCost : 0;

        const orderRes = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: item.productId,
            totalAmount: item.price * item.quantity,
            senderName: form.get("senderName"),
            senderPhone: normalizedSender,
            recipientName: form.get("recipientName"),
            recipientPhone: normalizedRecipient,
            isAnonymous: safeguards.anonymous,
            dontCallRecipient: safeguards.dontCall,
            deliveryLandmark: usePinDrop ? "" : landmark.trim(),
            deliveryLat: deliveryMode === "live_pin" ? deliveryLat : null,
            deliveryLng: deliveryMode === "live_pin" ? deliveryLng : null,
            deliveryMode,
            giftNote: (item as CartItem).giftNote || form.get("giftNote") || giftNote,
            engraving: (item as CartItem).personalization || engraving || undefined,
            customizationImageUrl: (item as CartItem).customizationImageUrl || undefined,
            quantity: item.quantity,
            shippingFee: rowBaseDelivery + rowSlotFee,
            baseDeliveryFee: rowBaseDelivery,
            slotExtraFee: rowSlotFee,
            slotName: selectedSlot?.name ?? "Flexible Standard Window",
            deliveryDate,
            wrappingCost: rowWrapCost,
            wrappingLabel:
              rowWrapCost > 0
                ? packagingMode
                  ? "Cart Gift Packaging"
                  : selectedWrapOption.label
                : undefined,
            recipientPinRequested: usePinDrop,
            // Points redemption applies to the first order only
            pointsToRedeem: isPrimaryRow && effectivePoints > 0 ? effectivePoints : undefined,
            // Gift card applies to the first order only — server derives and caps real balance
            giftCardCode: isPrimaryRow ? giftCardCode || undefined : undefined,
            giftCardDiscount: isPrimaryRow ? Math.round(giftCardDiscount) : 0,
            customStems: (() => {
              if (!isCartCheckout) {
                const s = Number(
                  (typeof window !== "undefined"
                    ? new URLSearchParams(window.location.search).get("stems")
                    : null) || 0
                );
                return s >= 12 ? s : undefined;
              }
              const m = (item as { selectedSize?: string })?.selectedSize?.match(
                /^(\d+)\s*stems?$/i
              );
              const s = m ? Number(m[1]) : 0;
              return s >= 12 ? s : undefined;
            })(),
          }),
        });

        const orderData = await orderRes.json();
        if (!orderRes.ok) throw new Error(orderData.error?.formErrors?.join(", ") ?? orderData.error ?? "Failed to create order.");
        orderIds.push(orderData.order.id);
      }

      // Create payment for the total
      const paymentRes = await fetch("/api/payment/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: total,
          merchantReference: orderIds.length === 1 ? orderIds[0] : `multi-${orderIds.join(",")}`,
          description: isCartCheckout
            ? `TouchGift order (${cartItems.length} items)`
            : `TouchGift order #${orderIds[0].slice(0, 8)}`,
          phoneNumber: normalizedSender,
          email: senderEmail.trim() || undefined,
          name: (form.get("senderName") as string) || undefined,
          preferredChannel: selectedPaymentMethod,
          walletPhone: walletVerified ? walletPhone : undefined,
          walletDiscount: walletVerified ? walletDiscount : 0,
        }),
      });

      const paymentData = await paymentRes.json();
      if (!paymentRes.ok) throw new Error(paymentData.error ?? "Failed to start payment.");

      // Book delivery slot if selected (works for both signed-in and guest buyers)
      if (selectedSlotId && deliveryDate) {
        for (const oid of orderIds) {
          await fetch("/api/delivery-slots/book", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slotId: selectedSlotId, deliveryDate, orderId: oid }),
          }).catch(() => {});
        }
      }

      // Generate recipient pin-drop token quietly so /payment-success can share it once payment is confirmed
      if (usePinDrop) {
        try {
          for (const oid of orderIds) {
            await fetch("/api/pin-drop/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orderId: oid }),
            });
          }
        } catch { /* admin can resend from TouchGift Desk */ }
      }

      setRedirectUrl(paymentData.redirectUrl ?? null);

      if (paymentData.settledDirect && paymentData.redirectUrl) {
        if (isCartCheckout) {
          try {
            localStorage.removeItem("touchgift_cart");
          } catch {}
        }
        if (giftCardBalance != null && giftCardRemainingAfter <= 0) {
          try {
            localStorage.removeItem("touchgift_active_gift_card");
          } catch {}
        }
        window.location.href = paymentData.redirectUrl;
        return;
      }

      // Attempt in-page Paystack Popup first for a seamless on-site luxury experience
      if (paymentData.accessCode && typeof window !== "undefined") {
        try {
          const loadPaystack = () => {
            return new Promise<void>((resolve, reject) => {
              if ((window as any).PaystackPop) {
                resolve();
                return;
              }
              const script = document.createElement("script");
              script.src = "https://js.paystack.co/v1/inline.js";
              script.async = true;
              script.onload = () => resolve();
              script.onerror = () => reject(new Error("Popup blocked"));
              document.body.appendChild(script);
            });
          };

          await loadPaystack();
          const popup = new (window as any).PaystackPop();
          popup.resumeTransaction(paymentData.accessCode, {
            onSuccess: () => {
              if (isCartCheckout) localStorage.removeItem("touchgift_cart");
              const ref = orderIds.length === 1 ? orderIds[0] : `multi-${orderIds.join(",")}`;
              window.location.href = `/payment-success?ref=${encodeURIComponent(ref)}`;
            },
            onCancel: () => {
              setStep("form");
            },
          });
          return;
        } catch (popupErr) {
          console.warn("Paystack popup not available, redirecting to checkout:", popupErr);
        }
      }

      try { if (paymentData.redirectUrl) window.location.href = paymentData.redirectUrl; } catch { /* ignore */ }
    } catch (err: any) {
      setStep("error");
      setErrorMessage(err?.message ?? "Payment flow failed.");
    }
  }

  /* ── Redirecting State ── */
  if (step === "redirecting") {
    return (
      <div className="max-w-md mx-auto">
        <div className="bg-white rounded-3xl border border-black/6 shadow-sm p-10 text-center">
          <div className="w-16 h-16 bg-brand/8 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <div className="w-7 h-7 border-[3px] border-brand border-t-transparent rounded-full animate-spin" />
          </div>
          <h3 className="font-display text-xl font-bold text-brand-deep mb-2">Taking you to payment…</h3>
          <p className="text-sm text-brand-muted mb-6">
            You&apos;ll complete your <span className="font-semibold text-brand-deep">{formatKsh(total)}</span> payment securely via Paystack.
          </p>
          {redirectUrl && (
            <div className="space-y-3 mt-4">
              <p className="text-xs text-brand-muted">Didn&apos;t redirect automatically?</p>
              <div className="flex gap-2 justify-center">
                <button
                  type="button"
                  onClick={() => window.open(redirectUrl, "_blank")}
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-brand text-white text-sm font-semibold rounded-xl hover:bg-brand-dark transition-colors"
                >
                  Open payment page
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(redirectUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-gray-100 text-brand-deep text-sm font-semibold rounded-xl hover:bg-gray-200 transition-colors"
                >
                  {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied!" : "Copy link"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ── Main Form ── */
  return (
    <form onSubmit={handleSubmit}>
      <div role="status" aria-live="polite" className="sr-only">
        {step === "error" && errorMessage ? `Error: ${errorMessage}` : ""}
        {senderPhoneError ? ` ${senderPhoneError}` : ""}
        {recipientPhoneError ? ` ${recipientPhoneError}` : ""}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-[1fr_360px] gap-6 items-start">

        {/* ── LEFT: Form ── */}
        <div className="space-y-4">
          {step === "error" && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-600 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
              <p>{errorMessage}</p>
            </div>
          )}

          {/* Packaging mode banner — shown when coming from multi-item cart */}
          {packagingMode && (
            <div className={`rounded-2xl border px-4 py-3 flex items-center gap-3 text-sm ${
              packagingMode === "hamper"
                ? "bg-amber-50 border-amber-200 text-amber-900"
                : packagingMode === "individual"
                ? "bg-sky-50 border-sky-200 text-sky-900"
                : "bg-emerald-50 border-emerald-200 text-emerald-900"
            }`}>
              {packagingMode === "hamper" && <Layers className="w-4 h-4 flex-shrink-0" />}
              {packagingMode === "individual" && <Package className="w-4 h-4 flex-shrink-0" />}
              {packagingMode === "multi_recipient" && <Users className="w-4 h-4 flex-shrink-0" />}
              <div>
                <span className="font-bold mr-1">
                  {packagingMode === "hamper" && "Hamper Mode"}
                  {packagingMode === "individual" && "Individual Wrapping"}
                  {packagingMode === "multi_recipient" && "Multi-Recipient"}
                </span>
                {extraWrapCost > 0 && (
                  <span className="font-normal">
                    · +KSh {extraWrapCost.toLocaleString("en-US")} packaging included
                  </span>
                )}
              </div>
            </div>
          )}

          {/* SECTION: Account prompt — create account, sign in, or continue as guest */}
          {authState === "anonymous" && !promptDismissed && !guestMode && (
            <div className="bg-gradient-to-br from-brand/[0.06] to-gold/[0.08] rounded-3xl border border-brand/15 shadow-sm p-6 space-y-4">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-2xl bg-brand/10 flex items-center justify-center flex-shrink-0">
                  <UserRound className="w-5 h-5 text-brand" />
                </span>
                <div>
                  <h2 className="font-display font-bold text-brand-deep">Checkout with an account?</h2>
                  <p className="text-sm text-brand-muted mt-0.5">You can order without one — but accounts unlock the full experience.</p>
                </div>
              </div>
              <ul className="space-y-1.5 text-sm text-brand-deep">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" /> Earn loyalty points &amp; tier discounts on every order</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" /> Full order history &amp; delivery tracking</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" /> Saved addresses, reminders &amp; referral earnings</li>
              </ul>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <a
                  href={`/login?mode=signup&next=${loginNext}`}
                  className="flex-1 text-center bg-brand text-white font-bold text-sm py-3 rounded-xl hover:bg-brand-dark hover:shadow-lg hover:-translate-y-0.5 transition-all"
                >
                  Create account
                </a>
                <a
                  href={`/login?next=${loginNext}`}
                  className="flex-1 text-center bg-white text-brand-deep border border-surface-border font-bold text-sm py-3 rounded-xl hover:border-brand/40 transition-colors"
                >
                  Sign in
                </a>
              </div>
              <button
                type="button"
                onClick={chooseGuest}
                className="w-full text-center text-sm font-semibold text-brand-muted hover:text-brand py-1 transition-colors"
              >
                Continue as guest → <span className="font-normal text-brand-muted/70">order without an account (no points or history)</span>
              </button>
            </div>
          )}

          {/* Guest mode banner — minimum functionality notice */}
          {authState === "anonymous" && guestMode && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-amber-800 flex items-start justify-between gap-3">
              <p>
                <span className="font-bold">Guest checkout.</span> Your order will be delivered, but it won&apos;t earn points or appear in order history.{" "}
                <a href={`/login?next=${loginNext}`} className="underline font-semibold">Sign in</a> or{" "}
                <a href={`/login?mode=signup&next=${loginNext}`} className="underline font-semibold">create an account</a> for the full experience.
              </p>
              <button type="button" onClick={() => setPromptDismissed(true)} className="text-amber-500 hover:text-amber-700 flex-shrink-0" aria-label="Dismiss">
                ✕
              </button>
            </div>
          )}

          {/* SECTION: Sender */}
          <div className="bg-white rounded-3xl border border-black/6 shadow-sm p-6 space-y-4">
            <h2 className="font-display font-bold text-brand-deep">Your details</h2>
            <div>
              <label htmlFor="co-sender-name" className="text-xs font-semibold text-brand-muted uppercase tracking-wider block mb-1.5">Your name</label>
              <input id="co-sender-name" name="senderName" required placeholder="e.g. Amina Wanjiku" className={INPUT} />
            </div>
            <div>
              <label htmlFor="co-sender-phone" className="text-xs font-semibold text-brand-muted uppercase tracking-wider block mb-1.5">Your phone number</label>
              <div className="flex items-center gap-3">
                <div className="shrink-0">
                  <CountrySelect value={senderCountry} onChange={setSenderCountry} className="!w-28" ariaLabel="sender country code" />
                </div>
                <input
                  id="co-sender-phone"
                  name="senderPhone" required type="tel"
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value)}
                  onBlur={(e) => setSenderPhone(normalizePhone(e.target.value.trim(), senderCountry))}
                  placeholder="07XX XXX XXX"
                  maxLength={15}
                  className={`${INPUT} flex-1 ${senderPhoneError ? "!border-red-400 !bg-red-50" : ""}`}
                />
              </div>
              {senderPhoneError
                ? <p className="text-xs text-red-500 mt-1.5">{senderPhoneError}</p>
                : <p className="text-[12px] text-brand-muted mt-1.5">We auto-format common local numbers to the selected country code</p>
              }
            </div>
            <div>
              <label htmlFor="co-sender-email" className="text-xs font-semibold text-brand-muted uppercase tracking-wider block mb-1.5">
                Email for receipt &amp; updates <span className="normal-case font-normal">(optional)</span>
              </label>
              <input
                id="co-sender-email"
                name="senderEmail"
                type="email"
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="e.g. amina@gmail.com"
                className={INPUT}
              />
              <p className="text-[12px] text-brand-muted mt-1.5">
                Paystack sends your payment receipt &amp; any refund updates here. Leave blank for fast M-Pesa checkout.
              </p>
            </div>
          </div>

          {/* SECTION: Recipient */}
          <div className="bg-white rounded-3xl border border-black/6 shadow-sm p-6 space-y-4">
            <h2 className="font-display font-bold text-brand-deep">Recipient details</h2>
            <div>
              <label htmlFor="co-recipient-name" className="text-xs font-semibold text-brand-muted uppercase tracking-wider block mb-1.5">Their name</label>
              <input
                id="co-recipient-name"
                name="recipientName" required
                placeholder="e.g. Brian Kamau"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className={INPUT}
              />
            </div>
            <div>
              <label htmlFor="co-recipient-phone" className="text-xs font-semibold text-brand-muted uppercase tracking-wider block mb-1.5">Their phone number</label>
              <div className="flex items-center gap-3">
                <div className="shrink-0">
                  <CountrySelect value={recipientCountry} onChange={setRecipientCountry} className="!w-28" ariaLabel="recipient country code" />
                </div>
                <input
                  id="co-recipient-phone"
                  name="recipientPhone" required type="tel"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  onBlur={(e) => setRecipientPhone(normalizePhone(e.target.value.trim(), recipientCountry))}
                  placeholder="07XX XXX XXX"
                  maxLength={15}
                  className={`${INPUT} flex-1 ${recipientPhoneError ? "!border-red-400 !bg-red-50" : ""}`}
                />
              </div>
              {recipientPhoneError && <p className="text-xs text-red-500 mt-1.5">{recipientPhoneError}</p>}
            </div>
          </div>

          {/* SECTION: Delivery */}
          <div className="bg-white rounded-3xl border border-black/6 shadow-sm p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-brand-deep">Delivery Location &amp; Timing</h2>
              <span className="text-[11px] text-brand-muted">
                Dispatched from CBD · Viewpark Towers
              </span>
            </div>

            <MapPinPicker
              mode={deliveryMode}
              onModeChange={(nextMode) => {
                setDeliveryMode(nextMode);
                if (nextMode === "recipient_pin") {
                  setDeliveryZone(null);
                } else if (nextMode === "area" && landmark.trim()) {
                  void lookupDelivery(landmark, null, null);
                } else if (nextMode === "live_pin" && deliveryLat != null && deliveryLng != null) {
                  void lookupDelivery(landmark, deliveryLat, deliveryLng);
                }
              }}
              landmark={landmark}
              deliveryLat={deliveryLat}
              deliveryLng={deliveryLng}
              deliveryZone={deliveryZone}
              recipientPhone={recipientPhone}
              recipientName={recipientName || undefined}
              savedAddresses={savedAddresses}
              selectedAddressId={selectedAddressId}
              onSelectSavedAddress={(addr) => {
                setSelectedAddressId(addr.id);
                void lookupDelivery(
                  addr.landmark || addr.address_line1,
                  addr.latitude,
                  addr.longitude
                );
              }}
              onLocationChange={(text, lat, lng) => {
                setSelectedAddressId(null);
                void lookupDelivery(text, lat, lng);
              }}
            />

            {/* Delivery Date & Date-Filtered Time Windows */}
            <div className="space-y-3 pt-2 border-t border-black/5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-brand-muted uppercase tracking-wider">
                  Delivery Date
                </label>
                {deliveryDate && (
                  <span className="text-[11px] font-medium text-brand-deep">
                    {new Date(`${deliveryDate}T12:00:00Z`).toLocaleDateString("en-KE", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {nairobiToday && (
                  <button
                    type="button"
                    onClick={() => setDeliveryDate(nairobiToday)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      deliveryDate === nairobiToday
                        ? "border-brand bg-brand/5 text-brand-deep"
                        : "border-black/8 bg-gray-50 text-brand-muted hover:border-brand/30"
                    }`}
                  >
                    Today
                  </button>
                )}
                {nairobiTomorrow && (
                  <button
                    type="button"
                    onClick={() => setDeliveryDate(nairobiTomorrow)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      deliveryDate === nairobiTomorrow
                        ? "border-brand bg-brand/5 text-brand-deep"
                        : "border-black/8 bg-gray-50 text-brand-muted hover:border-brand/30"
                    }`}
                  >
                    Tomorrow
                  </button>
                )}
                <input
                  type="date"
                  aria-label="Choose custom delivery date"
                  min={nairobiToday || undefined}
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="py-2 px-2.5 rounded-xl border border-black/8 bg-gray-50 text-xs font-semibold text-brand-deep focus:outline-none focus:border-brand"
                />
              </div>

              {deliverySlots.length > 0 && (
                <div className="space-y-2 pt-1">
                  <label className="text-xs font-semibold text-brand-muted uppercase tracking-wider block">
                    Preferred Delivery Window
                  </label>
                  <div className="space-y-2">
                    <label
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                        selectedSlotId === null
                          ? "border-brand bg-brand/5"
                          : "border-black/8 hover:border-brand/30"
                      }`}
                      onClick={() => setSelectedSlotId(null)}
                    >
                      <input
                        type="radio"
                        name="deliverySlot"
                        checked={selectedSlotId === null}
                        onChange={() => setSelectedSlotId(null)}
                        className="w-4 h-4 text-brand focus:ring-brand"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-brand-deep">
                          Flexible Standard Window
                        </p>
                        <p className="text-[12px] text-brand-muted">
                          Dispatched on the next courier run for your selected date
                        </p>
                      </div>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 shrink-0">
                        Free
                      </span>
                    </label>

                    {deliverySlots.map((slot) => {
                      const disabled = !slot.isAvailable;
                      const selected = selectedSlotId === slot.id && !disabled;
                      return (
                        <label
                          key={slot.id}
                          className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                            disabled
                              ? "border-black/5 bg-gray-50/80 opacity-60 cursor-not-allowed"
                              : selected
                              ? "border-brand bg-brand/5 cursor-pointer"
                              : "border-black/8 hover:border-brand/30 cursor-pointer"
                          }`}
                          onClick={() => {
                            if (disabled) return;
                            setSelectedSlotId(slot.id);
                          }}
                        >
                          <input
                            type="radio"
                            name="deliverySlot"
                            disabled={disabled}
                            checked={selected}
                            onChange={() => {
                              if (disabled) return;
                              setSelectedSlotId(slot.id);
                            }}
                            className="w-4 h-4 text-brand focus:ring-brand"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-brand-deep">{slot.name}</p>
                            <p className="text-[12px] text-brand-muted">
                              {slot.cutoffPassed && slot.cutoffNote
                                ? slot.cutoffNote
                                : slot.description}
                            </p>
                          </div>
                          {slot.extraFee > 0 ? (
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                              +{formatKsh(slot.extraFee)}
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 shrink-0">
                              Free
                            </span>
                          )}
                          {!slot.cutoffPassed && slot.remainingSlots <= 5 && slot.remainingSlots > 0 && (
                            <span className="text-[11px] font-bold text-orange-600 shrink-0">
                              {slot.remainingSlots} left
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* SECTION: Gift Wrapping — only shown for single-product checkout */}
          {!packagingMode && (
            <div className="bg-white rounded-3xl border border-black/6 shadow-sm p-5 sm:p-6">
              <GiftWrapSelector
                value={giftWrapStyle}
                onChange={setGiftWrapStyle}
                options={wrapOptions}
                theme="b2c"
              />
            </div>
          )}

          {/* SECTION: Gift note */}
          <div className="bg-white rounded-3xl border border-black/6 shadow-sm p-6 space-y-3">
            <div>
              <h2 className="font-display font-bold text-brand-deep">Gift note</h2>
              <p className="text-xs text-brand-muted mt-0.5">Optional — printed and attached to the gift</p>
            </div>
            <label htmlFor="co-giftnote" className="sr-only">Gift note</label>
            <textarea
              id="co-giftnote"
              name="giftNote"
              defaultValue={giftNote}
              rows={3}
              placeholder="Write a heartfelt message to attach with the gift…"
              className={`${INPUT} resize-none`}
            />
          </div>

          {/* SECTION: Surprise Safeguard */}
          <SurpriseToggle onChange={setSafeguards} />
        </div>

        {/* ── RIGHT: Order Summary (sticky on desktop) ── */}
        <div className="lg:sticky lg:top-20 space-y-4">
          {/* Summary card */}
          <div className="bg-white rounded-3xl border border-black/6 shadow-sm overflow-hidden">
            <div className="bg-gradient-to-br from-brand-dark to-brand px-6 py-5">
              <p className="text-[12px] font-semibold text-white/60 uppercase tracking-wider mb-1">Order summary</p>
              <p className="font-display text-2xl font-bold text-white">{formatKsh(total)}</p>
              <p className="text-xs text-white/75 mt-1">
                Items {formatKsh(itemsTotal)}
                {!usePinDrop && deliveryZone ? ` + Delivery ${formatKsh(deliveryFee)}` : ""}
                {activeSlotFee > 0 ? ` + Slot ${formatKsh(activeSlotFee)}` : ""}
                {wrappingCost > 0 ? ` + Wrap ${formatKsh(wrappingCost)}` : ""}
              </p>
            </div>
            <div className="p-5 space-y-3 text-sm">
              {/* Items */}
              {isCartCheckout && cartItems.length > 0 ? (
                cartItems.map((item, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span className="text-brand-muted truncate flex-1 mr-2">
                      {item.quantity > 1 ? `${item.quantity}× ` : ""}{item.name}
                    </span>
                    <span className="font-medium">{formatKsh(item.price * item.quantity)}</span>
                  </div>
                ))
              ) : (
                <div className="flex justify-between">
                  <span className="text-brand-muted">{quantity > 1 ? `${quantity}× item` : "1 item"}</span>
                  <span className="font-medium">{formatKsh(amount)}</span>
                </div>
              )}

              {/* Distance Delivery */}
              {deliveryZone && !usePinDrop && (
                <div className="flex justify-between gap-2">
                  <span className="text-brand-muted truncate">
                    Delivery ({deliveryZone.name}
                    {deliveryZone.distanceKm != null ? ` · ${deliveryZone.distanceKm} km` : ""})
                  </span>
                  <span className="font-medium whitespace-nowrap">
                    {deliveryZone.fee === 0 ? "Free" : formatKsh(deliveryZone.fee)}
                  </span>
                </div>
              )}
              {usePinDrop && (
                <div className="flex justify-between gap-2">
                  <span className="text-brand-muted">Base Delivery Fee</span>
                  <span className="text-emerald-600 font-semibold text-xs">Calculated after pin drop (KSh 0 now)</span>
                </div>
              )}

              {/* Delivery Time Window (transparently itemized!) */}
              <div className="flex justify-between gap-2">
                <span className="text-brand-muted truncate">
                  Time Window ({selectedSlot ? selectedSlot.name : "Flexible Standard"})
                </span>
                <span className="font-medium whitespace-nowrap">
                  {activeSlotFee > 0 ? formatKsh(activeSlotFee) : "Free"}
                </span>
              </div>

              {/* Gift wrapping */}
              {wrappingCost > 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-brand-muted flex items-center gap-1.5 min-w-0">
                    <Gift className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="truncate">
                      {packagingMode ? "Gift wrapping" : selectedWrapOption.label}
                    </span>
                  </span>
                  <span className="font-medium whitespace-nowrap">{formatKsh(wrappingCost)}</span>
                </div>
              )}

              {/* Loyalty discount */}
              {loyaltyInfo && loyaltyInfo.discountPercent > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span className="flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5" />
                    {loyaltyInfo.tier} ({loyaltyInfo.discountPercent}% off)
                  </span>
                  <span className="font-medium">-{formatKsh(loyaltyDiscount)}</span>
                </div>
              )}

              {walletDiscount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span className="flex items-center gap-1.5"><Wallet className="w-4 h-4" aria-hidden="true" /> Wallet credit</span>
                  <span className="font-medium">-{formatKsh(walletDiscount)}</span>
                </div>
              )}

              {engraving && (
                <div className="border-t border-black/5 pt-3">
                  <p className="text-brand-muted text-xs">Engraving: &ldquo;{engraving}&rdquo;</p>
                </div>
              )}

              {customizationImageUrl && (
                <div className="border-t border-black/5 pt-3">
                  <p className="text-brand-muted text-xs mb-2">Custom Design:</p>
                  <img
                    src={customizationImageUrl}
                    alt="Custom design preview"
                    className="w-20 h-20 object-cover rounded-lg border border-black/10"
                  />
                </div>
              )}

              <div className="border-t border-black/5 pt-3 flex justify-between font-bold text-brand-deep">
                <span>Total</span>
                <span>{formatKsh(total)}</span>
              </div>
              {deliveryZone && <p className="text-xs text-brand-muted">{deliveryZone.timeframe}</p>}
            </div>
          </div>

          {/* Loyalty tier badge */}
          {loyaltyInfo && (
            <div className="bg-white rounded-3xl border border-black/6 shadow-sm p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-gold to-gold-light flex items-center justify-center">
                <Crown className="w-5 h-5 text-brand-deep" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-semibold text-brand-deep capitalize">{loyaltyInfo.tier} Member</p>
                <p className="text-[12px] text-brand-muted">
                  {loyaltyInfo.discountPercent > 0
                    ? `${loyaltyInfo.discountPercent}% off every order`
                    : loyaltyInfo.ordersToNext > 0
                      ? `${loyaltyInfo.ordersToNext} more orders for ${loyaltyInfo.nextTier}`
                      : "You've reached the top tier!"}
                </p>
              </div>
            </div>
          )}

          {/* Gift Card Redemption */}
          <div className="bg-white rounded-3xl border border-black/6 shadow-sm p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Gift className="w-4 h-4 text-brand" />
              <p className="text-sm font-semibold text-brand-deep">Have a gift card?</p>
            </div>
            <div className="flex gap-2">
              <input
                id="co-giftcard"
                type="text"
                aria-label="Gift card code"
                placeholder="TG-XXXXXXXX"
                value={giftCardCode}
                onChange={(e) => setGiftCardCode(e.target.value.toUpperCase())}
                onBlur={() => lookupGiftCard(giftCardCode)}
                className={`${INPUT} flex-1 font-mono text-xs`}
              />
              <button
                type="button"
                onClick={() => lookupGiftCard(giftCardCode)}
                disabled={giftCardChecking || !giftCardCode}
                className="px-4 py-2 bg-brand/10 text-brand rounded-xl text-xs font-semibold hover:bg-brand/20 transition-colors disabled:opacity-50"
              >
                {giftCardChecking ? "Checking..." : "Apply"}
              </button>
            </div>
            {giftCardDiscount > 0 && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 space-y-0.5">
                <p className="font-semibold">
                  Gift card applied: -{formatKsh(giftCardDiscount)}
                </p>
                <p className="text-[11px] text-emerald-700">
                  {giftCardRemainingAfter > 0
                    ? `${formatKsh(giftCardRemainingAfter)} credit stays live on ${giftCardCode} for your next gift.`
                    : "Uses full remaining balance on this card."}
                </p>
              </div>
            )}
            {giftCardError && (
              <p className="text-xs text-red-500">{giftCardError}</p>
            )}
          </div>

          {/* Wallet Balance */}
          <div className="bg-white rounded-3xl border border-black/6 shadow-sm p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5" aria-hidden="true" />
              <p className="text-sm font-semibold text-brand-deep">Pay with Wallet</p>
              {walletBalance !== null && (
                <span className="ml-auto text-xs font-bold text-emerald-600">KES {walletBalance.toLocaleString()} available</span>
              )}
            </div>

            {!walletVerified ? (
              <div className="flex gap-2">
                <input
                  id="co-wallet-phone"
                  type="tel"
                  aria-label="Wallet phone number"
                  placeholder="07XX XXX XXX"
                  value={walletPhone}
                  onChange={e => setWalletPhone(e.target.value)}
                  className={`${INPUT} flex-1`}
                />
                <button
                  type="button"
                  onClick={() => lookupWallet(walletPhone)}
                  disabled={walletChecking || !walletPhone}
                  className="px-4 py-2 bg-emerald-500/10 text-emerald-700 rounded-xl text-xs font-semibold hover:bg-emerald-500/20 transition-colors disabled:opacity-50"
                >
                  {walletChecking ? "Checking…" : "Check"}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-brand-muted">Apply from wallet</span>
                  <button type="button" onClick={() => { setWalletVerified(false); setWalletBalance(null); setWalletApply(0); setWalletError(null); }} className="text-xs text-brand-muted underline">Change</button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.min(walletBalance ?? 0, subtotal - giftCardDiscount - pointsDiscount)}
                  step={50}
                  value={walletApply}
                  onChange={e => setWalletApply(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
                <div className="flex justify-between text-xs">
                  <span className="text-brand-muted">KES 0</span>
                  <span className="text-emerald-700 font-bold">-KES {walletApply.toLocaleString()} from wallet</span>
                  <span className="text-brand-muted">KES {Math.min(walletBalance ?? 0, subtotal).toLocaleString()}</span>
                </div>
                {walletApply > 0 && total > 0 && (
                  <p className="text-[12px] text-brand-muted">
                    Remaining <span className="font-bold text-brand-deep">{formatKsh(total)}</span> paid via {selectedPaymentMethod === 'card' ? 'Card' : selectedPaymentMethod === 'airtel' ? 'Airtel Money' : selectedPaymentMethod === 'bank' ? 'Bank Transfer' : 'M-Pesa'}
                  </p>
                )}
                {walletApply > 0 && total === 0 && (
                  <p className="text-[12px] text-emerald-600 font-semibold">✓ Fully covered by wallet — no additional payment needed!</p>
                )}
              </div>
            )}

            {walletError && <p className="text-xs text-red-500">{walletError}</p>}
          </div>

          {/* Points redemption */}

          {pointsBalance >= MIN_REDEEM_POINTS && (
            <div className="bg-white rounded-3xl border border-black/6 shadow-sm p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-brand-deep">Redeem Points</p>
                <span className="text-xs font-bold text-brand">{pointsBalance.toLocaleString()} pts</span>
              </div>
              <p className="text-[12px] text-brand-muted">
                {POINTS_PER_KSH_REDEEM} pts = KSh 1 · min {MIN_REDEEM_POINTS} pts · max {maxPoints.toLocaleString()} pts this order
              </p>
              <div className="flex items-center gap-2">
                <input
                  id="co-points"
                  type="number"
                  aria-label="Loyalty points to redeem"
                  min={0}
                  step={POINTS_PER_KSH_REDEEM * 50}
                  value={pointsToRedeem || ""}
                  onChange={(e) => {
                    const v = Math.floor(Number(e.target.value) || 0);
                    if (v > maxPoints) {
                      setPointsError(`Max ${maxPoints.toLocaleString()} pts for this order`);
                      setPointsToRedeem(maxPoints);
                    } else if (v > 0 && v < MIN_REDEEM_POINTS) {
                      setPointsError(`Minimum ${MIN_REDEEM_POINTS} pts`);
                      setPointsToRedeem(v);
                    } else {
                      setPointsError(null);
                      setPointsToRedeem(v);
                    }
                  }}
                  placeholder="Points to redeem"
                  className={`${INPUT} flex-1`}
                />
                <div className="px-4 py-2 bg-emerald-50 border border-emerald-100 rounded-xl text-xs font-bold text-emerald-700 whitespace-nowrap">
                  -{formatKsh(pointsDiscount)}
                </div>
              </div>
              {pointsError && <p className="text-xs text-red-500">{pointsError}</p>}
            </div>
          )}

          {/* Trust badges */}
          <div className="bg-white rounded-3xl border border-black/6 shadow-sm p-5 space-y-3">
            {[
              { icon: <Zap className="w-4 h-4 text-gold-dark" />, text: "On-time delivery or it's free" },
              { icon: <Package className="w-4 h-4 text-brand" />, text: "Photo proof before dispatch" },
              { icon: <ShieldCheck className="w-4 h-4 text-emerald-500" />, text: "Your identity stays private" },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="w-8 h-8 bg-gray-50 rounded-xl flex items-center justify-center flex-shrink-0 border border-black/5">
                  {item.icon}
                </div>
                <span className="text-xs font-medium text-brand-muted">{item.text}</span>
              </div>
            ))}
          </div>

          {/* Payment Method Selector */}
          <div className="bg-white rounded-3xl border border-black/6 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-brand-deep">Select Payment Method</p>
              <span className="text-[12px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100 uppercase tracking-wide">
                Instant Settlement
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((pm) => {
                const isSelected = selectedPaymentMethod === pm.id;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setSelectedPaymentMethod(pm.id)}
                    className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-center transition-all ${
                      isSelected ? pm.activeBg : pm.bg
                    }`}
                  >
                    <span className={`text-[12px] font-bold px-2 py-0.5 rounded mb-1 ${pm.badge}`}>
                      {pm.label}
                    </span>
                    <span className="text-[12px] text-brand-muted leading-tight font-medium">
                      {pm.sublabel}
                    </span>
                  </button>
                );
              })}
            </div>
            {/* All-methods disclosure */}
            <p className="text-[12px] text-brand-muted text-center leading-relaxed pt-1">
              All methods processed by <strong className="text-brand-deep">Paystack</strong> via our corporate account &mdash; <strong className="text-brand-deep">Touch Line Ltd</strong>
            </p>
          </div>

          {/* Pay button */}
          <button
            id="checkout-pay-btn"
            type="submit"
            disabled={
              step !== "form" ||
              !!senderPhoneError ||
              !!recipientPhoneError ||
              !senderPhone ||
              !recipientPhone
            }
            className="w-full py-4 bg-gradient-to-r from-gold to-gold-light text-brand-deep rounded-2xl font-bold text-base shadow-gold hover:shadow-gold-lg hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0"
          >
            {total === 0 ? "Complete Order with Gift Credit →" : `Pay ${formatKsh(total)} →`}
          </button>

          {/* Corporate Transparency & Payment Disclosure */}
          <div className="p-4 bg-gray-50 border border-black/5 rounded-2xl space-y-2.5">
            <p className="text-[12px] font-semibold text-brand-muted uppercase tracking-wider flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Secured by Paystack
            </p>
            {/* All accepted methods row */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {[
                { label: "M-Pesa", color: "bg-[#00B300]" },
                { label: "Airtel Money", color: "bg-[#E40000]" },
                { label: "Visa", color: "bg-[#1A1F71]" },
                { label: "Mastercard", color: "bg-[#EB001B]" },
                { label: "Amex", color: "bg-[#007BC1]" },
                { label: "Bank Transfer", color: "bg-[#7C5C2E]" },
              ].map(({ label, color }) => (
                <span
                  key={label}
                  className={`${color} text-white text-[12px] font-bold px-2 py-0.5 rounded`}
                >
                  {label}
                </span>
              ))}
            </div>
            <p className="text-[12px] text-brand-muted text-center leading-relaxed">
              Payments processed via our corporate account: <strong className="text-brand-deep">Touch Line Ltd</strong>
            </p>
          </div>

          {/* Payment method icons */}
          <div className="flex items-center justify-center gap-5 text-xs text-brand-muted">
            <div className="flex items-center gap-1.5"><CardIcon /><span>All Cards</span></div>
            <div className="flex items-center gap-1.5"><MobileMoneyIcon /><span>Mobile Money</span></div>
            <div className="flex items-center gap-1.5"><SecureIcon /><span>Bank Transfer</span></div>
          </div>
        </div>

      </div>
    </form>
  );
}
