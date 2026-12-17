"use client";

import { useState, useEffect, useCallback } from "react";
import AdminShell from "@/components/admin/AdminShell";
import ImageUploader from "@/components/admin/ImageUploader";
import BulkCsvImportModal from "@/components/admin/BulkCsvImportModal";
import { formatKsh } from "@/lib/utils";
import type { ColorVariant, SizeVariant } from "@/lib/types";
import {
  ADMIN_COLOR_PALETTE,
  detectColorsFromImageUrl,
  extractColorsFromText,
  isLikelyPersonalizable,
  resolveColorCss,
} from "@/lib/color-map";
import {
  Search, Plus, Edit2, Trash2, Package,
  Eye, EyeOff, X, Save, Loader2,
  ImagePlus, Tag, BarChart3,
  Globe, Palette, Ruler, FileSpreadsheet,
  LayoutGrid, Table2, CheckSquare, Sparkles,
} from "lucide-react";

interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  sale_price: number | null;
  image_url: string | null;
  images: string[];
  in_stock: boolean;
  stock_quantity: number | null;
  sku: string | null;
  status: string;
  weight_kg: number | null;
  tags: string[];
  seo_title: string | null;
  seo_description: string | null;
  color_variants: ColorVariant[];
  size_variants: SizeVariant[];
  is_coming_soon: boolean | null;
  is_personalizable: boolean;
  created_at: string;
  product_categories?: { category_id: string; categories: { name: string; slug: string } | null }[];
}

interface Category {
  id: string;
  name: string;
  slug: string;
}

type Tab = "basic" | "pricing" | "media" | "inventory" | "variants" | "seo" | "specs";

interface SpecRow {
  id?: string;
  spec_key: string;
  spec_value: string;
  icon: string;
}

const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
  { key: "basic", label: "Basic", icon: <Package className="w-4 h-4" /> },
  { key: "pricing", label: "Pricing", icon: <BarChart3 className="w-4 h-4" /> },
  { key: "media", label: "Media", icon: <ImagePlus className="w-4 h-4" /> },
  { key: "inventory", label: "Inventory", icon: <Tag className="w-4 h-4" /> },
  { key: "variants", label: "Variants", icon: <Palette className="w-4 h-4" /> },
  { key: "specs", label: "Specs", icon: <Ruler className="w-4 h-4" /> },
  { key: "seo", label: "SEO", icon: <Globe className="w-4 h-4" /> },
];

function getDefaultForm() {
  return {
    name: "",
    slug: "",
    description: "",
    price: 0,
    sale_price: "" as string | number,
    image_url: "",
    images: [] as string[],
    in_stock: true,
    is_personalizable: false,
    is_coming_soon: false,
    stock_quantity: "" as string | number,
    sku: "",
    status: "published" as string,
    weight_kg: "" as string | number,
    tags: [] as string[],
    seo_title: "",
    seo_description: "",
    color_variants: [] as ColorVariant[],
    size_variants: [] as SizeVariant[],
    categoryIds: [] as string[],
  };
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [inStockFilter, setInStockFilter] = useState<"all" | "true" | "false">("all");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [inlineDrafts, setInlineDrafts] = useState<
    Record<string, { price: string; sale_price: string; stock_quantity: string; status: string }>
  >({});
  const [inlineSavingId, setInlineSavingId] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("basic");
  const [tagInput, setTagInput] = useState("");
  const [specs, setSpecs] = useState<SpecRow[]>([]);
  const [removedSpecIds, setRemovedSpecIds] = useState<string[]>([]);
  const [specsSaving, setSpecsSaving] = useState(false);
  const [specsSavedAt, setSpecsSavedAt] = useState<string | null>(null);
  const [detectingColors, setDetectingColors] = useState(false);
  const [autoColorNote, setAutoColorNote] = useState<string | null>(null);

  const [form, setForm] = useState(getDefaultForm());

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const cat = sp.get("category");
    const stock = sp.get("in_stock");
    if (cat) setCategoryFilter(cat);
    if (stock === "true" || stock === "false") setInStockFilter(stock);
    if (sp.get("new") === "1") {
      setShowCreate(true);
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("limit", "100");
    if (search) params.set("search", search);
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (categoryFilter !== "all") params.set("category", categoryFilter);
    if (inStockFilter !== "all") params.set("in_stock", inStockFilter);

    try {
      const res = await fetch(`/api/admin/products?${params}`);
      const data = await res.json();
      const rows: Product[] = data.products ?? [];
      setProducts(rows);
      setTotal(data.total ?? 0);
      const nextDrafts: Record<string, { price: string; sale_price: string; stock_quantity: string; status: string }> = {};
      for (const p of rows) {
        nextDrafts[p.id] = {
          price: String(p.price ?? ""),
          sale_price: p.sale_price != null ? String(p.sale_price) : "",
          stock_quantity: p.stock_quantity != null ? String(p.stock_quantity) : "",
          status: p.status || "published",
        };
      }
      setInlineDrafts(nextDrafts);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, categoryFilter, inStockFilter]);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/categories");
      const data = await res.json();
      setCategories(data.categories ?? []);
    } catch {
      // Fallback: extract from products
      const allCats: Category[] = [];
      const seen = new Set<string>();
      products.forEach((p) => {
        p.product_categories?.forEach((pc) => {
          if (pc.categories && !seen.has(pc.categories.slug)) {
            seen.add(pc.categories.slug);
            allCats.push({ id: pc.category_id, name: pc.categories.name, slug: pc.categories.slug });
          }
        });
      });
      setCategories(allCats);
    }
  }, [products]);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);
  useEffect(() => { fetchCategories(); }, [fetchCategories]);

  const openEdit = async (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      slug: product.slug,
      description: product.description || "",
      price: product.price,
      sale_price: product.sale_price ?? "",
      image_url: product.image_url || "",
      images: product.images || [],
      in_stock: product.in_stock,
      is_personalizable: product.is_personalizable,
      is_coming_soon: !!product.is_coming_soon,
      stock_quantity: product.stock_quantity ?? "",
      sku: product.sku || "",
      status: product.status || "published",
      weight_kg: product.weight_kg ?? "",
      tags: product.tags || [],
      seo_title: product.seo_title || "",
      seo_description: product.seo_description || "",
      color_variants: product.color_variants || [],
      size_variants: product.size_variants || [],
      categoryIds: product.product_categories?.map((pc) => pc.category_id) || [],
    });
    setActiveTab("basic");
    setShowCreate(false);
    setSpecsSavedAt(null);
    setRemovedSpecIds([]);

    // Load existing specs for this product
    try {
      const res = await fetch(`/api/admin/products/specs?product_id=${product.id}`);
      const data = await res.json();
      setSpecs(
        (data.specs ?? []).map((s: { id: string; spec_key: string; spec_value: string; icon: string | null }) => ({
          id: s.id,
          spec_key: s.spec_key,
          spec_value: s.spec_value,
          icon: s.icon || "",
        }))
      );
    } catch {
      setSpecs([]);
    }
  };

  const openCreate = () => {
    setEditingProduct(null);
    setForm(getDefaultForm());
    setActiveTab("basic");
    setShowCreate(true);
    setSpecs([]);
    setRemovedSpecIds([]);
    setSpecsSavedAt(null);
  };

  const saveSpecs = async () => {
    if (!editingProduct) return;
    setSpecsSaving(true);
    try {
      // Delete removed rows
      for (const id of removedSpecIds) {
        await fetch(`/api/admin/products/specs?id=${id}&product_id=${editingProduct.id}`, { method: "DELETE" });
      }
      // Upsert current rows
      for (let i = 0; i < specs.length; i++) {
        const s = specs[i];
        if (!s.spec_key.trim() || !s.spec_value.trim()) continue;
        await fetch("/api/admin/products/specs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            product_id: editingProduct.id,
            spec_key: s.spec_key.trim().toLowerCase().replace(/\s+/g, "_"),
            spec_value: s.spec_value.trim(),
            icon: s.icon.trim() || null,
            sort_order: i,
          }),
        });
      }
      setRemovedSpecIds([]);
      setSpecsSavedAt(new Date().toLocaleTimeString());
      fetchProducts();
    } finally {
      setSpecsSaving(false);
    }
  };

  const updateSpec = (idx: number, field: keyof SpecRow, value: string) => {
    const updated = [...specs];
    updated[idx] = { ...updated[idx], [field]: value };
    setSpecs(updated);
  };

  const removeSpec = (idx: number) => {
    const row = specs[idx];
    if (row.id) setRemovedSpecIds((prev) => [...prev, row.id!]);
    setSpecs(specs.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      setActiveTab("basic");
      alert("Please enter a Product Name.");
      return;
    }
    if (!form.slug.trim()) {
      setActiveTab("basic");
      alert("Please enter a URL Slug.");
      return;
    }
    if (!Number.isFinite(Number(form.price)) || Number(form.price) <= 0) {
      setActiveTab("pricing");
      alert("Please enter a Regular Price greater than 0.");
      return;
    }

    setSaving(true);
    try {
      const cleanColorVariants = form.color_variants
        .filter((cv) => cv.name.trim().length > 0)
        .map((cv) => ({
          ...cv,
          name: cv.name.trim(),
          image: cv.image?.trim() || null,
        }));
      const cleanSizeVariants = form.size_variants
        .filter((sv) => sv.name.trim().length > 0)
        .map((sv) => ({ ...sv, name: sv.name.trim() }));

      const payload = {
        ...form,
        name: form.name.trim(),
        slug: form.slug.trim(),
        price: Number(form.price),
        color_variants: cleanColorVariants,
        size_variants: cleanSizeVariants,
        sale_price: form.sale_price ? Number(form.sale_price) : null,
        stock_quantity: form.stock_quantity ? Number(form.stock_quantity) : null,
        weight_kg: form.weight_kg ? Number(form.weight_kg) : null,
        sku: form.sku || null,
        seo_title: form.seo_title || null,
        seo_description: form.seo_description || null,
      };

      const res = editingProduct
        ? await fetch("/api/admin/products", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: editingProduct.id, ...payload }),
          })
        : await fetch("/api/admin/products", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        const msg =
          typeof errData?.error === "string"
            ? errData.error
            : errData?.error?.formErrors?.join(", ") || "Failed to save product";
        throw new Error(msg);
      }
      setShowCreate(false);
      setEditingProduct(null);
      fetchProducts();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this product permanently?")) return;
    try {
      await fetch(`/api/admin/products?id=${id}`, { method: "DELETE" });
      fetchProducts();
    } catch {
      alert("Failed to delete");
    }
  };

  const toggleStock = async (product: Product) => {
    try {
      await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: product.id, in_stock: !product.in_stock }),
      });
      fetchProducts();
    } catch {}
  };

  const generateSlug = (name: string) =>
    name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const addTag = () => {
    const t = tagInput.trim();
    if (t && !form.tags.includes(t)) {
      setForm({ ...form, tags: [...form.tags, t] });
      setTagInput("");
    }
  };

  const removeTag = (tag: string) => {
    setForm({ ...form, tags: form.tags.filter((t) => t !== tag) });
  };

  const addColorVariant = () => {
    setForm({ ...form, color_variants: [...form.color_variants, { name: "", image: undefined, priceOverride: undefined }] });
  };

  const updateColorVariant = (idx: number, field: keyof ColorVariant, value: string | number | null | undefined) => {
    const updated = [...form.color_variants];
    updated[idx] = { ...updated[idx], [field]: value };
    setForm({ ...form, color_variants: updated });
  };

  const removeColorVariant = (idx: number) => {
    setForm({ ...form, color_variants: form.color_variants.filter((_, i) => i !== idx) });
  };

  const togglePaletteColor = (presetName: string) => {
    const exists = form.color_variants.some(
      (cv) => cv.name.trim().toLowerCase() === presetName.toLowerCase()
    );
    if (exists) {
      setForm((prev) => ({
        ...prev,
        color_variants: prev.color_variants.filter(
          (cv) => cv.name.trim().toLowerCase() !== presetName.toLowerCase()
        ),
      }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      color_variants: [
        ...prev.color_variants,
        { name: presetName, image: undefined, priceOverride: undefined },
      ],
    }));
  };

  const runAutoDetectColors = async (overrideImageUrl?: string) => {
    const targetImg = overrideImageUrl ?? form.image_url;
    setDetectingColors(true);
    setAutoColorNote(null);
    try {
      const fromText = extractColorsFromText(`${form.name} ${form.description} ${form.tags.join(" ")}`);
      const fromImg = targetImg ? await detectColorsFromImageUrl(targetImg, 4) : [];
      const mergedNames = Array.from(
        new Set([...fromText.map((c) => c.name), ...fromImg.map((c) => c.name)])
      );
      if (mergedNames.length === 0) {
        setAutoColorNote("No distinct colors detected — tap any swatch below.");
        return;
      }
      setForm((prev) => {
        const existingLower = new Set(
          prev.color_variants.map((cv) => cv.name.trim().toLowerCase())
        );
        const added = mergedNames
          .filter((name) => !existingLower.has(name.toLowerCase()))
          .map((name) => ({ name, image: undefined, priceOverride: undefined }));
        return {
          ...prev,
          color_variants: [...prev.color_variants, ...added],
        };
      });
      setAutoColorNote(`Auto-detected: ${mergedNames.join(", ")}`);
    } finally {
      setDetectingColors(false);
    }
  };

  const addSizeVariant = () => {
    setForm({ ...form, size_variants: [...form.size_variants, { name: "", priceOverride: undefined }] });
  };

  const updateSizeVariant = (idx: number, field: keyof SizeVariant, value: string | number | null | undefined) => {
    const updated = [...form.size_variants];
    updated[idx] = { ...updated[idx], [field]: value };
    setForm({ ...form, size_variants: updated });
  };

  const removeSizeVariant = (idx: number) => {
    setForm({ ...form, size_variants: form.size_variants.filter((_, i) => i !== idx) });
  };

  const addGalleryImage = (url: string) => {
    if (url && !form.images.includes(url)) {
      setForm({ ...form, images: [...form.images, url] });
    }
  };

  const removeGalleryImage = (idx: number) => {
    setForm({ ...form, images: form.images.filter((_, i) => i !== idx) });
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkAction = async (payload: {
    updates?: Record<string, unknown>;
    addCategoryId?: string;
  }) => {
    if (!selectedIds.length) return;
    setBulkBusy(true);
    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds, ...payload }),
      });
      if (res.ok) {
        setSelectedIds([]);
        fetchProducts();
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const handleInlineSave = async (p: Product) => {
    const d = inlineDrafts[p.id];
    if (!d) return;
    setInlineSavingId(p.id);
    try {
      const priceVal = Number(d.price);
      if (!Number.isFinite(priceVal) || priceVal <= 0) {
        alert("Enter a valid price");
        return;
      }
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: p.id,
          price: priceVal,
          sale_price: d.sale_price ? Number(d.sale_price) : null,
          stock_quantity: d.stock_quantity !== "" ? Number(d.stock_quantity) : null,
          status: d.status,
        }),
      });
      if (res.ok) fetchProducts();
    } finally {
      setInlineSavingId(null);
    }
  };

  const salePriceNum = form.sale_price ? Number(form.sale_price) : 0;
  const salePercent = salePriceNum && form.price > salePriceNum
    ? Math.round(((form.price - salePriceNum) / form.price) * 100)
    : 0;

  return (
    <AdminShell
      title="Products Catalog"
      subtitle={`${total} product(s) — quick inline pricing/stock, direct photo uploads & bulk CSV import`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                viewMode === "grid" ? "bg-[#1A000A] text-white" : "text-gray-600"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                viewMode === "table" ? "bg-[#1A000A] text-white" : "text-gray-600"
              }`}
            >
              <Table2 className="w-3.5 h-3.5" /> Quick-Edit
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowCsvImport(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold text-gray-800 hover:bg-stone-50 min-h-[40px]"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#9B1B5A]" />
            Bulk CSV Import
          </button>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 bg-[#9B1B5A] text-white rounded-xl text-xs font-bold hover:bg-[#7A1345] transition-colors min-h-[40px]"
          >
            <Plus className="w-4 h-4" /> Add Product
          </button>
        </div>
      }
    >
      <div>
        {/* Search + Filters */}
        <div className="flex flex-wrap gap-2.5 sm:gap-3 mb-4">
          <div className="relative w-full sm:flex-1 sm:min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products, SKU, slug…"
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand min-h-[42px]"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="flex-1 sm:flex-none px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-brand min-h-[42px]"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex-1 sm:flex-none px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-brand min-h-[42px]"
          >
            <option value="all">All Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
          <select
            value={inStockFilter}
            onChange={(e) => setInStockFilter(e.target.value as "all" | "true" | "false")}
            className="px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand"
          >
            <option value="all">Any Stock</option>
            <option value="true">In Stock</option>
            <option value="false">Out of Stock</option>
          </select>
        </div>

        {/* Bulk Actions Bar */}
        {selectedIds.length > 0 && (
          <div className="mb-4 p-3 rounded-2xl bg-[#1A000A] text-white flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-[#D4A853]" />
              {selectedIds.length} product(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkAction({ updates: { status: "published" } })}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold"
              >
                Publish
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkAction({ updates: { status: "draft" } })}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold"
              >
                Set Draft
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkAction({ updates: { in_stock: true } })}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold"
              >
                Mark In Stock
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkAction({ updates: { in_stock: false } })}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-semibold"
              >
                Out of Stock
              </button>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) handleBulkAction({ addCategoryId: e.target.value });
                  e.target.value = "";
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white text-gray-900 text-xs font-semibold"
              >
                <option value="">+ Add to Category…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2.5 py-1.5 rounded-lg text-xs text-white/70 hover:text-white"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Products grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-white rounded-2xl animate-pulse h-64" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-2xl border border-gray-200">
            <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">No products found</p>
          </div>
        ) : viewMode === "table" ? (
          <>
            {/* Mobile Product Quick-Edit Cards */}
            <div className="md:hidden space-y-3">
              {products.map((p) => {
                const d = inlineDrafts[p.id] ?? {
                  price: String(p.price),
                  sale_price: p.sale_price != null ? String(p.sale_price) : "",
                  stock_quantity: p.stock_quantity != null ? String(p.stock_quantity) : "",
                  status: p.status,
                };
                return (
                  <div
                    key={p.id}
                    className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={() => toggleSelect(p.id)}
                        className="mt-1 w-4 h-4 accent-[#9B1B5A]"
                      />
                      <div className="w-12 h-12 rounded-xl bg-stone-100 overflow-hidden shrink-0">
                        {p.image_url && (
                          <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-[#1A000A] line-clamp-2 leading-snug">
                          {p.name}
                        </p>
                        <p className="text-[11px] font-mono text-gray-400 truncate mt-0.5">
                          {p.sku || p.slug}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleStock(p)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 min-h-[32px] ${
                          p.in_stock ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                        }`}
                      >
                        {p.in_stock ? "In Stock" : "Out"}
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">
                          Price
                        </label>
                        <input
                          type="number"
                          value={d.price}
                          onChange={(e) =>
                            setInlineDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...d, price: e.target.value },
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-xl border border-stone-200 text-xs font-bold min-h-[40px]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">
                          Sale
                        </label>
                        <input
                          type="number"
                          placeholder="—"
                          value={d.sale_price}
                          onChange={(e) =>
                            setInlineDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...d, sale_price: e.target.value },
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-xl border border-stone-200 text-xs min-h-[40px]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">
                          Qty
                        </label>
                        <input
                          type="number"
                          placeholder="∞"
                          value={d.stock_quantity}
                          onChange={(e) =>
                            setInlineDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...d, stock_quantity: e.target.value },
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-xl border border-stone-200 text-xs min-h-[40px]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={d.status}
                        onChange={(e) =>
                          setInlineDrafts((prev) => ({
                            ...prev,
                            [p.id]: { ...d, status: e.target.value },
                          }))
                        }
                        className="px-2.5 py-2 rounded-xl border border-stone-200 text-xs bg-white min-h-[42px]"
                      >
                        <option value="published">Published</option>
                        <option value="draft">Draft</option>
                        <option value="archived">Archived</option>
                      </select>
                      <button
                        type="button"
                        disabled={inlineSavingId === p.id}
                        onClick={() => handleInlineSave(p)}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#1A000A] text-white text-xs font-bold hover:bg-[#9B1B5A] min-h-[42px]"
                      >
                        {inlineSavingId === p.id ? "Saving…" : "Save Row"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="px-3 py-2 rounded-xl bg-stone-100 text-gray-800 hover:bg-stone-200 min-h-[42px] inline-flex items-center gap-1 text-xs font-semibold"
                        title="Full editor"
                      >
                        <Edit2 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
                        className="p-2.5 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 min-h-[42px] min-w-[42px] flex items-center justify-center"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block bg-white rounded-2xl border border-stone-200 overflow-x-auto shadow-sm">
              <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#FAF7F5] border-b border-stone-200 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                  <th className="px-3 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={products.length > 0 && selectedIds.length === products.length}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? products.map((p) => p.id) : [])
                      }
                    />
                  </th>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3 w-28">Price (KES)</th>
                  <th className="px-3 py-3 w-28">Sale (KES)</th>
                  <th className="px-3 py-3 w-24">Qty</th>
                  <th className="px-3 py-3 w-28">Status</th>
                  <th className="px-3 py-3 text-center">Stock</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {products.map((p) => {
                  const d = inlineDrafts[p.id] ?? {
                    price: String(p.price),
                    sale_price: p.sale_price != null ? String(p.sale_price) : "",
                    stock_quantity: p.stock_quantity != null ? String(p.stock_quantity) : "",
                    status: p.status,
                  };
                  return (
                    <tr key={p.id} className="hover:bg-[#FAF7F5]/60">
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(p.id)}
                          onChange={() => toggleSelect(p.id)}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5 min-w-[200px]">
                          <div className="w-10 h-10 rounded-lg bg-stone-100 overflow-hidden shrink-0">
                            {p.image_url && (
                              <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate max-w-[220px]">{p.name}</p>
                            <p className="text-[11px] font-mono text-gray-400">{p.sku || p.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          value={d.price}
                          onChange={(e) =>
                            setInlineDrafts((prev) => ({ ...prev, [p.id]: { ...d, price: e.target.value } }))
                          }
                          className="w-24 px-2 py-1 rounded-lg border border-stone-200 text-xs font-bold"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          placeholder="—"
                          value={d.sale_price}
                          onChange={(e) =>
                            setInlineDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...d, sale_price: e.target.value },
                            }))
                          }
                          className="w-24 px-2 py-1 rounded-lg border border-stone-200 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          placeholder="∞"
                          value={d.stock_quantity}
                          onChange={(e) =>
                            setInlineDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...d, stock_quantity: e.target.value },
                            }))
                          }
                          className="w-20 px-2 py-1 rounded-lg border border-stone-200 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          value={d.status}
                          onChange={(e) =>
                            setInlineDrafts((prev) => ({ ...prev, [p.id]: { ...d, status: e.target.value } }))
                          }
                          className="px-2 py-1 rounded-lg border border-stone-200 text-xs bg-white"
                        >
                          <option value="published">Published</option>
                          <option value="draft">Draft</option>
                          <option value="archived">Archived</option>
                        </select>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => toggleStock(p)}
                          className={`px-2 py-1 rounded-full text-[11px] font-bold ${
                            p.in_stock ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                          }`}
                        >
                          {p.in_stock ? "In Stock" : "Out"}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={inlineSavingId === p.id}
                            onClick={() => handleInlineSave(p)}
                            className="px-2.5 py-1 rounded-lg bg-[#1A000A] text-white text-xs font-bold hover:bg-[#9B1B5A]"
                          >
                            {inlineSavingId === p.id ? "…" : "Save"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="p-1.5 rounded-lg bg-stone-100 text-gray-700 hover:bg-stone-200"
                            title="Full editor"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id)}
                            className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {products.map((product) => (
              <div
                key={product.id}
                className="bg-white rounded-2xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow"
              >
                <div className="aspect-square bg-gray-100 relative">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(product.id)}
                    onChange={() => toggleSelect(product.id)}
                    aria-label={`Select ${product.name}`}
                    className="absolute top-2.5 left-2.5 z-10 w-4 h-4 accent-[#9B1B5A] rounded cursor-pointer"
                  />
                  {product.image_url ? (
                    <img src={product.image_url} alt={product.name} className="w-full h-full object-contain p-1.5 bg-[#FAF7F5]" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="w-12 h-12 text-gray-300" />
                    </div>
                  )}
                  <div className="absolute top-2 right-2 flex gap-1">
                    <button
                      onClick={() => toggleStock(product)}
                      className={`p-1.5 rounded-lg text-xs font-bold ${
                        product.in_stock ? "bg-green-500 text-white" : "bg-red-500 text-white"
                      }`}
                    >
                      {product.in_stock ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  {product.sale_price && (
                    <div className="absolute top-2 left-2 bg-red-500 text-white text-[10px] font-bold px-2 py-1 rounded-lg">
                      SALE
                    </div>
                  )}
                  {product.status === "draft" && (
                    <div className="absolute bottom-2 left-2 bg-yellow-500 text-white text-[10px] font-bold px-2 py-1 rounded-lg">
                      DRAFT
                    </div>
                  )}
                </div>

                <div className="p-4">
                  <h3 className="font-semibold text-gray-900 text-sm mb-1 truncate">{product.name}</h3>
                  <div className="flex items-center gap-2 mb-2">
                    {product.sale_price ? (
                      <>
                        <span className="text-lg font-bold text-red-500">{formatKsh(product.sale_price)}</span>
                        <span className="text-sm text-gray-400 line-through">{formatKsh(product.price)}</span>
                      </>
                    ) : (
                      <span className="text-lg font-bold text-brand">{formatKsh(product.price)}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 mb-3 flex-wrap">
                    {product.sku && (
                      <span className="text-[10px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full font-mono">
                        {product.sku}
                      </span>
                    )}
                    {product.product_categories?.slice(0, 2).map((pc) => (
                      <span key={pc.category_id} className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                        {pc.categories?.name}
                      </span>
                    ))}
                    {product.color_variants?.length > 0 && (
                      <span className="text-[10px] bg-rose-50 text-rose-600 px-2 py-0.5 rounded-full">
                        {product.color_variants.length} colors
                      </span>
                    )}
                    {product.size_variants?.length > 0 && (
                      <span className="text-[10px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">
                        {product.size_variants.length} sizes
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => openEdit(product)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-gray-100 rounded-xl text-xs font-medium text-gray-700 hover:bg-gray-200 transition-colors"
                    >
                      <Edit2 className="w-3 h-3" /> Edit
                    </button>
                    <button
                      onClick={() => handleDelete(product.id)}
                      className="p-2 bg-red-50 rounded-xl text-red-500 hover:bg-red-100 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {(showCreate || editingProduct) && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-gray-200 shrink-0">
              <h2 className="font-display text-lg font-bold text-gray-900">
                {editingProduct ? "Edit Product" : "Add Product"}
              </h2>
              <button onClick={() => { setShowCreate(false); setEditingProduct(null); }} className="p-2 rounded-xl hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-gray-200 px-5 shrink-0 overflow-x-auto">
              {TABS.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === tab.key
                      ? "border-brand text-brand"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* BASIC TAB */}
              {activeTab === "basic" && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Product Name</label>
                    <input type="text" value={form.name} onChange={(e) => {
                      const nextName = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        name: nextName,
                        slug: editingProduct ? prev.slug : generateSlug(nextName),
                        is_personalizable:
                          !editingProduct && isLikelyPersonalizable(nextName, prev.description, prev.tags)
                            ? true
                            : prev.is_personalizable,
                      }));
                    }} className="w-full mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Slug</label>
                    <input type="text" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Description</label>
                    <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={4} className="w-full mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand resize-none" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</label>
                    <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand">
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Categories</label>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {categories.map((cat) => (
                        <label key={cat.id} className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.categoryIds.includes(cat.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setForm({ ...form, categoryIds: [...form.categoryIds, cat.id] });
                              } else {
                                setForm({ ...form, categoryIds: form.categoryIds.filter((id) => id !== cat.id) });
                              }
                            }}
                            className="rounded border-gray-300"
                          />
                          <span className="text-sm text-gray-700">{cat.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Tags</label>
                    <div className="flex gap-2 mt-1">
                      <input type="text" value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }} placeholder="Add tag..." className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand" />
                      <button onClick={addTag} className="px-3 py-2 bg-gray-100 rounded-xl text-sm font-medium hover:bg-gray-200">Add</button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {form.tags.map((tag) => (
                        <span key={tag} className="flex items-center gap-1 text-xs bg-brand/10 text-brand px-2 py-1 rounded-full">
                          {tag}
                          <button onClick={() => removeTag(tag)} className="hover:text-red-500"><X className="w-3 h-3" /></button>
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={form.is_personalizable} onChange={(e) => setForm({ ...form, is_personalizable: e.target.checked })} className="rounded border-gray-300" />
                      <span className="text-sm text-gray-700">Personalizable (custom text/image)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={form.is_coming_soon} onChange={(e) => setForm({ ...form, is_coming_soon: e.target.checked })} className="rounded border-gray-300" />
                      <span className="text-sm text-gray-700">Coming Soon (visible but not purchasable)</span>
                    </label>
                  </div>
                </>
              )}

              {/* PRICING TAB */}
              {activeTab === "pricing" && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Regular Price (KSh)</label>
                    <input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className="w-full mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Sale Price (KSh) — optional</label>
                    <input type="number" value={form.sale_price} onChange={(e) => setForm({ ...form, sale_price: e.target.value ? Number(e.target.value) : "" })} placeholder="Leave empty for no sale" className="w-full mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand" />
                    {salePercent > 0 && (
                      <p className="text-sm text-red-500 mt-1 font-medium">Save {salePercent}% — {formatKsh(form.price - salePriceNum)} off</p>
                    )}
                  </div>
                  <div className="bg-gray-50 rounded-xl p-4">
                    <p className="text-sm text-gray-500 mb-1">Preview</p>
                    <div className="flex items-center gap-3">
                      {form.sale_price ? (
                        <>
                          <span className="text-2xl font-bold text-red-500">{formatKsh(salePriceNum)}</span>
                          <span className="text-lg text-gray-400 line-through">{formatKsh(form.price)}</span>
                          <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-bold">-{salePercent}%</span>
                        </>
                      ) : (
                        <span className="text-2xl font-bold text-brand">{formatKsh(form.price)}</span>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* MEDIA TAB */}
              {activeTab === "media" && (
                <ImageUploader
                  primaryUrl={form.image_url}
                  extraUrls={form.images}
                  onChange={(primary, extras) => {
                    setForm((prev) => ({ ...prev, image_url: primary, images: extras }));
                    if (primary && form.color_variants.length === 0) {
                      void runAutoDetectColors(primary);
                    }
                  }}
                />
              )}

              {/* INVENTORY TAB */}
              {activeTab === "inventory" && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">SKU (Stock Keeping Unit)</label>
                    <input type="text" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="e.g. TG-Birthday-001" className="w-full mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Stock Quantity</label>
                    <input type="number" value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value ? Number(e.target.value) : "" })} placeholder="Leave empty for unlimited" className="w-full mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand" />
                    <p className="text-xs text-gray-400 mt-1">Set to 0 to auto-disable &quot;In Stock&quot;</p>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Weight (kg) — for delivery</label>
                    <input type="number" step="0.1" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value ? Number(e.target.value) : "" })} placeholder="e.g. 0.5" className="w-full mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand" />
                  </div>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={form.in_stock} onChange={(e) => setForm({ ...form, in_stock: e.target.checked })} className="rounded border-gray-300" />
                      <span className="text-sm text-gray-700">In Stock</span>
                    </label>
                  </div>
                </>
              )}

              {/* VARIANTS TAB */}
              {activeTab === "variants" && (
                <>
                  {/* Color Variants */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Color Variants (Auto-detect or 1-tap select)
                      </label>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => runAutoDetectColors()}
                          disabled={detectingColors}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9B1B5A]/10 text-[#9B1B5A] text-xs font-bold hover:bg-[#9B1B5A]/15 disabled:opacity-50 transition-colors"
                        >
                          {detectingColors ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          {detectingColors ? "Detecting…" : "Auto-Detect from Photo & Title"}
                        </button>
                        <button type="button" onClick={addColorVariant} className="flex items-center gap-1 text-xs text-brand font-medium hover:underline">
                          <Plus className="w-3 h-3" /> Custom
                        </button>
                      </div>
                    </div>

                    {autoColorNote && (
                      <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                        {autoColorNote}
                      </p>
                    )}

                    {/* 1-tap visual color palette */}
                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3">
                      <p className="text-[11px] font-semibold text-gray-500 mb-2">
                        Tap colors to add/remove automatically (no manual typing needed):
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {ADMIN_COLOR_PALETTE.map((preset) => {
                          const selected = form.color_variants.some(
                            (cv) => cv.name.trim().toLowerCase() === preset.name.toLowerCase()
                          );
                          return (
                            <button
                              key={preset.name}
                              type="button"
                              onClick={() => togglePaletteColor(preset.name)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                                selected
                                  ? "border-[#9B1B5A] bg-[#9B1B5A]/10 text-[#9B1B5A] shadow-xs"
                                  : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                              }`}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: preset.hex }}
                              />
                              <span>{preset.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {form.color_variants.length === 0 ? (
                      <p className="text-xs text-gray-400 bg-gray-50 p-3 rounded-xl">No color variants selected yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {form.color_variants.map((cv, idx) => (
                          <div key={idx} className="flex gap-2 items-center bg-gray-50 p-2.5 rounded-xl">
                            <span
                              className="w-6 h-6 rounded-full border border-black/15 shrink-0"
                              style={{ background: resolveColorCss(cv.name) }}
                              title={cv.name}
                            />
                            <input type="text" value={cv.name} onChange={(e) => updateColorVariant(idx, "name", e.target.value)} placeholder="Color name" className="w-32 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-brand" />
                            <input type="url" value={cv.image || ""} onChange={(e) => updateColorVariant(idx, "image", e.target.value || null)} placeholder="Variant image URL (optional)" className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-brand" />
                            <input type="number" value={cv.priceOverride ?? ""} onChange={(e) => updateColorVariant(idx, "priceOverride", e.target.value ? Number(e.target.value) : null)} placeholder="Price" className="w-24 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-brand" />
                            <button type="button" onClick={() => removeColorVariant(idx)} className="p-2 text-red-400 hover:text-red-600"><X className="w-4 h-4" /></button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Size Variants */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Size Variants</label>
                      <button onClick={addSizeVariant} className="flex items-center gap-1 text-xs text-brand font-medium hover:underline">
                        <Plus className="w-3 h-3" /> Add Size
                      </button>
                    </div>
                    {form.size_variants.length === 0 ? (
                      <p className="text-xs text-gray-400 bg-gray-50 p-3 rounded-xl">No size variants. Add one if this product comes in different sizes.</p>
                    ) : (
                      <div className="space-y-2">
                        {form.size_variants.map((sv, idx) => (
                          <div key={idx} className="flex gap-2 items-start bg-gray-50 p-3 rounded-xl">
                            <input type="text" value={sv.name} onChange={(e) => updateSizeVariant(idx, "name", e.target.value)} placeholder="Size name (e.g. S, M, L)" className="w-28 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-brand" />
                            <input type="number" value={sv.priceOverride ?? ""} onChange={(e) => updateSizeVariant(idx, "priceOverride", e.target.value ? Number(e.target.value) : null)} placeholder="Price override" className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-brand" />
                            <button onClick={() => removeSizeVariant(idx)} className="p-2 text-red-400 hover:text-red-600"><X className="w-4 h-4" /></button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* SPECS TAB */}
              {activeTab === "specs" && (
                <>
                  {!editingProduct ? (
                    <p className="text-sm text-gray-500 bg-gray-50 p-4 rounded-xl">
                      Save the product first, then add specs (volume, ABV, material…).
                    </p>
                  ) : (
                    <>
                      <p className="text-xs text-gray-400">
                        Attribute chips shown on product cards — e.g. 🍾 750ml, 💪 40% ABV, ⏳ 12 Years
                      </p>
                      {specs.length === 0 && (
                        <p className="text-xs text-gray-400 bg-gray-50 p-3 rounded-xl">No specs yet.</p>
                      )}
                      <div className="space-y-2">
                        {specs.map((spec, idx) => (
                          <div key={idx} className="flex gap-2 items-center bg-gray-50 p-2.5 rounded-xl">
                            <input type="text" value={spec.icon} onChange={(e) => updateSpec(idx, "icon", e.target.value)} placeholder="🍾" maxLength={2}
                              className="w-12 px-2 py-2 bg-white border border-gray-200 rounded-lg text-sm text-center focus:outline-none focus:border-brand" />
                            <input type="text" value={spec.spec_key} onChange={(e) => updateSpec(idx, "spec_key", e.target.value)} placeholder="key (volume)"
                              className="w-28 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-brand" />
                            <input type="text" value={spec.spec_value} onChange={(e) => updateSpec(idx, "spec_value", e.target.value)} placeholder="value (750ml)"
                              className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-brand" />
                            <button onClick={() => removeSpec(idx)} className="p-2 text-red-400 hover:text-red-600"><X className="w-4 h-4" /></button>
                          </div>
                        ))}
                      </div>
                      <button
                        onClick={() => setSpecs([...specs, { spec_key: "", spec_value: "", icon: "" }])}
                        className="flex items-center gap-1 text-xs text-brand font-medium hover:underline"
                      >
                        <Plus className="w-3 h-3" /> Add Spec
                      </button>
                      <div className="flex items-center justify-between pt-2">
                        <span className="text-xs text-green-600">{specsSavedAt && `Saved at ${specsSavedAt}`}</span>
                        <button
                          onClick={saveSpecs}
                          disabled={specsSaving}
                          className="flex items-center gap-2 px-5 py-2.5 bg-brand text-white rounded-xl text-sm font-semibold hover:bg-brand-deep disabled:opacity-50"
                        >
                          {specsSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                          Save Specs
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}

              {/* SEO TAB */}
              {activeTab === "seo" && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">SEO Title</label>
                    <input type="text" value={form.seo_title} onChange={(e) => setForm({ ...form, seo_title: e.target.value })} placeholder="Page title for Google (leave empty to use product name)" className="w-full mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand" />
                    <p className="text-xs text-gray-400 mt-1">{(form.seo_title || form.name).length}/200 characters</p>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Meta Description</label>
                    <textarea value={form.seo_description} onChange={(e) => setForm({ ...form, seo_description: e.target.value })} rows={3} placeholder="Description shown in Google search results" className="w-full mt-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand resize-none" />
                    <p className="text-xs text-gray-400 mt-1">{(form.seo_description || form.description || "").length}/300 characters</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-4">
                    <p className="text-xs font-semibold text-gray-500 mb-2">Google Preview</p>
                    <p className="text-blue-700 text-sm font-medium truncate">{form.seo_title || form.name || "Product Title"}</p>
                    <p className="text-green-700 text-xs truncate">touchgiftshop.co.ke/products/{form.slug || "product-slug"}</p>
                    <p className="text-gray-500 text-xs mt-1 line-clamp-2">{form.seo_description || form.description || "Product description will appear here..."}</p>
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between p-5 border-t border-gray-200 shrink-0">
              <div className="text-sm text-gray-400">
                {form.sale_price && <span className="text-red-500 font-medium">Sale active</span>}
              </div>
              <button
                onClick={handleSave}
                disabled={saving || !form.name || !form.price}
                className="flex items-center gap-2 px-6 py-3 bg-[#9B1B5A] text-white rounded-xl font-semibold text-sm hover:bg-[#7A1345] transition-colors disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {editingProduct ? "Save Changes" : "Create Product"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCsvImport && (
        <BulkCsvImportModal
          onClose={() => setShowCsvImport(false)}
          onImported={() => fetchProducts()}
        />
      )}
    </AdminShell>
  );
}
