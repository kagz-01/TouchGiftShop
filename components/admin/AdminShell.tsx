"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ShoppingCart,
  Package,
  FolderTree,
  Sliders,
  FileCheck2,
  MessageSquare,
  Gift,
  LayoutTemplate,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Search,
  ChevronRight,
  Smartphone,
  Truck,
  CreditCard,
  Users,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
import { cn } from "@/lib/utils";

interface ApprovalCounts {
  ordersNeedingAction: number;
  ordersReadyToFulfill: number;
  pendingQuotes: number;
  pendingReviews: number;
  outOfStock: number;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  badgeKey?: keyof ApprovalCounts;
  group: "Operations" | "Catalog" | "Experience";
}

const NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Command Hub", icon: <Activity className="w-4 h-4" />, group: "Operations" },
  { href: "/admin/orders", label: "Orders & Fulfillment", icon: <ShoppingCart className="w-4 h-4" />, badgeKey: "ordersNeedingAction", group: "Operations" },
  { href: "/admin/customers", label: "Customers & Recipients", icon: <Users className="w-4 h-4" />, group: "Operations" },
  { href: "/admin/delivery", label: "Delivery & Riders", icon: <Truck className="w-4 h-4" />, group: "Operations" },
  { href: "/admin/quotes", label: "Corporate Quotes", icon: <FileCheck2 className="w-4 h-4" />, badgeKey: "pendingQuotes", group: "Operations" },
  { href: "/admin/programs", label: "Gift Cards, Pools & B2B", icon: <CreditCard className="w-4 h-4" />, group: "Operations" },
  { href: "/admin/reviews", label: "Reviews Queue", icon: <MessageSquare className="w-4 h-4" />, badgeKey: "pendingReviews", group: "Operations" },
  { href: "/admin/products", label: "Products Catalog", icon: <Package className="w-4 h-4" />, badgeKey: "outOfStock", group: "Catalog" },
  { href: "/admin/categories", label: "Categories", icon: <FolderTree className="w-4 h-4" />, group: "Catalog" },
  { href: "/admin/bundles", label: "Bundles", icon: <Gift className="w-4 h-4" />, group: "Catalog" },
  { href: "/admin/site", label: "Header, Home & Ops CMS", icon: <Sliders className="w-4 h-4" />, group: "Experience" },
  { href: "/admin/templates", label: "Corporate Templates", icon: <LayoutTemplate className="w-4 h-4" />, group: "Experience" },
];

export default function AdminShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [counts, setCounts] = useState<ApprovalCounts | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(true);
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw-admin.js", { scope: "/admin" }).catch(() => {});
    }
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const handleInstallApp = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setInstallPrompt(null);
      return;
    }
    setShowInstallHelp(true);
  };

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/approvals")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d?.counts) setCounts(d.counts);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((o) => !o);
      } else if (e.key === "Escape") {
        setCommandOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleLogout = useCallback(async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    window.location.href = "/admin/login";
  }, []);

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const filteredCommandItems = NAV_ITEMS.filter((i) =>
    i.label.toLowerCase().includes(commandQuery.toLowerCase())
  );

  const renderNavContent = (onNavigate?: () => void) => {
    const groups: Array<NavItem["group"]> = ["Operations", "Catalog", "Experience"];
    return (
      <div className="flex flex-col h-full">
        {/* Brand Rail Header */}
        <div className="px-5 py-5 border-b border-white/10">
          <Link
            href="/admin"
            onClick={onNavigate}
            className="flex items-center gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#9B1B5A] to-[#D4A853] flex items-center justify-center text-white font-display font-bold text-base shadow-md">
              TG
            </div>
            <div>
              <p className="font-display font-bold text-white text-base leading-tight">
                TouchGift Desk
              </p>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#D4A853]/90 font-semibold">
                Admin Console
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="mt-4 w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/70 transition-colors min-h-[40px]"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-[#D4A853]" />
              Quick jump…
            </span>
            <kbd className="px-1.5 py-0.5 text-[10px] rounded bg-white/10 text-white/60 font-mono">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Navigation Groups */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {groups.map((group) => (
            <div key={group}>
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">
                {group}
              </p>
              <div className="space-y-1">
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const active = isActive(item.href);
                  const badgeCount =
                    item.badgeKey && counts ? counts[item.badgeKey] : 0;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all min-h-[42px]",
                        active
                          ? "bg-[#9B1B5A] text-white shadow-[0_6px_18px_rgba(155,27,90,0.45)]"
                          : "text-white/75 hover:text-white hover:bg-white/8"
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className={active ? "text-[#D4A853]" : "text-white/55"}>
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badgeCount > 0 && (
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded-full text-[11px] font-bold leading-none",
                            active
                              ? "bg-[#D4A853] text-[#1A000A]"
                              : item.badgeKey === "outOfStock"
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-[#9B1B5A]/40 text-rose-200 border border-rose-400/30"
                          )}
                        >
                          {badgeCount > 99 ? "99+" : badgeCount}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer Actions */}
        <div className="p-3 border-t border-white/10 space-y-1.5">
          {!isStandalone && (
            <button
              type="button"
              onClick={handleInstallApp}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold bg-[#D4A853]/15 text-[#D4A853] hover:bg-[#D4A853]/25 transition-colors min-h-[40px]"
            >
              <span>Install Admin App</span>
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          )}
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium text-white/75 hover:text-white hover:bg-white/8 transition-colors min-h-[40px]"
          >
            <span>Open Live Storefront</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#D4A853]" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-rose-200/80 hover:text-white hover:bg-red-500/20 transition-colors min-h-[40px]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF7F5] text-gray-900 flex">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#1A000A] border-r border-[#9B1B5A]/25 sticky top-0 h-screen">
        {renderNavContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#1A000A] h-full z-10 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="absolute top-4 right-4 w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            {renderNavContent(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Command Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-stone-200 px-3.5 sm:px-6 lg:px-8 py-3 sm:py-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="lg:hidden w-11 h-11 shrink-0 rounded-xl border border-stone-200 bg-white flex items-center justify-center text-gray-700 hover:bg-stone-50"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-lg sm:text-2xl font-bold text-[#1A000A] truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-[11px] sm:text-sm text-gray-500 truncate mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                aria-label="Quick jump"
                className="lg:hidden w-11 h-11 shrink-0 rounded-xl border border-stone-200 bg-[#FAF7F5] flex items-center justify-center text-[#9B1B5A] hover:bg-stone-100"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
            {actions && (
              <div className="w-full sm:w-auto flex flex-wrap items-center gap-2">
                {actions}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-8 overflow-x-hidden">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Sticky Bottom App Navigation (TouchGift Desk PWA) */}
      <nav
        aria-label="Mobile admin navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#1A000A]/95 backdrop-blur-md border-t border-white/10 pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-8px_24px_rgba(26,0,10,0.28)]"
      >
        <div className="grid grid-cols-5 gap-1 px-1.5 py-1.5">
          {[
            { href: "/admin", label: "Hub", icon: <Activity className="w-5 h-5" /> },
            {
              href: "/admin/orders",
              label: "Orders",
              icon: <ShoppingCart className="w-5 h-5" />,
              badge: counts?.ordersNeedingAction ?? 0,
            },
            { href: "/admin/delivery", label: "Riders", icon: <Truck className="w-5 h-5" /> },
            {
              href: "/admin/products",
              label: "Catalog",
              icon: <Package className="w-5 h-5" />,
              badge: counts?.outOfStock ?? 0,
            },
          ].map((tab) => {
            const active = isActive(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 min-h-[52px] transition-colors",
                  active
                    ? "bg-[#9B1B5A] text-white"
                    : "text-white/70 hover:text-white active:bg-white/10"
                )}
              >
                <span className={active ? "text-[#D4A853]" : "text-white/75"}>{tab.icon}</span>
                <span className="text-[10px] font-bold leading-none">{tab.label}</span>
                {tab.badge && tab.badge > 0 ? (
                  <span className="absolute top-1 right-2.5 px-1 min-w-[16px] h-4 rounded-full bg-[#D4A853] text-[#1A000A] text-[9px] font-extrabold flex items-center justify-center leading-none">
                    {tab.badge > 99 ? "99+" : tab.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 min-h-[52px] text-white/70 hover:text-white active:bg-white/10 transition-colors"
          >
            <Menu className="w-5 h-5 text-[#D4A853]" />
            <span className="text-[10px] font-bold leading-none">All</span>
          </button>
        </div>
      </nav>

      {/* Command Palette Modal (Cmd/Ctrl + K) */}
      {commandOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-20 px-4"
          onClick={() => setCommandOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-stone-100">
              <Search className="w-4 h-4 text-[#9B1B5A]" />
              <input
                autoFocus
                type="text"
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                placeholder="Jump to Orders, Products, Site CMS, Quotes…"
                className="flex-1 text-sm bg-transparent focus:outline-none text-gray-900"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                className="text-xs text-gray-400 hover:text-gray-600 px-2 py-1 rounded bg-stone-100"
              >
                ESC
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {filteredCommandItems.map((item) => (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => {
                    setCommandOpen(false);
                    setCommandQuery("");
                    router.push(item.href);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left hover:bg-[#9B1B5A]/8 transition-colors"
                >
                  <span className="flex items-center gap-3 text-sm font-medium text-gray-800">
                    <span className="text-[#9B1B5A]">{item.icon}</span>
                    {item.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </button>
              ))}
              {filteredCommandItems.length === 0 && (
                <p className="text-center py-6 text-sm text-gray-400">No matching admin workspace</p>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Install Help Modal (iOS Safari / browsers without prompt) */}
      {showInstallHelp && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          onClick={() => setShowInstallHelp(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-stone-200 p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#1A000A]">
                Install TG Admin on Phone
              </h3>
              <button
                type="button"
                onClick={() => setShowInstallHelp(false)}
                className="p-1 rounded-lg hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-gray-600 space-y-2 leading-relaxed">
              <p>
                <strong>Android (Chrome):</strong> Tap the browser menu (<strong>⋮</strong>) →{" "}
                <strong>Add to Home screen</strong> or <strong>Install app</strong>.
              </p>
              <p>
                <strong>iPhone (Safari):</strong> Open <strong>/admin</strong> → tap{" "}
                <strong>Share</strong> (box with arrow) → <strong>Add to Home Screen</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowInstallHelp(false)}
              className="w-full py-2.5 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
