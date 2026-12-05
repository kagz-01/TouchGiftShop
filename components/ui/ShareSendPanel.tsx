"use client";

import { useState } from "react";
import { Copy, Check, MessageCircle, Mail, Send } from "lucide-react";
import { cn } from "@/lib/utils";

interface ShareSendPanelProps {
  url: string;
  whatsappText: string;
  emailSubject?: string;
  emailBody?: string;
  defaultPhone?: string;
  defaultEmail?: string;
  title?: string;
  variant?: "light" | "dark";
  compact?: boolean;
}

/** Normalizes Kenyan (07xx/01xx) and international numbers to wa.me digits. */
function formatWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0") && digits.length === 10) {
    return `254${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Reusable post-creation sharing control for Pools, Gift Cards, Wishlists,
 * and Gift-Ready links: Copy URL, paste-and-send WhatsApp, and Email.
 */
export function ShareSendPanel({
  url,
  whatsappText,
  emailSubject = "You have a gift waiting on TouchGift",
  emailBody,
  defaultPhone = "",
  defaultEmail = "",
  title = "Send or Share Link",
  variant = "light",
  compact = false,
}: ShareSendPanelProps) {
  const [copied, setCopied] = useState(false);
  const [phone, setPhone] = useState(defaultPhone);
  const [email, setEmail] = useState(defaultEmail);
  const [phoneError, setPhoneError] = useState("");

  const fullUrl =
    url.startsWith("http://") || url.startsWith("https://")
      ? url
      : typeof window !== "undefined"
        ? `${window.location.origin}${url.startsWith("/") ? url : `/${url}`}`
        : url;

  const isDark = variant === "dark";

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      const el = document.createElement("input");
      el.value = fullUrl;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleWhatsAppSend() {
    setPhoneError("");
    const cleaned = formatWhatsAppNumber(phone);
    if (phone.trim() && cleaned.length < 9) {
      setPhoneError("Enter at least 9 digits (e.g. 0712345678 or +254712345678)");
      return;
    }
    const target = cleaned ? `https://wa.me/${cleaned}` : "https://wa.me/";
    window.open(`${target}?text=${encodeURIComponent(whatsappText)}`, "_blank", "noopener,noreferrer");
  }

  function handleEmailSend() {
    const body = emailBody || `${whatsappText}\n\n${fullUrl}`;
    const to = email.trim();
    window.location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(body)}`;
  }

  return (
    <div
      className={cn(
        "rounded-2xl border text-left space-y-3.5",
        compact ? "p-4" : "p-5",
        isDark
          ? "bg-white/5 border-white/10 text-white"
          : "bg-brand/[0.03] border-brand/15 text-brand-deep"
      )}
    >
      <p
        className={cn(
          "text-xs font-bold uppercase tracking-wider",
          isDark ? "text-white/60" : "text-brand-deep/60"
        )}
      >
        {title}
      </p>

      {/* 1. Copy Link */}
      <div className="flex items-center gap-2">
        <code
          className={cn(
            "flex-1 min-w-0 truncate rounded-xl border px-3 py-2.5 text-xs font-mono",
            isDark
              ? "bg-black/40 border-white/10 text-rose-300"
              : "bg-white border-brand/15 text-brand-deep"
          )}
        >
          {fullUrl}
        </code>
        <button
          type="button"
          onClick={handleCopy}
          className={cn(
            "shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors",
            copied
              ? "bg-emerald-600 text-white"
              : "bg-brand text-white hover:bg-brand-dark"
          )}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>

      {/* 2. Send via WhatsApp (paste recipient phone optional) */}
      <div className="space-y-1.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (phoneError) setPhoneError("");
            }}
            placeholder="Paste WhatsApp no. (e.g. 0712 345 678) or leave blank"
            aria-label="Recipient WhatsApp number"
            className={cn(
              "flex-1 min-w-0 rounded-xl border px-3 py-2.5 text-xs outline-none transition-colors",
              isDark
                ? "bg-black/40 border-white/15 text-white placeholder:text-white/35 focus:border-emerald-400"
                : "bg-white border-brand/15 text-brand-deep placeholder:text-brand-deep/40 focus:border-emerald-500"
            )}
          />
          <button
            type="button"
            onClick={handleWhatsAppSend}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-bold transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            {phone.trim() ? "Send on WhatsApp" : "Share on WhatsApp"}
          </button>
        </div>
        {phoneError && <p className="text-[11px] text-red-500 font-medium">{phoneError}</p>}
      </div>

      {/* 3. Send via Email */}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Recipient email (optional)"
          aria-label="Recipient email address"
          className={cn(
            "flex-1 min-w-0 rounded-xl border px-3 py-2.5 text-xs outline-none transition-colors",
            isDark
              ? "bg-black/40 border-white/15 text-white placeholder:text-white/35 focus:border-brand-light"
              : "bg-white border-brand/15 text-brand-deep placeholder:text-brand-deep/40 focus:border-brand"
          )}
        />
        <button
          type="button"
          onClick={handleEmailSend}
          className={cn(
            "shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-bold transition-colors",
            isDark
              ? "bg-white/10 hover:bg-white/15 border-white/15 text-white"
              : "bg-white hover:bg-brand/5 border-brand/20 text-brand-deep"
          )}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Send via Email</span>
          <Send className="w-3 h-3 opacity-70" />
        </button>
      </div>
    </div>
  );
}

export default ShareSendPanel;
