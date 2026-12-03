"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { ChevronLeft, Sparkles, X } from "lucide-react";
import { useSiteConfig } from "@/components/layout/useSiteConfig";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  recommendations?: Array<{
    product_id: string;
    name: string;
    reason: string;
    confidence: number;
  }>;
  noteSuggestion?: string;
  provider?: string;
};

const LANGUAGES = [
  { code: "auto", label: "Auto-detect", flag: "🌍" },
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "sw", label: "Kiswahili", flag: "🇰🇪" },
  { code: "fr", label: "Français", flag: "🇫🇷" },
  { code: "de", label: "Deutsch", flag: "🇩🇪" },
  { code: "es", label: "Español", flag: "🇪🇸" },
  { code: "ar", label: "العربية", flag: "🇸🇦" },
  { code: "zh", label: "中文", flag: "🇨🇳" },
  { code: "hi", label: "हिन्दी", flag: "🇮🇳" },
  { code: "ja", label: "日本語", flag: "🇯🇵" },
  { code: "so", label: "Soomaali", flag: "🇸🇴" },
];

const SUGGESTIONS: Record<string, string[]> = {
  en: ["Gift for my girlfriend's birthday", "Something for my mom", "Corporate client gift", "Wedding gift under KSh 5,000", "Help me write a note"],
  sw: ["T-Gifter kwa birthday ya mpenzi wangu", "Kitu kwa mama yangu", "Zawili ya mteja", "T-Gifter ya harusi chini ya KSh 5,000", "Nisaidie kuandika ujumbe"],
  fr: ["Cadeau pour l'anniversaire de ma copine", "Quelque chose pour ma maman", "Cadeau client entreprise", "Cadeau de mariage moins de 5000 KSh", "Aide-moi à écrire une note"],
};

export default function GiftChatWidget() {
  const siteConfig = useSiteConfig();
  const [isOpen, setIsOpen] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Habari! 👋 I'm T-Gifter, your gift concierge. I can help you find the perfect gift, write a heartfelt note, or build a custom hamper. What can I help you with?",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [selectedLang, setSelectedLang] = useState("auto");
  const [showLangMenu, setShowLangMenu] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const waDigits = (siteConfig.whatsappNumber || "254183172111").replace(/[^0-9]/g, "");
  const whatsappUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    "Hi TouchGift! I'd like help with a gift"
  )}`;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  useEffect(() => {
    if (isOpen) {
      setDockExpanded(false);
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [isOpen]);

  // Collapse the slide-out tray cleanly on outside tap or Escape
  useEffect(() => {
    if (!dockExpanded && !isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isOpen) setIsOpen(false);
        else setDockExpanded(false);
      }
    };
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (dockExpanded && dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setDockExpanded(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [dockExpanded, isOpen]);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content: text.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);
    setShowSuggestions(false);

    try {
      const history = messages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

      const res = await fetch("/api/ai/gift-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });

      const data = await res.json();

      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.reply,
        timestamp: new Date(),
        recommendations: data.recommendations,
        noteSuggestion: data.noteSuggestion,
        provider: data.provider,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: "Pole sana! I'm having trouble connecting. Please try again in a moment. 🎁",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <>
      {/* Edge-Docked Pull-Out Assist Drawer (hides flush on right edge so bottom corners stay clear) */}
      {!isOpen && (
        <div
          ref={dockRef}
          onMouseEnter={() => {
            if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
            setDockExpanded(true);
          }}
          onMouseLeave={() => {
            hoverCloseTimer.current = setTimeout(() => setDockExpanded(false), 180);
          }}
          className="fixed right-0 bottom-28 md:bottom-8 z-50 flex items-center justify-end pointer-events-none"
        >
          {/* Compact Pull-Tab Handle (visible when tray is tucked away) */}
          {!dockExpanded && (
            <button
              type="button"
              onClick={() => setDockExpanded(true)}
              aria-label="Open T-Gifter AI and WhatsApp Help"
              aria-expanded={false}
              className="pointer-events-auto group flex flex-col items-center justify-center gap-1 w-9 h-14 rounded-l-2xl bg-[#1A000A]/90 dark:bg-zinc-900/95 backdrop-blur-md text-white border border-r-0 border-[#D4A853]/40 shadow-[0_8px_24px_rgba(26,0,10,0.22)] hover:w-10 transition-all duration-200"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
              <div className="flex items-center">
                <ChevronLeft className="w-3 h-3 text-white/70 group-hover:-translate-x-0.5 transition-transform" aria-hidden="true" />
                <Sparkles className="w-3.5 h-3.5 text-[#D4A853]" aria-hidden="true" />
              </div>
            </button>
          )}

          {/* Slide-Out Dual Assist Tray (T-Gifter AI + WhatsApp) */}
          {dockExpanded && (
            <div
              role="region"
              aria-label="Gifting concierge options"
              className="pointer-events-auto w-60 rounded-l-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl border border-r-0 border-black/10 dark:border-white/15 shadow-[0_14px_40px_rgba(26,0,10,0.22)] p-2 space-y-1.5 animate-in slide-in-from-right-4 duration-200"
            >
              <div className="flex items-center justify-between px-2 pt-0.5 pb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-muted dark:text-white/55">
                  Concierge Help
                </span>
                <button
                  type="button"
                  onClick={() => setDockExpanded(false)}
                  aria-label="Collapse concierge drawer"
                  className="w-5 h-5 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDockExpanded(false);
                  setIsOpen(true);
                }}
                className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-brand/5 hover:bg-brand/12 dark:bg-brand/15 dark:hover:bg-brand/25 border border-brand/15 transition-colors text-left"
              >
                <span className="w-9 h-9 rounded-xl bg-brand text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-brand-deep dark:text-white leading-tight">
                    Ask T-Gifter AI
                  </span>
                  <span className="block text-[11px] text-brand-muted dark:text-white/60 truncate mt-0.5">
                    Instant gift ideas &amp; notes
                  </span>
                </span>
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setDockExpanded(false)}
                className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-emerald-50/80 hover:bg-emerald-100/80 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 border border-emerald-200/80 dark:border-emerald-700/40 transition-colors text-left no-underline"
              >
                <span className="w-9 h-9 rounded-xl bg-green-500 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-emerald-950 dark:text-emerald-200 leading-tight">
                    Chat on WhatsApp
                  </span>
                  <span className="block text-[11px] text-emerald-700 dark:text-emerald-400 truncate mt-0.5">
                    Nairobi live desk
                  </span>
                </span>
              </a>
            </div>
          )}
        </div>
      )}

      {/* Chat panel */}
      {isOpen && (
        <div className="fixed bottom-24 right-3 md:bottom-8 md:right-6 z-[60] w-[calc(100vw-1.5rem)] max-w-[400px]">
          <div className="bg-white rounded-3xl shadow-card-hover border border-surface-border overflow-hidden flex flex-col" style={{ height: "min(520px, calc(100vh - 180px))" }}>
            {/* Header */}
            <div className="bg-gradient-brand text-white px-5 py-4 flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                <span className="text-xl">🎁</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">T-Gifter — Gift Concierge</p>
                <p className="text-white/70 text-xs truncate">Ask me anything about gifting</p>
              </div>
              {/* Language selector */}
              <div className="relative">
                <button
                  onClick={() => setShowLangMenu(!showLangMenu)}
                  className="flex items-center gap-1 bg-white/10 hover:bg-white/20 rounded-lg px-2 py-1.5 transition-colors text-xs"
                >
                  <span>{LANGUAGES.find((l) => l.code === selectedLang)?.flag || "🌍"}</span>
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {showLangMenu && (
                  <div className="absolute right-0 top-full mt-1 bg-white rounded-xl shadow-card-hover border border-surface-border py-1 z-50 w-40 max-h-60 overflow-y-auto">
                    {LANGUAGES.map((lang) => (
                      <button
                        key={lang.code}
                        onClick={() => { setSelectedLang(lang.code); setShowLangMenu(false); }}
                        className={`w-full flex items-center gap-2 px-3 py-2 text-xs text-left hover:bg-brand/5 transition-colors ${
                          selectedLang === lang.code ? "bg-brand/10 text-brand font-semibold" : "text-brand-deep"
                        }`}
                      >
                        <span>{lang.flag}</span>
                        <span>{lang.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close T-Gifter chat"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] ${
                    msg.role === "user"
                      ? "bg-brand text-white rounded-2xl rounded-br-md"
                      : "bg-gray-50 text-brand-deep rounded-2xl rounded-bl-md border border-surface-border"
                  } px-4 py-3`}>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>

                    {/* Product recommendations */}
                    {msg.recommendations && msg.recommendations.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {msg.recommendations.map((rec) => (
                          <Link
                            key={rec.product_id}
                            href={`/product/${rec.product_id}`}
                            className="block bg-white rounded-xl p-3 border border-surface-border hover:border-brand/30 hover:shadow-soft transition-all"
                            onClick={() => setIsOpen(false)}
                          >
                            <p className="font-semibold text-sm text-brand">{rec.name}</p>
                            <p className="text-xs text-brand-muted mt-1">{rec.reason}</p>
                          </Link>
                        ))}
                      </div>
                    )}

                    {/* Note suggestion */}
                    {msg.noteSuggestion && (
                      <div className="mt-3 bg-gold/10 rounded-xl p-3 border border-gold/20">
                        <p className="text-xs font-semibold text-gold mb-1">✍️ Note Suggestion:</p>
                        <p className="text-sm italic text-brand-deep">&ldquo;{msg.noteSuggestion}&rdquo;</p>
                        <button
                          onClick={() => {
                            navigator.clipboard?.writeText(msg.noteSuggestion!);
                          }}
                          className="text-xs text-brand mt-2 hover:underline"
                        >
                          Copy note
                        </button>
                      </div>
                    )}

                    {/* Provider badge */}
                    {msg.provider && msg.role === "assistant" && (
                      <p className="text-[12px] text-brand-muted/50 mt-2 text-right">
                        via {msg.provider}
                      </p>
                    )}
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="flex justify-start">
                  <div className="bg-gray-50 rounded-2xl rounded-bl-md px-4 py-3 border border-surface-border">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 bg-brand/30 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-2 h-2 bg-brand/30 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-2 h-2 bg-brand/30 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick suggestions */}
            {showSuggestions && (
              <div className="px-4 pb-2 flex flex-wrap gap-2">
                {(SUGGESTIONS[selectedLang] || SUGGESTIONS.en).map((s) => (
                  <button
                    key={s}
                    onClick={() => sendMessage(s)}
                    className="text-xs bg-brand/5 hover:bg-brand/10 text-brand px-3 py-1.5 rounded-full transition-colors border border-brand/10"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {/* Input */}
            <form onSubmit={handleSubmit} className="p-3 border-t border-surface-border bg-white">
              <div className="flex gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about gifts..."
                  className="flex-1 bg-gray-50 border border-surface-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand transition-colors"
                  disabled={isTyping}
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isTyping}
                  className="w-10 h-10 bg-brand text-white rounded-xl flex items-center justify-center hover:bg-brand-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
