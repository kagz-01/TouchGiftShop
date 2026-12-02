"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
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
  X,
  ExternalLink,
  Search,
  ChevronRight,
  ChevronDown,
  Smartphone,
  Truck,
  CreditCard,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
  PanelLeft,
  Bell,
  Sun,
  Moon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface ApprovalCounts {
  ordersNeedingAction: number;
  ordersReadyToFulfill: number;
  pendingQuotes: number;
  pendingReviews: number;
  outOfStock: number;
}

interface NavChild {
  href: string;
  label: string;
  icon: React.ReactNode;
  badgeKey?: keyof ApprovalCounts;
}

interface NavGroup {
  id: string;
  label: string;
  icon: React.ReactNode;
  items: NavChild[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: "orders_dispatch",
    label: "Orders & Dispatch",
    icon: <ShoppingCart className="w-4 h-4" />,
    items: [
      {
        href: "/admin/orders",
        label: "Orders & Payouts",
        icon: <ShoppingCart className="w-3.5 h-3.5" />,
        badgeKey: "ordersNeedingAction",
      },
      {
        href: "/admin/delivery",
        label: "Delivery & Riders",
        icon: <Truck className="w-3.5 h-3.5" />,
      },
    ],
  },
  {
    id: "customers_b2b",
    label: "Customers & B2B",
    icon: <Users className="w-4 h-4" />,
    items: [
      {
        href: "/admin/customers",
        label: "Customers & Recipients",
        icon: <Users className="w-3.5 h-3.5" />,
      },
      {
        href: "/admin/quotes",
        label: "Corporate Quotes",
        icon: <FileCheck2 className="w-3.5 h-3.5" />,
        badgeKey: "pendingQuotes",
      },
      {
        href: "/admin/programs",
        label: "Gift Cards, Pools & B2B",
        icon: <CreditCard className="w-3.5 h-3.5" />,
      },
      {
        href: "/admin/reviews",
        label: "Reviews Queue",
        icon: <MessageSquare className="w-3.5 h-3.5" />,
        badgeKey: "pendingReviews",
      },
    ],
  },
  {
    id: "catalog",
    label: "Catalog & Bundles",
    icon: <Package className="w-4 h-4" />,
    items: [
      {
        href: "/admin/products",
        label: "Products Catalog",
        icon: <Package className="w-3.5 h-3.5" />,
        badgeKey: "outOfStock",
      },
      {
        href: "/admin/categories",
        label: "Categories",
        icon: <FolderTree className="w-3.5 h-3.5" />,
      },
      {
        href: "/admin/bundles",
        label: "Bundles",
        icon: <Gift className="w-3.5 h-3.5" />,
      },
    ],
  },
  {
    id: "studio",
    label: "Storefront & CMS",
    icon: <Sliders className="w-4 h-4" />,
    items: [
      {
        href: "/admin/site",
        label: "Header, Home & Ops CMS",
        icon: <Sliders className="w-3.5 h-3.5" />,
      },
      {
        href: "/admin/templates",
        label: "Corporate Templates",
        icon: <LayoutTemplate className="w-3.5 h-3.5" />,
      },
    ],
  },
];

const FLAT_NAV_ITEMS: Array<{ href: string; label: string; icon: React.ReactNode }> = [
  { href: "/admin", label: "Command Hub", icon: <Activity className="w-4 h-4" /> },
  ...NAV_GROUPS.flatMap((g) => g.items),
];

export default function AdminShell({
  title,
  subtitle,
  actions,
  hideQuickJump = false,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  hideQuickJump?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [counts, setCounts] = useState<ApprovalCounts | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(true);
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  const isActive = useCallback(
    (href: string) => {
      if (href === "/admin") return pathname === "/admin";
      return pathname === href || pathname.startsWith(`${href}/`);
    },
    [pathname]
  );

  // Auto-expand the dropdown category containing the active route
  useEffect(() => {
    const activeGroup = NAV_GROUPS.find((g) => g.items.some((i) => isActive(i.href)));
    if (activeGroup) {
      setOpenGroups((prev) => ({ ...prev, [activeGroup.id]: true }));
    } else {
      setOpenGroups((prev) =>
        Object.keys(prev).length === 0 ? { orders_dispatch: true } : prev
      );
    }
  }, [pathname, isActive]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (window.localStorage.getItem("tg_admin_sidebar_collapsed") === "true") {
        setSidebarCollapsed(true);
      }
      if (window.localStorage.getItem("tg_admin_theme") === "dark") {
        setDarkMode(true);
      }
    } catch {}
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

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("tg_admin_theme", next ? "dark" : "light");
      } catch {}
      return next;
    });
  };

  const toggleDesktopCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("tg_admin_sidebar_collapsed", String(next));
      } catch {}
      return next;
    });
  };

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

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
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      const inInput =
        targetTag === "INPUT" || targetTag === "TEXTAREA" || targetTag === "SELECT";

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((o) => !o);
      } else if (e.key === "/" && !inInput) {
        e.preventDefault();
        setCommandOpen(true);
      } else if (e.key === "Escape") {
        setCommandOpen(false);
        setMobileOpen(false);
        setAlertsOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleLogout = useCallback(async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    window.location.href = "/admin/login";
  }, []);

  const filteredCommandItems = useMemo(
    () =>
      FLAT_NAV_ITEMS.filter((i) =>
        i.label.toLowerCase().includes(commandQuery.toLowerCase())
      ),
    [commandQuery]
  );

  const totalPendingAlerts =
    (counts?.ordersNeedingAction ?? 0) +
    (counts?.pendingQuotes ?? 0) +
    (counts?.pendingReviews ?? 0) +
    (counts?.outOfStock ?? 0);

  const getGroupBadgeTotal = (group: NavGroup): number => {
    if (!counts) return 0;
    return group.items.reduce(
      (sum, item) => sum + (item.badgeKey ? counts[item.badgeKey] ?? 0 : 0),
      0
    );
  };

  const renderSidebarContent = (collapsed: boolean, onNavigate?: () => void) => {
    const hubActive = isActive("/admin");

    return (
      <div className="flex flex-col h-full">
        {/* Top Brand + Collapse Control */}
        <div
          className={cn(
            "border-b border-white/10 shrink-0",
            collapsed ? "px-2 py-3.5" : "px-4 py-4"
          )}
        >
          <div
            className={cn(
              "flex items-center gap-2.5",
              collapsed ? "justify-center flex-col" : "justify-between"
            )}
          >
            <Link
              href="/admin"
              onClick={onNavigate}
              className="flex items-center gap-2.5 min-w-0 no-underline"
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#9B1B5A] to-[#D4A853] flex items-center justify-center text-white font-display font-bold text-sm shadow-sm shrink-0">
                TG
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="font-display font-bold text-white text-sm leading-tight truncate">
                    TouchGift Desk
                  </p>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#D4A853]/90 font-semibold truncate">
                    Admin Console
                  </p>
                </div>
              )}
            </Link>

            {onNavigate ? (
              <button
                type="button"
                onClick={onNavigate}
                aria-label="Close navigation"
                className="w-9 h-9 rounded-xl bg-white/10 text-white hover:bg-white/15 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleDesktopCollapse}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-white/80 flex items-center justify-center shrink-0 transition-colors"
              >
                {collapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Navigation: Featured Command Hub + Accordion Dropdown Categories */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-2">
          <Link
            href="/admin"
            onClick={onNavigate}
            title="Command Hub"
            className={cn(
              "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-bold transition-all min-h-[42px] no-underline",
              collapsed ? "justify-center px-0" : "",
              hubActive
                ? "bg-[#FAF7F5] text-[#1A000A] shadow-sm"
                : "text-white/85 hover:text-white hover:bg-white/10"
            )}
          >
            <Activity
              className={cn("w-4 h-4 shrink-0", hubActive ? "text-[#9B1B5A]" : "text-[#D4A853]")}
            />
            {!collapsed && <span className="truncate">Command Hub</span>}
          </Link>

          <div className="h-px bg-white/10 mx-1 my-1" />

          {NAV_GROUPS.map((group) => {
            const isOpen = Boolean(openGroups[group.id]);
            const groupActive = group.items.some((item) => isActive(item.href));
            const groupBadge = getGroupBadgeTotal(group);

            if (collapsed) {
              return (
                <div key={group.id} className="space-y-1 pt-1">
                  {group.items.map((item) => {
                    const active = isActive(item.href);
                    const badge = item.badgeKey && counts ? counts[item.badgeKey] : 0;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        title={item.label}
                        className={cn(
                          "relative flex items-center justify-center rounded-xl h-10 transition-colors no-underline",
                          active
                            ? "bg-[#9B1B5A] text-white"
                            : "text-white/70 hover:text-white hover:bg-white/10"
                        )}
                      >
                        {item.icon}
                        {badge > 0 && (
                          <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#D4A853]" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              );
            }

            return (
              <div key={group.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className={cn(
                    "w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors min-h-[40px]",
                    groupActive && !isOpen
                      ? "bg-white/10 text-white"
                      : isOpen
                      ? "text-white"
                      : "text-white/75 hover:text-white hover:bg-white/8"
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={groupActive || isOpen ? "text-[#D4A853]" : "text-white/60"}>
                      {group.icon}
                    </span>
                    <span className="truncate">{group.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {groupBadge > 0 && !isOpen && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#9B1B5A] text-white text-[10px] font-bold leading-none">
                        {groupBadge > 99 ? "99+" : groupBadge}
                      </span>
                    )}
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-white/60" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-white/50" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div className="ml-4 pl-2.5 border-l border-white/15 space-y-1 pb-1">
                    {group.items.map((item) => {
                      const active = isActive(item.href);
                      const badgeCount =
                        item.badgeKey && counts ? counts[item.badgeKey] : 0;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={onNavigate}
                          className={cn(
                            "flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors min-h-[38px] no-underline",
                            active
                              ? "bg-[#9B1B5A] text-white font-semibold"
                              : "text-white/75 hover:text-white hover:bg-white/8"
                          )}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className={active ? "text-[#D4A853]" : "text-white/55"}>
                              {item.icon}
                            </span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          {badgeCount > 0 && (
                            <span
                              className={cn(
                                "px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none shrink-0",
                                active
                                  ? "bg-[#D4A853] text-[#1A000A]"
                                  : item.badgeKey === "outOfStock"
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-[#9B1B5A]/45 text-rose-100"
                              )}
                            >
                              {badgeCount > 99 ? "99+" : badgeCount}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="p-2.5 border-t border-white/10 space-y-1 shrink-0">
          {!isStandalone && !collapsed && (
            <button
              type="button"
              onClick={handleInstallApp}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold bg-[#D4A853]/15 text-[#D4A853] hover:bg-[#D4A853]/25 transition-colors min-h-[38px]"
            >
              <span>Install Admin App</span>
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          )}
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            title="Open Live Storefront"
            className={cn(
              "flex items-center rounded-xl text-xs font-medium text-white/75 hover:text-white hover:bg-white/8 transition-colors min-h-[38px] no-underline",
              collapsed ? "justify-center px-0" : "justify-between px-3"
            )}
          >
            {!collapsed && <span>Open Live Storefront</span>}
            <ExternalLink className="w-3.5 h-3.5 text-[#D4A853]" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className={cn(
              "w-full flex items-center rounded-xl text-xs font-medium text-rose-200/80 hover:text-white hover:bg-red-500/20 transition-colors min-h-[38px]",
              collapsed ? "justify-center px-0" : "gap-2.5 px-3"
            )}
          >
            <LogOut className="w-3.5 h-3.5" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className={cn(
        "tg-admin-root min-h-screen bg-[#FAF7F5] text-gray-900 flex",
        darkMode && "tg-admin-dark"
      )}
    >
      {/* Desktop Persistent Collapsible Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex shrink-0 flex-col bg-[#1A000A] border-r border-[#9B1B5A]/25 sticky top-0 h-screen transition-all duration-200",
          sidebarCollapsed ? "w-[72px]" : "w-64"
        )}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Top-Left Triggered Dropdown / Slide Navigation Drawer (Mobile/Tablet) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[84vw] bg-[#1A000A] h-full z-10 shadow-2xl">
            {renderSidebarContent(false, () => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean TouchLine-style Top Chrome Bar: Menu/Brand Left | Bell, Theme, Avatar, LogOut Right */}
        <header className="tg-admin-topbar sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200 px-3.5 sm:px-6 lg:px-8 h-14 flex items-center">
          <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-3">
            {/* Left: Menu Dropdown Toggle (mobile) + Clean Brand Title */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden w-9 h-9 rounded-xl border border-stone-200 bg-white flex items-center justify-center text-[#1A000A] hover:bg-stone-50 shrink-0"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
              <Link
                href="/admin"
                className="flex items-center gap-2 min-w-0 no-underline"
              >
                <span className="font-display font-bold text-sm sm:text-base text-[#1A000A] tracking-tight truncate">
                  TouchGift Desk
                </span>
                <span className="hidden md:inline-block text-xs text-gray-400">
                  / {title}
                </span>
              </Link>
            </div>

            {/* Right Utility Cluster: Bell Notifications + Theme Toggle + Avatar + Log Out */}
            <div className="relative flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Notification Bell */}
              <button
                type="button"
                onClick={() => setAlertsOpen((o) => !o)}
                aria-label="Operational notifications"
                title="Pending operational approvals"
                className="relative w-9 h-9 rounded-xl border border-stone-200 bg-white flex items-center justify-center text-gray-700 hover:bg-stone-50"
              >
                <Bell className="w-4 h-4" />
                {totalPendingAlerts > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#9B1B5A] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                    {totalPendingAlerts > 99 ? "99+" : totalPendingAlerts}
                  </span>
                )}
              </button>

              {/* Theme Toggle (Sun / Moon) */}
              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
                title={darkMode ? "Light mode" : "Dark mode"}
                className="w-9 h-9 rounded-xl border border-stone-200 bg-white flex items-center justify-center text-gray-700 hover:bg-stone-50"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4 text-[#D4A853]" />
                ) : (
                  <Moon className="w-4 h-4 text-[#1A000A]" />
                )}
              </button>

              {/* Admin Avatar Chip */}
              <div
                className="w-8 h-8 rounded-full bg-gradient-to-br from-[#9B1B5A] to-[#D4A853] flex items-center justify-center text-white font-display font-bold text-xs shadow-sm shrink-0"
                title="Signed in as Admin"
              >
                TG
              </div>

              {/* Log Out Button */}
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="w-9 h-9 rounded-xl border border-stone-200 bg-white flex items-center justify-center text-gray-700 hover:text-red-600 hover:border-red-200 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>

              {/* Alerts Dropdown Popover */}
              {alertsOpen && (
                <div
                  className="absolute right-0 top-11 w-64 bg-white rounded-2xl border border-stone-200 shadow-2xl p-3 space-y-2 z-50"
                  onClick={() => setAlertsOpen(false)}
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 px-1">
                    Needs Action
                  </p>
                  <Link
                    href="/admin/orders"
                    className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-stone-50 text-xs font-semibold text-gray-800 no-underline"
                  >
                    <span>Orders to Fulfill</span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                      {counts?.ordersNeedingAction ?? 0}
                    </span>
                  </Link>
                  <Link
                    href="/admin/quotes"
                    className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-stone-50 text-xs font-semibold text-gray-800 no-underline"
                  >
                    <span>Corporate Quotes</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#9B1B5A]/15 text-[#9B1B5A] font-bold">
                      {counts?.pendingQuotes ?? 0}
                    </span>
                  </Link>
                  <Link
                    href="/admin/reviews"
                    className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-stone-50 text-xs font-semibold text-gray-800 no-underline"
                  >
                    <span>Pending Reviews</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                      {counts?.pendingReviews ?? 0}
                    </span>
                  </Link>
                  <Link
                    href="/admin/products"
                    className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-stone-50 text-xs font-semibold text-gray-800 no-underline"
                  >
                    <span>Out-of-Stock Items</span>
                    <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold">
                      {counts?.outOfStock ?? 0}
                    </span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-8 overflow-x-hidden">
          <div className="max-w-7xl mx-auto">
            {/* In-Flow Workspace Hero Title + Primary Actions */}
            <div className="mb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1A000A] tracking-tight leading-tight">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="text-xs text-gray-500 mt-0.5 leading-snug">
                      {subtitle}
                    </p>
                  )}
                </div>
                {actions && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {actions}
                  </div>
                )}
              </div>

              {/* Clean Full-Width Quick Jump Search Bar (TouchLine `/` pattern) */}
              {!hideQuickJump && (
                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  className="mt-3 w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-stone-200 text-xs text-gray-400 hover:border-[#9B1B5A]/40 transition-colors min-h-[40px] text-left"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Search className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    <span className="truncate">
                      Jump to Orders, Customers, Products, CMS… (/)
                    </span>
                  </span>
                  <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] rounded bg-stone-100 text-gray-500 font-mono shrink-0">
                    ⌘K
                  </kbd>
                </button>
              )}
            </div>

            {children}
          </div>
        </main>
      </div>

      {/* Clean 5-Destination Bottom Tab Bar (Zero redundant Menu toggle here) */}
      <nav
        aria-label="Mobile admin navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#1A000A]/95 backdrop-blur-md border-t border-white/10 pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-6px_20px_rgba(26,0,10,0.28)]"
      >
        <div className="grid grid-cols-5 gap-1 px-1.5 py-1">
          {[
            { href: "/admin", label: "Hub", icon: <Activity className="w-4 h-4" /> },
            {
              href: "/admin/orders",
              label: "Orders",
              icon: <ShoppingCart className="w-4 h-4" />,
              badge: counts?.ordersNeedingAction ?? 0,
            },
            { href: "/admin/customers", label: "Customers", icon: <Users className="w-4 h-4" /> },
            { href: "/admin/delivery", label: "Riders", icon: <Truck className="w-4 h-4" /> },
            {
              href: "/admin/products",
              label: "Catalog",
              icon: <Package className="w-4 h-4" />,
              badge: counts?.outOfStock ?? 0,
            },
          ].map((tab) => {
            const active = isActive(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 min-h-[48px] transition-colors no-underline",
                  active
                    ? "bg-[#9B1B5A] text-white"
                    : "text-white/70 hover:text-white active:bg-white/10"
                )}
              >
                <span className={active ? "text-[#D4A853]" : "text-white/75"}>{tab.icon}</span>
                <span className="text-[10px] font-bold leading-none">{tab.label}</span>
                {tab.badge && tab.badge > 0 ? (
                  <span className="absolute top-1 right-2.5 px-1 min-w-[15px] h-[15px] rounded-full bg-[#D4A853] text-[#1A000A] text-[9px] font-extrabold flex items-center justify-center leading-none">
                    {tab.badge > 99 ? "99+" : tab.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Command Palette Modal (Cmd/Ctrl + K or /) */}
      {commandOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-16 px-4"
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
                placeholder="Jump to Orders, Customers, Products, CMS…"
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
                <p className="text-center py-6 text-sm text-gray-400">
                  No matching admin workspace
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Install Help Modal */}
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
