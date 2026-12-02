"use client";

import { useEffect, useState, useCallback } from "react";
import AdminShell from "@/components/admin/AdminShell";
import {
  DEFAULT_SITE_CONFIG,
  type SiteConfig,
  type SiteHeroImages,
  type SiteMegaMenuTab,
  type SiteWrapOption,
} from "@/lib/site-config.shared";
import { WRAP_CATEGORIES } from "@/lib/gift-wrapping";
import { NAV_ICON_OPTIONS, renderNavIcon } from "@/components/layout/NavIcons";
import {
  Save,
  RotateCcw,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Sparkles,
  Megaphone,
  Search,
  LayoutGrid,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Home,
  Globe,
  Gift,
  Upload,
} from "lucide-react";

type StudioTab = "menus" | "homepage" | "wraps" | "banners" | "search" | "overrides" | "seo";

const HERO_MOOD_SLOTS: { key: keyof SiteHeroImages; label: string }[] = [
  { key: "default", label: "Default All Vibes" },
  { key: "corporate", label: "Corporate & Executive" },
  { key: "flowers", label: "Fresh Flowers" },
  { key: "liquor", label: "Wine & Spirits" },
  { key: "perfumes", label: "Luxury Fragrances" },
  { key: "hampers", label: "Hampers & Fruits" },
];

export default function AdminSiteStudioPage() {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [savedSnapshot, setSavedSnapshot] = useState<string>("");
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [activeStudioTab, setActiveStudioTab] = useState<StudioTab>("menus");
  const [selectedMenuId, setSelectedMenuId] = useState<string>("find-gift");

  // Local inputs for adding overrides/tags cleanly
  const [newTag, setNewTag] = useState("");
  const [newSuppress, setNewSuppress] = useState("");
  const [newDisplaySlug, setNewDisplaySlug] = useState("");
  const [newDisplayLabel, setNewDisplayLabel] = useState("");
  const [newKeyword, setNewKeyword] = useState("");
  const [uploadingAsset, setUploadingAsset] = useState<string | null>(null);
  const [imageDims, setImageDims] = useState<Record<string, string>>({});

  const recordImgDims = (key: string, img: HTMLImageElement) => {
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      const next = `${img.naturalWidth}×${img.naturalHeight} px`;
      setImageDims((prev) => (prev[key] === next ? prev : { ...prev, [key]: next }));
    }
  };

  const uploadCmsAsset = async (
    file: File,
    folder: "hero" | "wraps",
    key: string,
    onUrl: (url: string) => void
  ) => {
    setUploadingAsset(key);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", folder);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data?.url) {
        showToast("err", data?.error || "Image upload failed");
        return;
      }
      onUrl(data.url);
      showToast("ok", "Uploaded to Supabase Storage — click Publish Changes Live to apply.");
    } catch {
      showToast("err", "Upload request failed");
    } finally {
      setUploadingAsset(null);
    }
  };

  const fetchConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/site-config");
      if (res.ok) {
        const data = await res.json();
        setConfig(data.config);
        setSavedSnapshot(JSON.stringify(data.config));
        setUpdatedAt(data.updatedAt ?? null);
        if (data.config?.megaMenuTabs?.length) {
          setSelectedMenuId(data.config.megaMenuTabs[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const isDirty = savedSnapshot !== "" && JSON.stringify(config) !== savedSnapshot;

  const showToast = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/site-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "Failed to publish site changes");
      } else {
        setConfig(data.config);
        setSavedSnapshot(JSON.stringify(data.config));
        setUpdatedAt(data.updatedAt);
        showToast("ok", "Storefront header, menus & banners published live.");
      }
    } catch {
      showToast("err", "Network error saving configuration");
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    if (!confirm("Reset editor fields to code defaults? You still need to click Publish to save.")) return;
    setConfig(DEFAULT_SITE_CONFIG);
    setSelectedMenuId(DEFAULT_SITE_CONFIG.megaMenuTabs[0].id);
  };

  const selectedTab = config.megaMenuTabs.find((t) => t.id === selectedMenuId) ?? config.megaMenuTabs[0];

  const updateTab = (tabId: string, updater: (t: SiteMegaMenuTab) => SiteMegaMenuTab) => {
    setConfig((prev) => ({
      ...prev,
      megaMenuTabs: prev.megaMenuTabs.map((t) => (t.id === tabId ? updater(t) : t)),
    }));
  };

  const moveTab = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= config.megaMenuTabs.length) return;
    const copy = [...config.megaMenuTabs];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setConfig((prev) => ({ ...prev, megaMenuTabs: copy }));
  };

  const addMenuTab = () => {
    const label = prompt("New top-level header menu tab label (e.g., New Arrivals):");
    if (!label?.trim()) return;
    const id = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32);
    if (!id || config.megaMenuTabs.some((t) => t.id === id)) {
      showToast("err", "A tab with that ID already exists.");
      return;
    }
    const newTab: SiteMegaMenuTab = {
      id,
      label: label.trim(),
      sections: [
        {
          title: "Featured Links",
          links: [{ href: "/shop", label: "Browse All Gifts", icon: "Gift", description: "Explore the collection." }],
        },
      ],
    };
    setConfig((prev) => ({ ...prev, megaMenuTabs: [...prev.megaMenuTabs, newTab] }));
    setSelectedMenuId(id);
  };

  return (
    <AdminShell
      title="Header & Storefront CMS Studio"
      subtitle="Dynamically edit navigation tabs, dropdown links, promo banners & category display rules without a developer"
      actions={
        <div className="flex items-center gap-2">
          {updatedAt && (
            <span className="hidden sm:inline text-xs text-gray-400">
              Last published {new Date(updatedAt).toLocaleString("en-KE")}
            </span>
          )}
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-gray-700 hover:bg-stone-50 min-h-[40px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Defaults
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all min-h-[40px] ${
              isDirty
                ? "bg-[#9B1B5A] text-white shadow-md hover:bg-[#7A1345]"
                : "bg-[#1A000A] text-white hover:bg-[#9B1B5A]"
            } disabled:opacity-60`}
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {isDirty ? "Publish Changes Live" : "Publish Live"}
          </button>
        </div>
      }
    >
      {toast && (
        <div
          className={`mb-4 flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium border ${
            toast.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          {toast.type === "ok" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      {/* Live Storefront Header Preview Strip */}
      <div className="mb-6 rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
        <div className="px-4 py-2 bg-stone-50 border-b border-stone-200 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-gray-500">
          <span>Live Header Preview</span>
          {isDirty && (
            <span className="text-[#9B1B5A]">Unsaved draft changes — click Publish Changes Live</span>
          )}
        </div>
        {/* Simulated Promo Bar */}
        <div className="bg-gradient-to-r from-[#9B1B5A] to-[#6D1340] text-white px-4 py-2 text-xs text-center font-medium">
          {config.announcements[0] || "No active announcement text"}
          {config.showSeasonalBar && (
            <span className="ml-2 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase">
              + Seasonal Countdown Active
            </span>
          )}
        </div>
        {/* Simulated Search + Nav */}
        <div className="p-4 space-y-3 bg-[#FAF7F5]">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="w-full sm:flex-1 sm:min-w-[220px] max-w-md px-3.5 py-2 rounded-full bg-white border border-stone-200 text-xs text-gray-400 flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{config.searchPlaceholder}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-3 py-1.5 rounded-full border border-[#9B1B5A]/30 text-[#9B1B5A] font-semibold bg-white">
                {config.corporateCtaLabel} → {config.corporateCtaHref}
              </span>
              <span className="px-3 py-1.5 rounded-full border border-emerald-300 text-emerald-700 font-semibold bg-emerald-50">
                {config.whatsappCtaLabel} ({config.whatsappNumber})
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5 pt-2 border-t border-stone-200">
            {config.megaMenuTabs
              .filter((t) => !t.hidden)
              .map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveStudioTab("menus");
                    setSelectedMenuId(t.id);
                  }}
                  className={`text-xs font-bold px-2 py-1 rounded-lg transition-colors ${
                    selectedMenuId === t.id && activeStudioTab === "menus"
                      ? "bg-[#9B1B5A] text-white"
                      : t.highlight
                      ? "text-[#9B1B5A]"
                      : "text-gray-800 hover:text-[#9B1B5A]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
          </div>
        </div>
      </div>

      {/* Studio Mode Tabs */}
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1.5 -mx-1 px-1">
        {[
          { id: "menus" as StudioTab, label: "MegaMenu & Links", icon: <LayoutGrid className="w-4 h-4 shrink-0" /> },
          { id: "homepage" as StudioTab, label: "Homepage & Hero", icon: <Home className="w-4 h-4 shrink-0" /> },
          { id: "wraps" as StudioTab, label: "Gift Wraps", icon: <Gift className="w-4 h-4 shrink-0" /> },
          { id: "banners" as StudioTab, label: "Announcements & CTAs", icon: <Megaphone className="w-4 h-4 shrink-0" /> },
          { id: "search" as StudioTab, label: "Search & Tags", icon: <Search className="w-4 h-4 shrink-0" /> },
          { id: "overrides" as StudioTab, label: "Range & Nav Rules", icon: <Sparkles className="w-4 h-4 shrink-0" /> },
          { id: "seo" as StudioTab, label: "SEO, Analytics & Consent", icon: <Globe className="w-4 h-4 shrink-0" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveStudioTab(tab.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors min-h-[44px] whitespace-nowrap shrink-0 ${
              activeStudioTab === tab.id
                ? "bg-[#1A000A] text-white border-[#1A000A]"
                : "bg-white text-gray-700 border-stone-200 hover:bg-stone-50"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-sm text-gray-400">
          Loading storefront configuration…
        </div>
      ) : (
        <>
          {/* TAB 1: MEGAMENU BUILDER */}
          {activeStudioTab === "menus" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Sidebar: Header Tabs */}
              <div className="lg:col-span-4 bg-white rounded-2xl border border-stone-200 p-4 space-y-2 h-fit">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="font-bold text-sm text-[#1A000A]">Header Navigation Tabs</h2>
                  <button
                    type="button"
                    onClick={addMenuTab}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#9B1B5A]/10 text-[#9B1B5A] text-xs font-bold hover:bg-[#9B1B5A]/20"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Tab
                  </button>
                </div>

                {config.megaMenuTabs.map((tab, idx) => (
                  <div
                    key={tab.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      selectedTab?.id === tab.id
                        ? "border-[#9B1B5A] bg-[#9B1B5A]/6"
                        : "border-stone-200 hover:bg-stone-50"
                    }`}
                    onClick={() => setSelectedMenuId(tab.id)}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 truncate">
                        {tab.label}
                        {tab.hidden && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-gray-200 text-gray-600 uppercase">
                            Hidden
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {tab.sections.length} section(s) · /{tab.id}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => moveTab(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded-lg hover:bg-stone-200 disabled:opacity-30"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveTab(idx, 1)}
                        disabled={idx === config.megaMenuTabs.length - 1}
                        className="p-1.5 rounded-lg hover:bg-stone-200 disabled:opacity-30"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateTab(tab.id, (t) => ({ ...t, hidden: !t.hidden }))
                        }
                        className="p-1.5 rounded-lg hover:bg-stone-200"
                        title={tab.hidden ? "Show in header" : "Hide from header"}
                      >
                        {tab.hidden ? <EyeOff className="w-3.5 h-3.5 text-gray-400" /> : <Eye className="w-3.5 h-3.5 text-emerald-600" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Right Editor: Selected Tab Sections & Spotlight */}
              {selectedTab && (
                <div className="lg:col-span-8 space-y-5">
                  <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-display font-bold text-lg text-[#1A000A]">
                        Editing “{selectedTab.label}”
                      </h3>
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedTab.highlight)}
                            onChange={(e) =>
                              updateTab(selectedTab.id, (t) => ({ ...t, highlight: e.target.checked }))
                            }
                            className="accent-[#9B1B5A]"
                          />
                          Highlight dot
                        </label>
                        {config.megaMenuTabs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirm(`Delete tab "${selectedTab.label}"?`)) return;
                              setConfig((prev) => {
                                const rest = prev.megaMenuTabs.filter((t) => t.id !== selectedTab.id);
                                if (rest[0]) setSelectedMenuId(rest[0].id);
                                return { ...prev, megaMenuTabs: rest };
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete Tab
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">
                          Tab Label
                        </label>
                        <input
                          type="text"
                          value={selectedTab.label}
                          onChange={(e) =>
                            updateTab(selectedTab.id, (t) => ({ ...t, label: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#9B1B5A]/30"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          type="button"
                          onClick={() =>
                            updateTab(selectedTab.id, (t) => ({
                              ...t,
                              sections: [
                                ...t.sections,
                                {
                                  title: "New Column",
                                  links: [{ href: "/shop", label: "New Link", icon: "Gift", description: "" }],
                                },
                              ],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-gray-800"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Dropdown Column
                        </button>
                      </div>
                    </div>

                    {selectedTab.id === "collections" && (
                      <p className="text-xs bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 rounded-xl">
                        Note: <strong>Collections</strong> automatically injects live stocked categories under
                        “Shop by Category” and your “Expanding Range” items on either side of the custom columns below.
                      </p>
                    )}

                    {/* Sections */}
                    <div className="space-y-4">
                      {selectedTab.sections.map((sec, sIdx) => (
                        <div key={sIdx} className="rounded-xl border border-stone-200 p-4 bg-[#FAF7F5] space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={sec.title}
                              onChange={(e) =>
                                updateTab(selectedTab.id, (t) => ({
                                  ...t,
                                  sections: t.sections.map((s, i) =>
                                    i === sIdx ? { ...s, title: e.target.value } : s
                                  ),
                                }))
                              }
                              className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-bold uppercase tracking-wider text-gray-800"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  updateTab(selectedTab.id, (t) => ({
                                    ...t,
                                    sections: t.sections.map((s, i) =>
                                      i === sIdx
                                        ? {
                                            ...s,
                                            links: [
                                              ...s.links,
                                              { href: "/shop", label: "New Gift Link", icon: "Gift", description: "" },
                                            ],
                                          }
                                        : s
                                    ),
                                  }))
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-[#9B1B5A]"
                              >
                                <Plus className="w-3 h-3" />
                                Add Link
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateTab(selectedTab.id, (t) => ({
                                    ...t,
                                    sections: t.sections.filter((_, i) => i !== sIdx),
                                  }))
                                }
                                className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                                title="Remove column"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="space-y-2">
                            {sec.links.map((lnk, lIdx) => (
                              <div
                                key={lIdx}
                                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl border border-stone-200"
                              >
                                <div className="sm:col-span-2 flex items-center gap-1.5">
                                  <span className="w-7 h-7 rounded-lg bg-[#9B1B5A]/8 text-[#9B1B5A] flex items-center justify-center shrink-0">
                                    {renderNavIcon(lnk.icon || "Gift", "w-3.5 h-3.5")}
                                  </span>
                                  <select
                                    value={lnk.icon || "Gift"}
                                    onChange={(e) =>
                                      updateTab(selectedTab.id, (t) => ({
                                        ...t,
                                        sections: t.sections.map((s, i) =>
                                          i === sIdx
                                            ? {
                                                ...s,
                                                links: s.links.map((l, j) =>
                                                  j === lIdx ? { ...l, icon: e.target.value } : l
                                                ),
                                              }
                                            : s
                                        ),
                                      }))
                                    }
                                    className="w-full text-[11px] border border-stone-200 rounded-lg px-1.5 py-1 bg-white"
                                  >
                                    {NAV_ICON_OPTIONS.map((ic) => (
                                      <option key={ic} value={ic}>
                                        {ic}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <input
                                  type="text"
                                  placeholder="Label"
                                  value={lnk.label}
                                  onChange={(e) =>
                                    updateTab(selectedTab.id, (t) => ({
                                      ...t,
                                      sections: t.sections.map((s, i) =>
                                        i === sIdx
                                          ? {
                                              ...s,
                                              links: s.links.map((l, j) =>
                                                j === lIdx ? { ...l, label: e.target.value } : l
                                              ),
                                            }
                                          : s
                                      ),
                                    }))
                                  }
                                  className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold"
                                />
                                <input
                                  type="text"
                                  placeholder="/shop?category=..."
                                  value={lnk.href || ""}
                                  onChange={(e) =>
                                    updateTab(selectedTab.id, (t) => ({
                                      ...t,
                                      sections: t.sections.map((s, i) =>
                                        i === sIdx
                                          ? {
                                              ...s,
                                              links: s.links.map((l, j) =>
                                                j === lIdx
                                                  ? { ...l, href: e.target.value || undefined }
                                                  : l
                                              ),
                                            }
                                          : s
                                      ),
                                    }))
                                  }
                                  className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-mono"
                                />
                                <input
                                  type="text"
                                  placeholder="Short description"
                                  value={lnk.description || ""}
                                  onChange={(e) =>
                                    updateTab(selectedTab.id, (t) => ({
                                      ...t,
                                      sections: t.sections.map((s, i) =>
                                        i === sIdx
                                          ? {
                                              ...s,
                                              links: s.links.map((l, j) =>
                                                j === lIdx ? { ...l, description: e.target.value } : l
                                              ),
                                            }
                                          : s
                                      ),
                                    }))
                                  }
                                  className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs"
                                />
                                <div className="sm:col-span-1 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateTab(selectedTab.id, (t) => ({
                                        ...t,
                                        sections: t.sections.map((s, i) =>
                                          i === sIdx
                                            ? { ...s, links: s.links.filter((_, j) => j !== lIdx) }
                                            : s
                                        ),
                                      }))
                                    }
                                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Featured Spotlight Editor */}
                    <div className="rounded-xl border border-stone-200 p-4 bg-white space-y-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                        Right-Hand Dropdown Spotlight Card
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          placeholder="Spotlight title"
                          value={selectedTab.featured?.title || ""}
                          onChange={(e) =>
                            updateTab(selectedTab.id, (t) => ({
                              ...t,
                              featured: {
                                title: e.target.value,
                                description: t.featured?.description || "",
                                href: t.featured?.href || "/shop",
                                buttonText: t.featured?.buttonText || "Explore",
                              },
                            }))
                          }
                          className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold"
                        />
                        <input
                          type="text"
                          placeholder="Button text (e.g. Open Catalog)"
                          value={selectedTab.featured?.buttonText || ""}
                          onChange={(e) =>
                            updateTab(selectedTab.id, (t) => ({
                              ...t,
                              featured: {
                                title: t.featured?.title || "TouchGift Edit",
                                description: t.featured?.description || "",
                                href: t.featured?.href || "/shop",
                                buttonText: e.target.value,
                              },
                            }))
                          }
                          className="px-3 py-2 rounded-xl border border-stone-200 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Link URL (e.g. /gift-quiz)"
                          value={selectedTab.featured?.href || ""}
                          onChange={(e) =>
                            updateTab(selectedTab.id, (t) => ({
                              ...t,
                              featured: {
                                title: t.featured?.title || "TouchGift Edit",
                                description: t.featured?.description || "",
                                href: e.target.value,
                                buttonText: t.featured?.buttonText,
                              },
                            }))
                          }
                          className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono"
                        />
                        <input
                          type="text"
                          placeholder="Spotlight description"
                          value={selectedTab.featured?.description || ""}
                          onChange={(e) =>
                            updateTab(selectedTab.id, (t) => ({
                              ...t,
                              featured: {
                                title: t.featured?.title || "TouchGift Edit",
                                description: e.target.value,
                                href: t.featured?.href || "/shop",
                                buttonText: t.featured?.buttonText,
                              },
                            }))
                          }
                          className="px-3 py-2 rounded-xl border border-stone-200 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: ANNOUNCEMENTS & HEADER CTAs */}
          {activeStudioTab === "banners" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display font-bold text-lg text-[#1A000A]">
                      Rotating Top Announcements
                    </h2>
                    <p className="text-xs text-gray-500">Cycles every 5 seconds in the burgundy promo bar</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        announcements: [...prev.announcements, "New promotion banner message"],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#9B1B5A]/10 text-[#9B1B5A] text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Slide
                  </button>
                </div>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FAF7F5] border border-stone-200 text-xs font-semibold text-gray-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.showSeasonalBar}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, showSeasonalBar: e.target.checked }))
                    }
                    className="accent-[#9B1B5A]"
                  />
                  Automatically interleave Kenya Seasonal / Holiday countdown slides
                </label>

                <div className="space-y-2.5">
                  {config.announcements.map((msg, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-xs font-bold text-gray-400 w-5">{i + 1}.</span>
                      <input
                        type="text"
                        value={msg}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            announcements: prev.announcements.map((m, idx) =>
                              idx === i ? e.target.value : m
                            ),
                          }))
                        }
                        className="flex-1 px-3 py-2 rounded-xl border border-stone-200 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            announcements: prev.announcements.filter((_, idx) => idx !== i),
                          }))
                        }
                        className="p-2 rounded-xl text-gray-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
                <h2 className="font-display font-bold text-lg text-[#1A000A]">
                  Header Action Buttons
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Corporate CTA Label
                    </label>
                    <input
                      type="text"
                      value={config.corporateCtaLabel}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, corporateCtaLabel: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Corporate CTA Link
                    </label>
                    <input
                      type="text"
                      value={config.corporateCtaHref}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, corporateCtaHref: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      WhatsApp Label
                    </label>
                    <input
                      type="text"
                      value={config.whatsappCtaLabel}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, whatsappCtaLabel: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      WhatsApp Phone (Digits e.g. 254183172111)
                    </label>
                    <input
                      type="text"
                      value={config.whatsappNumber}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, whatsappNumber: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SEARCH PLACEHOLDER & TAGS */}
          {activeStudioTab === "search" && (
            <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-5 max-w-2xl">
              <div>
                <h2 className="font-display font-bold text-lg text-[#1A000A] mb-1">
                  Search Bar & Quick Suggestions
                </h2>
                <p className="text-xs text-gray-500">
                  Shown when customers click the top search bar before typing
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Search Input Placeholder
                </label>
                <input
                  type="text"
                  value={config.searchPlaceholder}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, searchPlaceholder: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-2">
                  Quick Suggestion Pills
                </label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {config.searchTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#9B1B5A]/10 text-[#9B1B5A] text-xs font-bold"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            searchTags: prev.searchTags.filter((t) => t !== tag),
                          }))
                        }
                        className="hover:text-red-600"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add suggestion pill (e.g. Fresh Fruits)…"
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newTag.trim()) {
                        e.preventDefault();
                        setConfig((prev) => ({
                          ...prev,
                          searchTags: Array.from(new Set([...prev.searchTags, newTag.trim()])),
                        }));
                        setNewTag("");
                      }
                    }}
                    className="flex-1 px-3 py-2 rounded-xl border border-stone-200 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newTag.trim()) return;
                      setConfig((prev) => ({
                        ...prev,
                        searchTags: Array.from(new Set([...prev.searchTags, newTag.trim()])),
                      }));
                      setNewTag("");
                    }}
                    className="px-4 py-2 rounded-xl bg-[#1A000A] text-white text-xs font-bold"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: EXPANDING RANGE & CATEGORY NAME OVERRIDES */}
          {activeStudioTab === "overrides" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display font-bold text-lg text-[#1A000A]">
                      Expanding Range Preview
                    </h2>
                    <p className="text-xs text-gray-500">
                      Shown under Collections → Expanding Range. Leave category slug blank for “Soon”.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        visionLines: [
                          ...prev.visionLines,
                          { slug: null, label: "New Range", description: "Coming soon.", icon: "Sparkles" },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#9B1B5A]/10 text-[#9B1B5A] text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Line
                  </button>
                </div>

                <div className="space-y-3">
                  {config.visionLines.map((line, i) => (
                    <div key={i} className="p-3 rounded-xl border border-stone-200 bg-[#FAF7F5] space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Label"
                          value={line.label}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              visionLines: prev.visionLines.map((v, idx) =>
                                idx === i ? { ...v, label: e.target.value } : v
                              ),
                            }))
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold"
                        />
                        <input
                          type="text"
                          placeholder="Category slug (blank = Soon)"
                          value={line.slug ?? ""}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              visionLines: prev.visionLines.map((v, idx) =>
                                idx === i ? { ...v, slug: e.target.value.trim() || null } : v
                              ),
                            }))
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-mono"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Description"
                          value={line.description}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              visionLines: prev.visionLines.map((v, idx) =>
                                idx === i ? { ...v, description: e.target.value } : v
                              ),
                            }))
                          }
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs"
                        />
                        <select
                          value={line.icon || "Sparkles"}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              visionLines: prev.visionLines.map((v, idx) =>
                                idx === i ? { ...v, icon: e.target.value } : v
                              ),
                            }))
                          }
                          className="px-2 py-1.5 rounded-lg border border-stone-200 bg-white text-xs"
                        >
                          {NAV_ICON_OPTIONS.map((ic) => (
                            <option key={ic} value={ic}>
                              {ic}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              visionLines: prev.visionLines.filter((_, idx) => idx !== i),
                            }))
                          }
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
                  <h3 className="font-display font-bold text-lg text-[#1A000A]">
                    Category Nav Display Names
                  </h3>
                  <div className="space-y-2">
                    {Object.entries(config.categoryDisplayNames).map(([slug, label]) => (
                      <div key={slug} className="flex items-center gap-2">
                        <span className="px-2.5 py-1.5 rounded-lg bg-stone-100 font-mono text-xs text-gray-700 w-36 truncate">
                          {slug}
                        </span>
                        <input
                          type="text"
                          value={label}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              categoryDisplayNames: {
                                ...prev.categoryDisplayNames,
                                [slug]: e.target.value,
                              },
                            }))
                          }
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setConfig((prev) => {
                              const copy = { ...prev.categoryDisplayNames };
                              delete copy[slug];
                              return { ...prev, categoryDisplayNames: copy };
                            })
                          }
                          className="p-1.5 text-gray-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-2">
                    <input
                      type="text"
                      placeholder="slug (e.g. flowers)"
                      value={newDisplaySlug}
                      onChange={(e) => setNewDisplaySlug(e.target.value)}
                      className="w-36 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-mono"
                    />
                    <input
                      type="text"
                      placeholder="Display Label"
                      value={newDisplayLabel}
                      onChange={(e) => setNewDisplayLabel(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newDisplaySlug.trim() || !newDisplayLabel.trim()) return;
                        setConfig((prev) => ({
                          ...prev,
                          categoryDisplayNames: {
                            ...prev.categoryDisplayNames,
                            [newDisplaySlug.trim()]: newDisplayLabel.trim(),
                          },
                        }));
                        setNewDisplaySlug("");
                        setNewDisplayLabel("");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#1A000A] text-white text-xs font-bold"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
                  <h3 className="font-display font-bold text-lg text-[#1A000A]">
                    Suppressed Legacy Category Slugs
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {config.suppressedCategorySlugs.map((slug) => (
                      <span
                        key={slug}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-mono"
                      >
                        {slug}
                        <button
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              suppressedCategorySlugs: prev.suppressedCategorySlugs.filter(
                                (s) => s !== slug
                              ),
                            }))
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Slug to suppress from nav…"
                      value={newSuppress}
                      onChange={(e) => setNewSuppress(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newSuppress.trim()) return;
                        setConfig((prev) => ({
                          ...prev,
                          suppressedCategorySlugs: Array.from(
                            new Set([...prev.suppressedCategorySlugs, newSuppress.trim()])
                          ),
                        }));
                        setNewSuppress("");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#1A000A] text-white text-xs font-bold"
                    >
                      Suppress
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: HOMEPAGE HERO, SECTIONS & OPERATIONS CUTOFF */}
          {activeStudioTab === "homepage" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#1A000A]">
                    Homepage Hero Copy & Secondary CTA
                  </h2>
                  <p className="text-xs text-gray-500">
                    Controls the default hero slide on the storefront home
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Eyebrow Tagline
                  </label>
                  <input
                    type="text"
                    value={config.homepage.heroEyebrow}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        homepage: { ...prev.homepage, heroEyebrow: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Headline Line 1
                    </label>
                    <input
                      type="text"
                      value={config.homepage.heroTitleLead}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          homepage: { ...prev.homepage, heroTitleLead: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Headline Gold Accent
                    </label>
                    <input
                      type="text"
                      value={config.homepage.heroTitleAccent}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          homepage: { ...prev.homepage, heroTitleAccent: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Hero Subtitle
                  </label>
                  <textarea
                    rows={3}
                    value={config.homepage.heroSubtitle}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        homepage: { ...prev.homepage, heroSubtitle: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Secondary Button Label
                    </label>
                    <input
                      type="text"
                      value={config.homepage.heroSecondaryCtaLabel}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          homepage: { ...prev.homepage, heroSecondaryCtaLabel: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Secondary Button URL
                    </label>
                    <input
                      type="text"
                      value={config.homepage.heroSecondaryCtaHref}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          homepage: { ...prev.homepage, heroSecondaryCtaHref: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
                  <h2 className="font-display font-bold text-lg text-[#1A000A]">
                    Homepage Sections & Featured Headings
                  </h2>
                  <div className="space-y-2.5 text-xs font-semibold text-gray-800">
                    <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FAF7F5] border border-stone-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.homepage.showPoolShowcase}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            homepage: { ...prev.homepage, showPoolShowcase: e.target.checked },
                          }))
                        }
                        className="accent-[#9B1B5A]"
                      />
                      Show “Pool a Gift” Collaborative Showcase
                    </label>
                    <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FAF7F5] border border-stone-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.homepage.showFruitsRow}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            homepage: { ...prev.homepage, showFruitsRow: e.target.checked },
                          }))
                        }
                        className="accent-[#9B1B5A]"
                      />
                      Show “Fresh From The Orchard” Fruits Row
                    </label>
                    <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FAF7F5] border border-stone-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.homepage.showCorporateBridge}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            homepage: { ...prev.homepage, showCorporateBridge: e.target.checked },
                          }))
                        }
                        className="accent-[#9B1B5A]"
                      />
                      Show Corporate Gifting Bridge Section
                    </label>
                  </div>

                  <div className="space-y-3 pt-2">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Hampers Row Title & Subtitle
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={config.homepage.hampersRowTitle}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              homepage: { ...prev.homepage, hampersRowTitle: e.target.value },
                            }))
                          }
                          className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold"
                        />
                        <input
                          type="text"
                          value={config.homepage.hampersRowSubtitle}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              homepage: { ...prev.homepage, hampersRowSubtitle: e.target.value },
                            }))
                          }
                          className="px-3 py-2 rounded-xl border border-stone-200 text-xs"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">
                          Fruits Row Title
                        </label>
                        <input
                          type="text"
                          value={config.homepage.fruitsRowTitle}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              homepage: { ...prev.homepage, fruitsRowTitle: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">
                          Perfumes Row Title
                        </label>
                        <input
                          type="text"
                          value={config.homepage.perfumesRowTitle}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              homepage: { ...prev.homepage, perfumesRowTitle: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
                  <h2 className="font-display font-bold text-lg text-[#1A000A]">
                    Delivery Cutoff & Support Operations
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Nairobi Same-Day Cutoff Hour (24h, e.g. 18 = 6 PM)
                      </label>
                      <input
                        type="number"
                        min={8}
                        max={22}
                        value={config.sameDayCutoffHour}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            sameDayCutoffHour: Math.min(22, Math.max(8, Number(e.target.value) || 18)),
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Support Email
                      </label>
                      <input
                        type="email"
                        value={config.supportEmail}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, supportEmail: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Hero Mood Backdrops & Slide Copy (DB + Supabase Storage) */}
                <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
                  <div>
                    <h2 className="font-display font-bold text-lg text-[#1A000A]">
                      Hero Mood Slides &amp; Backdrops (DB + CDN)
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Edit background images, URLs, and mood copy per showcase slide
                    </p>
                  </div>

                  {/* Hero Dimension & Asset Specification Guide */}
                  <div className="rounded-xl border border-[#D4A853]/40 bg-[#FAF7F5] px-3.5 py-2.5 text-[11px] text-gray-700 leading-relaxed">
                    <strong className="text-[#1A000A]">Hero Image Spec:</strong>{" "}
                    <span className="font-mono font-semibold text-[#9B1B5A]">1920 × 1080 px</span>{" "}
                    (16:9 widescreen landscape) · WebP / JPEG · Keep under{" "}
                    <strong>300 KB</strong> (uploads auto-optimize to max 1920px WebP). Frame focal items slightly right so left-aligned white text stays crisp.
                  </div>

                  <div className="space-y-3">
                    {HERO_MOOD_SLOTS.map((slot) => {
                      const currentUrl =
                        config.homepage.heroImages?.[slot.key] ??
                        DEFAULT_SITE_CONFIG.homepage.heroImages?.[slot.key] ??
                        "";
                      const defaultSlide = DEFAULT_SITE_CONFIG.homepage.heroSlides?.[slot.key];
                      const slide = config.homepage.heroSlides?.[slot.key] ?? defaultSlide ?? {
                        tagline: "",
                        heroTitle: "",
                        heroSub: "",
                        cta: "",
                        shopHref: "/shop",
                      };
                      const busy = uploadingAsset === `hero-${slot.key}`;
                      const dimKey = `hero-${slot.key}`;

                      const updateSlide = (patch: Partial<typeof slide>) => {
                        setConfig((prev) => ({
                          ...prev,
                          homepage: {
                            ...prev.homepage,
                            heroSlides: {
                              ...(prev.homepage.heroSlides ?? {}),
                              [slot.key]: { ...slide, ...patch },
                            },
                          },
                        }));
                      };

                      return (
                        <div
                          key={slot.key}
                          className="rounded-xl border border-stone-200 bg-[#FAF7F5] p-3.5 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                            <div className="relative w-28 h-16 rounded-lg overflow-hidden border border-stone-200 shrink-0 bg-stone-900">
                              <img
                                src={currentUrl}
                                alt={slot.label}
                                onLoad={(e) => recordImgDims(dimKey, e.currentTarget)}
                                className="w-full h-full object-cover"
                              />
                              {imageDims[dimKey] && (
                                <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] font-mono">
                                  {imageDims[dimKey]}
                                </span>
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs font-bold text-[#1A000A]">
                                  {slot.label}{" "}
                                  <span className="font-mono text-[10px] text-gray-400 font-normal">
                                    ({slot.key})
                                  </span>
                                </p>
                                <div className="flex items-center gap-1.5">
                                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold text-gray-700 hover:bg-stone-50 cursor-pointer">
                                    {busy ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Upload className="w-3 h-3 text-[#9B1B5A]" />
                                    )}
                                    <span>{busy ? "Uploading..." : "Upload"}</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      disabled={busy}
                                      className="sr-only"
                                      onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (!f) return;
                                        uploadCmsAsset(f, "hero", dimKey, (url) => {
                                          setConfig((prev) => ({
                                            ...prev,
                                            homepage: {
                                              ...prev.homepage,
                                              heroImages: {
                                                ...(prev.homepage.heroImages ??
                                                  DEFAULT_SITE_CONFIG.homepage.heroImages!),
                                                [slot.key]: url,
                                              },
                                            },
                                          }));
                                        });
                                        e.currentTarget.value = "";
                                      }}
                                    />
                                  </label>
                                  <button
                                    type="button"
                                    title="Reset image to default"
                                    onClick={() =>
                                      setConfig((prev) => ({
                                        ...prev,
                                        homepage: {
                                          ...prev.homepage,
                                          heroImages: {
                                            ...(prev.homepage.heroImages ??
                                              DEFAULT_SITE_CONFIG.homepage.heroImages!),
                                            [slot.key]:
                                              DEFAULT_SITE_CONFIG.homepage.heroImages?.[slot.key] ??
                                              "",
                                          },
                                        },
                                      }))
                                    }
                                    className="px-2 py-1 rounded-lg bg-white border border-stone-200 text-[11px] text-gray-600 hover:bg-stone-50"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              <input
                                type="text"
                                value={currentUrl}
                                placeholder="Paste image URL or click Upload"
                                onChange={(e) =>
                                  setConfig((prev) => ({
                                    ...prev,
                                    homepage: {
                                      ...prev.homepage,
                                      heroImages: {
                                        ...(prev.homepage.heroImages ??
                                          DEFAULT_SITE_CONFIG.homepage.heroImages!),
                                        [slot.key]: e.target.value,
                                      },
                                    },
                                  }))
                                }
                                className="w-full px-2.5 py-1 rounded-lg border border-stone-200 bg-white text-[11px] font-mono text-gray-700"
                              />
                            </div>
                          </div>

                          {/* Editable Text Copy for Non-Default Showcase Moods + Default Primary CTA */}
                          {slot.key === "default" ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-stone-200/70">
                              <input
                                type="text"
                                value={slide.cta}
                                placeholder="Primary CTA Label"
                                onChange={(e) => updateSlide({ cta: e.target.value })}
                                className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold"
                              />
                              <input
                                type="text"
                                value={slide.shopHref ?? "/shop"}
                                placeholder="Primary CTA URL (e.g. /shop)"
                                onChange={(e) => updateSlide({ shopHref: e.target.value })}
                                className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-mono"
                              />
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-stone-200/70">
                              <input
                                type="text"
                                value={slide.tagline}
                                placeholder="Mood Eyebrow / Tagline"
                                onChange={(e) => updateSlide({ tagline: e.target.value })}
                                className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs"
                              />
                              <input
                                type="text"
                                value={slide.heroTitle}
                                placeholder="Mood Headline"
                                onChange={(e) => updateSlide({ heroTitle: e.target.value })}
                                className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold"
                              />
                              <input
                                type="text"
                                value={slide.heroSub}
                                placeholder="Mood Subtitle"
                                onChange={(e) => updateSlide({ heroSub: e.target.value })}
                                className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs"
                              />
                              <input
                                type="text"
                                value={slide.cta}
                                placeholder="Button Label"
                                onChange={(e) => updateSlide({ cta: e.target.value })}
                                className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold"
                              />
                              <input
                                type="text"
                                value={slide.shopHref ?? ""}
                                placeholder="Button URL (leave blank for Coming Soon)"
                                onChange={(e) => updateSlide({ shopHref: e.target.value })}
                                className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-mono"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: GIFT WRAPS & PRESENTATION MANAGER */}
          {activeStudioTab === "wraps" && (
            <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#1A000A]">
                    Gift Wraps &amp; Presentation Catalog
                  </h2>
                  <p className="text-xs text-gray-500">
                    Add, price, toggle, or upload studio wrap thumbnails stored in Supabase DB &amp; CDN
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const newId = `custom-wrap-${Date.now().toString(36)}`;
                      setConfig((prev) => ({
                        ...prev,
                        wrappingOptions: [
                          ...(prev.wrappingOptions ?? DEFAULT_SITE_CONFIG.wrappingOptions ?? []),
                          {
                            id: newId,
                            category: "paper_fabric",
                            label: "New Gift Wrap Style",
                            desc: "Describe who or what this wrap suits best",
                            price: 350,
                            image: "/wraps/festive-gold.webp",
                            active: true,
                          },
                        ],
                      }));
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold hover:bg-[#7A1345]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add New Wrap
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        wrappingOptions: DEFAULT_SITE_CONFIG.wrappingOptions,
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-gray-700 hover:bg-stone-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore Defaults
                  </button>
                </div>
              </div>

              {/* Wrapper Image Specification Guide */}
              <div className="rounded-xl border border-[#D4A853]/40 bg-[#FAF7F5] px-4 py-3 text-xs text-gray-700 leading-relaxed">
                <strong className="text-[#1A000A]">Wrapper Image Specs:</strong>{" "}
                Recommended{" "}
                <span className="font-mono font-semibold text-[#9B1B5A]">1024 × 1024 px (1:1)</span>{" "}
                or{" "}
                <span className="font-mono font-semibold text-[#9B1B5A]">1536 × 1024 / 1024 × 1536 px</span>{" "}
                studio shot on clean <span className="font-mono">#EFEFF1</span> light-grey background · WebP (under <strong>250 KB</strong>, uploads auto-optimize up to 1200px WebP) · Unbranded with no watermarks.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(config.wrappingOptions ?? DEFAULT_SITE_CONFIG.wrappingOptions ?? [])
                  .filter((w) => w.id !== "none")
                  .map((wrap) => {
                    const busy = uploadingAsset === `wrap-${wrap.id}`;
                    const dimKey = `wrap-${wrap.id}`;
                    const updateWrap = (patch: Partial<SiteWrapOption>) => {
                      setConfig((prev) => ({
                        ...prev,
                        wrappingOptions: (
                          prev.wrappingOptions ??
                          DEFAULT_SITE_CONFIG.wrappingOptions ??
                          []
                        ).map((item) => (item.id === wrap.id ? { ...item, ...patch } : item)),
                      }));
                    };

                    const deleteWrap = () => {
                      setConfig((prev) => ({
                        ...prev,
                        wrappingOptions: (
                          prev.wrappingOptions ??
                          DEFAULT_SITE_CONFIG.wrappingOptions ??
                          []
                        ).filter((item) => item.id !== wrap.id),
                      }));
                    };

                    return (
                      <div
                        key={wrap.id}
                        className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                          wrap.active !== false
                            ? "border-stone-200 bg-[#FAF7F5]"
                            : "border-stone-200/60 bg-stone-100/70 opacity-70"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="relative w-20 h-20 rounded-xl bg-[#EFEFF1] border border-stone-200 overflow-hidden shrink-0 flex items-center justify-center">
                            {wrap.image ? (
                              <img
                                src={wrap.image}
                                alt={wrap.label}
                                onLoad={(e) => recordImgDims(dimKey, e.currentTarget)}
                                className="w-full h-full object-contain p-1"
                              />
                            ) : (
                              <Gift className="w-5 h-5 text-gray-400" />
                            )}
                            {imageDims[dimKey] && (
                              <span className="absolute bottom-1 left-1 right-1 text-center px-1 py-0.5 rounded bg-black/70 text-white text-[9px] font-mono truncate">
                                {imageDims[dimKey]}
                              </span>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-mono text-gray-400 truncate">
                                {wrap.id}
                              </span>
                              <div className="flex items-center gap-2">
                                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={wrap.active !== false}
                                    onChange={(e) => updateWrap({ active: e.target.checked })}
                                    className="accent-[#9B1B5A]"
                                  />
                                  Active
                                </label>
                                <button
                                  type="button"
                                  onClick={deleteWrap}
                                  title="Remove wrap option"
                                  aria-label={`Remove ${wrap.label}`}
                                  className="p-1 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <input
                              type="text"
                              value={wrap.label}
                              placeholder="Wrap Display Name"
                              onChange={(e) => updateWrap({ label: e.target.value })}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-bold text-[#1A000A]"
                            />
                            <input
                              type="text"
                              value={wrap.desc}
                              placeholder="Short Customer Pitch"
                              onChange={(e) => updateWrap({ desc: e.target.value })}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs text-gray-700"
                            />
                          </div>
                        </div>

                        <input
                          type="text"
                          value={wrap.image ?? ""}
                          placeholder="Wrap image URL (https://... or /wraps/...)"
                          onChange={(e) => updateWrap({ image: e.target.value || null })}
                          className="w-full px-2.5 py-1 rounded-lg border border-stone-200 bg-white text-[11px] font-mono text-gray-600"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-2">
                            <select
                              value={wrap.category}
                              onChange={(e) =>
                                updateWrap({
                                  category: e.target.value as SiteWrapOption["category"],
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-gray-700"
                            >
                              {WRAP_CATEGORIES.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-1 bg-white border border-stone-200 rounded-lg px-2 py-1">
                              <span className="text-[11px] font-semibold text-gray-400">
                                KSh
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={50000}
                                value={wrap.price}
                                onChange={(e) =>
                                  updateWrap({
                                    price: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-16 text-xs font-bold text-[#1A000A] focus:outline-none"
                              />
                            </div>
                          </div>

                          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold text-gray-700 hover:bg-stone-50 cursor-pointer">
                            {busy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Upload className="w-3 h-3 text-[#9B1B5A]" />
                            )}
                            <span>{busy ? "Uploading..." : "Upload Image"}</span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={busy}
                              className="sr-only"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                uploadCmsAsset(f, "wraps", dimKey, (url) =>
                                  updateWrap({ image: url })
                                );
                                e.currentTarget.value = "";
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* TAB 6: PLATFORM SEO & GOOGLE SEARCH CONTROLS */}
          {activeStudioTab === "seo" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#1A000A]">
                    Homepage &amp; Corporate Search Snippets
                  </h2>
                  <p className="text-xs text-gray-500">
                    Controls Google search titles, descriptions &amp; social sharing cards
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Homepage SEO Title
                  </label>
                  <input
                    type="text"
                    value={config.seo.homeTitle}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        seo: { ...prev.seo, homeTitle: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Homepage Meta Description ({config.seo.homeDescription.length}/260)
                  </label>
                  <textarea
                    rows={3}
                    value={config.seo.homeDescription}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        seo: { ...prev.seo, homeDescription: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Corporate Page Title
                  </label>
                  <input
                    type="text"
                    value={config.seo.corporateTitle}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        seo: { ...prev.seo, corporateTitle: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Corporate Page Meta Description ({config.seo.corporateDescription.length}/260)
                  </label>
                  <textarea
                    rows={3}
                    value={config.seo.corporateDescription}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        seo: { ...prev.seo, corporateDescription: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm resize-none"
                  />
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
                  <h3 className="font-display font-bold text-lg text-[#1A000A]">
                    Target Kenya Search Keywords
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {config.seo.keywords.map((kw) => (
                      <span
                        key={kw}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#9B1B5A]/10 text-[#9B1B5A] text-xs font-semibold"
                      >
                        {kw}
                        <button
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              seo: {
                                ...prev.seo,
                                keywords: prev.seo.keywords.filter((k) => k !== kw),
                              },
                            }))
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add keyword (e.g. corporate hampers Mombasa)…"
                      value={newKeyword}
                      onChange={(e) => setNewKeyword(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-stone-200 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newKeyword.trim()) return;
                        setConfig((prev) => ({
                          ...prev,
                          seo: {
                            ...prev.seo,
                            keywords: Array.from(new Set([...prev.seo.keywords, newKeyword.trim()])),
                          },
                        }));
                        setNewKeyword("");
                      }}
                      className="px-4 py-2 rounded-xl bg-[#1A000A] text-white text-xs font-bold"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
                  <h3 className="font-display font-bold text-lg text-[#1A000A]">
                    Google Search Console & GA4 Analytics
                  </h3>
                  <p className="text-xs text-gray-500">
                    Paste your Google verification token (or full <code>&lt;meta&gt;</code> tag — we auto-extract it) and optional Google Analytics 4 Measurement ID.
                  </p>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Google Site Verification Token
                      </label>
                      <input
                        type="text"
                        placeholder="Optional google-site-verification token"
                        value={config.seo.googleSiteVerification || ""}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const match = raw.match(/content=["']([^"']+)["']/i);
                          const cleaned = match ? match[1].trim() : raw;
                          setConfig((prev) => ({
                            ...prev,
                            seo: { ...prev.seo, googleSiteVerification: cleaned },
                          }));
                        }}
                        className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs font-mono min-h-[42px]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Google Analytics 4 (GA4) Measurement ID
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. G-XXXXXXXXXX"
                        value={config.seo.ga4MeasurementId || ""}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            seo: { ...prev.seo, ga4MeasurementId: e.target.value.trim() },
                          }))
                        }
                        className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs font-mono min-h-[42px]"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
                  <h3 className="font-display font-bold text-lg text-[#1A000A]">
                    Visitor Location & Privacy Consent Banner
                  </h3>
                  <p className="text-xs text-gray-500">
                    Controls the bottom-left consent prompt on the storefront before recording Geo-IP city/country, optional GPS area, and GA4 events.
                  </p>
                  <div className="space-y-2.5">
                    <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF7F5] border border-stone-200 cursor-pointer min-h-[44px]">
                      <span className="text-xs font-semibold text-[#1A000A]">
                        Require visitor consent banner before tracking location & GA4
                      </span>
                      <input
                        type="checkbox"
                        checked={config.seo.consentEnabled ?? true}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            seo: { ...prev.seo, consentEnabled: e.target.checked },
                          }))
                        }
                        className="w-4 h-4 accent-[#9B1B5A]"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF7F5] border border-stone-200 cursor-pointer min-h-[44px]">
                      <span className="text-xs font-semibold text-[#1A000A]">
                        Offer optional GPS delivery-neighborhood checkbox inside banner
                      </span>
                      <input
                        type="checkbox"
                        checked={config.seo.allowGpsPrompt ?? true}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            seo: { ...prev.seo, allowGpsPrompt: e.target.checked },
                          }))
                        }
                        className="w-4 h-4 accent-[#9B1B5A]"
                      />
                    </label>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Consent Banner Heading
                      </label>
                      <input
                        type="text"
                        value={config.seo.consentTitle || ""}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            seo: { ...prev.seo, consentTitle: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold min-h-[40px]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Consent Banner Description
                      </label>
                      <textarea
                        rows={2}
                        value={config.seo.consentMessage || ""}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            seo: { ...prev.seo, consentMessage: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs resize-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Sticky Mobile Publish Bar */}
          {isDirty && (
            <div className="lg:hidden fixed bottom-[calc(4.4rem+env(safe-area-inset-bottom,0px))] inset-x-3 z-30">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#9B1B5A] text-white text-xs font-bold shadow-[0_12px_30px_rgba(155,27,90,0.45)] min-h-[46px]"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Publish Draft Changes Live
              </button>
            </div>
          )}
        </>
      )}
    </AdminShell>
  );
}
