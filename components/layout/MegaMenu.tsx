"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { categoryIcon } from "@/components/shop/CategoryIcons";
import { useShopCategories } from "@/components/shop/useShopCategories";
import { useSiteConfig } from "@/components/layout/useSiteConfig";
import { renderNavIcon } from "@/components/layout/NavIcons";
import Link from "next/link";
import { ChevronDown } from "lucide-react";

type MenuLink = {
  href?: string;
  label: string;
  icon?: React.ReactNode;
  description?: string;
};

type MegaMenuSection = {
  title: string;
  links: MenuLink[];
};

type MegaMenuCategory = {
  id: string;
  label: string;
  highlight?: boolean;
  sections: MegaMenuSection[];
  featured?: {
    title: string;
    description: string;
    href: string;
    buttonText?: string;
  };
};

export default function MegaMenu() {
  const categories = useShopCategories();
  const siteConfig = useSiteConfig();
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleMouseEnter = (id: string) => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setActiveMenu(id);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => setActiveMenu(null), 120);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActiveMenu(null);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveMenu(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  // Menus are hydrated dynamically from site_settings (with hardcoded fallback)
  // combined with live /api/categories counts and admin overrides.
  const menus: MegaMenuCategory[] = useMemo(() => {
    const displayNames = siteConfig.categoryDisplayNames;
    const suppressSlugs = new Set(siteConfig.suppressedCategorySlugs);

    const shopByCategory: MegaMenuSection = {
      title: "Shop by Category",
      links: categories
        .filter((c) => c.count > 0 && !suppressSlugs.has(c.slug))
        .map((c) => ({
          href: `/shop?category=${c.slug}`,
          label: displayNames[c.slug] ?? c.name,
          icon: categoryIcon(c.slug),
          description: `${c.count.toLocaleString()} in stock.`,
        })),
    };

    const expandingRange: MegaMenuSection = {
      title: "Expanding Range",
      links: siteConfig.visionLines
        .filter((line) => !line.slug || !categories.some((c) => c.slug === line.slug && c.count > 0))
        .map((line) => ({
          label: line.label,
          icon: renderNavIcon(line.icon || "Sparkles"),
          description: line.description,
        })),
    };

    return siteConfig.megaMenuTabs
      .filter((t) => !t.hidden)
      .map((tab) => {
        const mappedSections: MegaMenuSection[] = tab.sections.map((sec) => ({
          title: sec.title,
          links: sec.links.map((l) => ({
            href: l.href,
            label: l.label,
            icon: renderNavIcon(l.icon),
            description: l.description,
          })),
        }));

        const collectionSections = [
          ...(shopByCategory.links.length ? [shopByCategory] : []),
          ...mappedSections,
          ...(expandingRange.links.length ? [expandingRange] : []),
        ];

        return {
          id: tab.id,
          label: tab.label,
          highlight: tab.highlight,
          featured: tab.featured,
          sections: tab.id === "collections" ? collectionSections : mappedSections,
        };
      });
  }, [categories, siteConfig]);

  const activeData = menus.find((m) => m.id === activeMenu);

  return (
    <div ref={menuRef} className="relative" onMouseLeave={handleMouseLeave}>
      <nav className="flex items-center justify-center gap-5 sm:gap-6 lg:gap-10 py-3.5">
        {menus.map((item) => {
          const isActive = activeMenu === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onMouseEnter={() => handleMouseEnter(item.id)}
              onClick={() => setActiveMenu(isActive ? null : item.id)}
              aria-expanded={isActive}
              aria-haspopup="true"
              className={`relative flex items-center gap-1 text-[13px] font-bold tracking-wide transition-all duration-200 select-none whitespace-nowrap group ${
                isActive
                  ? "text-brand dark:text-brand-light"
                  : item.highlight
                  ? "text-brand dark:text-brand-light hover:text-brand-dark dark:hover:text-white"
                  : "text-theme-heading hover:text-brand dark:hover:text-brand-light"
              }`}
            >
              {item.label}

              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isActive ? "rotate-180 text-brand" : "text-theme-body/40 group-hover:text-brand"
                }`}
              />

              {item.highlight && !isActive && (
                <span className="absolute -top-1.5 -right-2 w-1.5 h-1.5 bg-coral rounded-full animate-pulse-soft" />
              )}

              {/* Active Underline Indicator */}
              <span
                className={`absolute -bottom-[15px] left-0 right-0 h-0.5 bg-brand transition-transform duration-300 origin-center ${
                  isActive ? "scale-x-100" : "scale-x-0"
                }`}
              />
            </button>
          );
        })}
      </nav>

      {/* MEGA DROPDOWN */}
      {activeData && (
        <div
          onMouseEnter={() => handleMouseEnter(activeData.id)}
          className="absolute top-[calc(100%+4px)] left-1/2 -translate-x-1/2 z-50"
          style={{ width: "min(1140px, 100%)" }}
        >
          <div style={{ animation: "slideDownFade 0.16s ease-out both" }}>
            <div className="absolute -top-2 left-0 right-0 h-2" />
            <div className="bg-white dark:bg-[#16162a] rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.14),0_1px_0_rgba(155,27,90,0.07)] border border-gray-100 dark:border-white/10 overflow-hidden">
              <div className="flex items-stretch">
                {/* LINK COLUMNS */}
                <div className="flex-1 min-w-0 flex divide-x divide-gray-100 dark:divide-white/8">
                  {activeData.sections.map((section) => {
                    const isCompactGrid = section.links.length >= 7;
                    return (
                    <div
                      key={section.title}
                      className={isCompactGrid ? "flex-[1.55] min-w-0 p-5" : "flex-1 min-w-0 p-5"}
                    >
                      <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.18em] text-theme-body/50 mb-3">
                        <span className="w-4 h-px bg-brand/40" />
                        {section.title}
                      </p>
                      <ul className={isCompactGrid ? "grid grid-cols-2 gap-x-2 gap-y-0.5" : "space-y-0.5"}>
                        {section.links.map((link) => {
                          const row = (
                            <>
                              {link.icon && (
                                <span className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg bg-brand/6 text-brand/55 group-hover:bg-brand/12 group-hover:text-brand transition-all duration-200 [&>svg]:w-4 [&>svg]:h-4">
                                  {link.icon}
                                </span>
                              )}
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-2">
                                  <span className="text-[13px] font-bold text-theme-heading group-hover:text-brand transition-colors">
                                    {link.label}
                                  </span>
                                  {!link.href && (
                                    <span className="shrink-0 text-[12px] font-bold uppercase tracking-wider text-brand/60 bg-brand/8 rounded-full px-1.5 py-0.5">
                                      Soon
                                    </span>
                                  )}
                                </span>
                                {link.description && (
                                  <span className="block text-[12px] leading-snug text-theme-body/60 mt-0.5">
                                    {link.description}
                                  </span>
                                )}
                              </span>
                            </>
                          );

                          return (
                            <li key={link.label}>
                              {link.href ? (
                                <Link
                                  href={link.href}
                                  onClick={() => setActiveMenu(null)}
                                  className="group flex items-start gap-3 p-2 rounded-xl hover:bg-brand/5 transition-all duration-200"
                                >
                                  {row}
                                </Link>
                              ) : (
                                <span className="group flex items-start gap-3 p-2 rounded-xl cursor-default">
                                  {row}
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                    );
                  })}
                </div>

                {/* FEATURED CARD */}
                {activeData.featured && (
                  <aside className="relative w-[300px] shrink-0 overflow-hidden bg-gradient-to-br from-brand/8 via-brand/4 to-coral/6 dark:from-brand/18 dark:via-brand/10 dark:to-coral/12 p-6 flex flex-col border-l border-gray-100 dark:border-white/8">
                    <span className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-brand/10 blur-3xl pointer-events-none" />
                    <span className="absolute -bottom-10 -left-10 w-32 h-32 rounded-full bg-coral/10 blur-2xl pointer-events-none" />
                    <span className="relative inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.22em] text-brand/60 mb-4">
                      <span className="w-4 h-px bg-brand/40" />
                      TouchGift Edit
                    </span>
                    <p className="relative font-display font-bold text-[20px] text-theme-heading leading-snug mb-2">
                      {activeData.featured.title}
                    </p>
                    <p className="relative text-xs text-theme-body leading-relaxed">
                      {activeData.featured.description}
                    </p>
                    <Link
                      href={activeData.featured.href}
                      onClick={() => setActiveMenu(null)}
                      className="relative mt-5 inline-flex items-center gap-2 px-5 py-2.5 bg-brand text-white rounded-xl text-xs font-bold hover:bg-brand-dark hover:shadow-[0_4px_16px_rgba(155,27,90,0.35)] hover:-translate-y-0.5 transition-all duration-200 self-start"
                    >
                      {activeData.featured.buttonText || "Explore"}
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 16 16">
                        <path
                          d="M3 8h10M9 4l4 4-4 4"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </Link>
                  </aside>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes slideDownFade {
          from {
            opacity: 0;
            transform: translateY(-8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
