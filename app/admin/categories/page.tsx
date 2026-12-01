"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import {
  Plus,
  Eye,
  EyeOff,
  Trash2,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  kind: "practical" | "narrative";
  badge: string | null;
  is_hidden: boolean;
  display_order: number;
  count: number;
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newKind, setNewKind] = useState<"practical" | "narrative">("practical");
  const [newBadge, setNewBadge] = useState("");

  const notify = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/categories");
      const data = await res.json();
      setCategories(data.categories ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          slug: newSlug.trim() || undefined,
          kind: newKind,
          badge: newBadge.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "Could not create category");
      } else {
        setNewName("");
        setNewSlug("");
        setNewBadge("");
        notify("ok", `Created category "${data.category.name}"`);
        fetchCategories();
      }
    } finally {
      setCreating(false);
    }
  };

  const handlePatch = async (cat: AdminCategory, partial?: Partial<AdminCategory>) => {
    setSavingId(cat.id);
    const payload = {
      id: cat.id,
      name: partial?.name ?? cat.name,
      slug: partial?.slug ?? cat.slug,
      kind: partial?.kind ?? cat.kind,
      badge: partial?.badge !== undefined ? partial.badge : cat.badge,
      is_hidden: partial?.is_hidden !== undefined ? partial.is_hidden : cat.is_hidden,
      display_order: partial?.display_order ?? cat.display_order,
    };

    try {
      const res = await fetch("/api/admin/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "Update failed");
      } else {
        setCategories((prev) =>
          prev.map((c) => (c.id === cat.id ? { ...c, ...data.category } : c))
        );
        notify("ok", `Saved "${data.category.name}"`);
      }
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (cat: AdminCategory) => {
    const force = cat.count > 0;
    const msg = force
      ? `"${cat.name}" currently has ${cat.count} product(s). Unlink them & permanently delete this category? (Tip: hiding is safer.)`
      : `Delete empty category "${cat.name}"?`;
    if (!confirm(msg)) return;

    const res = await fetch(`/api/admin/categories?id=${cat.id}${force ? "&force=true" : ""}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Delete failed");
    } else {
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      notify("ok", `Deleted "${cat.name}"`);
    }
  };

  return (
    <AdminShell
      title="Categories & Shelf Manager"
      subtitle="Add categories, customize shelf badges, reorder display priority, or hide legacy slugs live"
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

      {/* Quick Create Bar */}
      <form
        onSubmit={handleCreate}
        className="bg-white rounded-2xl border border-stone-200 p-4 mb-6 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end shadow-sm"
      >
        <div className="sm:col-span-4">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Category Name *</label>
          <input
            type="text"
            required
            placeholder="e.g. Fresh Flowers"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Slug (optional)</label>
          <input
            type="text"
            placeholder="auto-from-name"
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-mono"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Shelf Badge</label>
          <input
            type="text"
            placeholder="e.g. New 🍎"
            value={newBadge}
            onChange={(e) => setNewBadge(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
          />
        </div>
        <div className="sm:col-span-1">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Kind</label>
          <select
            value={newKind}
            onChange={(e) => setNewKind(e.target.value as "practical" | "narrative")}
            className="w-full px-2 py-2 rounded-xl border border-stone-200 text-xs bg-white"
          >
            <option value="practical">Practical</option>
            <option value="narrative">Occasion</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={creating}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold hover:bg-[#7A1345] min-h-[38px] disabled:opacity-60"
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Create
          </button>
        </div>
      </form>

      {/* Mobile Category Cards */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-gray-400 text-sm">
            Loading categories…
          </div>
        ) : (
          categories.map((cat) => (
            <div
              key={cat.id}
              className={`bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3 ${
                cat.is_hidden ? "opacity-75 bg-stone-50" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono text-xs text-gray-500 truncate">{cat.slug}</span>
                  <Link
                    href={`/shop?category=${cat.slug}`}
                    target="_blank"
                    className="text-gray-400 hover:text-[#9B1B5A]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => handlePatch(cat, { is_hidden: !cat.is_hidden })}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold min-h-[34px] ${
                    cat.is_hidden
                      ? "bg-stone-200 text-gray-600"
                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  }`}
                >
                  {cat.is_hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {cat.is_hidden ? "Hidden" : "Visible"}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                    Name
                  </label>
                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCategories((prev) =>
                        prev.map((c) => (c.id === cat.id ? { ...c, name: val } : c))
                      );
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-semibold text-[#1A000A] min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                    Order
                  </label>
                  <input
                    type="number"
                    value={cat.display_order}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setCategories((prev) =>
                        prev.map((c) => (c.id === cat.id ? { ...c, display_order: val } : c))
                      );
                    }}
                    className="w-full px-2 py-2 rounded-xl border border-stone-200 text-sm text-center min-h-[42px]"
                  />
                </div>
              </div>

              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                    Badge ({cat.count} products)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. New"
                    value={cat.badge ?? ""}
                    onChange={(e) => {
                      const val = e.target.value || null;
                      setCategories((prev) =>
                        prev.map((c) => (c.id === cat.id ? { ...c, badge: val } : c))
                      );
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs min-h-[42px]"
                  />
                </div>
                <button
                  type="button"
                  disabled={savingId === cat.id}
                  onClick={() => handlePatch(cat)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A000A] text-white text-xs font-bold hover:bg-[#9B1B5A] min-h-[42px]"
                >
                  {savingId === cat.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(cat)}
                  className="p-2.5 rounded-xl border border-stone-200 text-gray-500 hover:text-red-600 hover:bg-red-50 min-h-[42px] min-w-[42px] flex items-center justify-center"
                  title="Delete category"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Categories Table */}
      <div className="hidden md:block bg-white rounded-2xl border border-stone-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#FAF7F5] border-b border-stone-200 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Category Name</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Badge</th>
              <th className="px-4 py-3 text-center">Products</th>
              <th className="px-4 py-3 text-center">Nav Visibility</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-gray-400">
                  Loading categories…
                </td>
              </tr>
            ) : (
              categories.map((cat) => (
                <tr key={cat.id} className={cat.is_hidden ? "bg-stone-50/70 opacity-75" : "hover:bg-[#FAF7F5]/60"}>
                  <td className="px-4 py-3 w-20">
                    <input
                      type="number"
                      value={cat.display_order}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setCategories((prev) =>
                          prev.map((c) => (c.id === cat.id ? { ...c, display_order: val } : c))
                        );
                      }}
                      className="w-16 px-2 py-1 rounded-lg border border-stone-200 text-xs text-center"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="text"
                      value={cat.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCategories((prev) =>
                          prev.map((c) => (c.id === cat.id ? { ...c, name: val } : c))
                        );
                      }}
                      className="w-full min-w-[150px] px-2.5 py-1.5 rounded-lg border border-stone-200 text-sm font-semibold text-[#1A000A]"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs text-gray-600">{cat.slug}</span>
                      <Link
                        href={`/shop?category=${cat.slug}`}
                        target="_blank"
                        className="text-gray-400 hover:text-[#9B1B5A]"
                        title="Open in shop"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </td>
                  <td className="px-4 py-3 w-32">
                    <input
                      type="text"
                      placeholder="none"
                      value={cat.badge ?? ""}
                      onChange={(e) => {
                        const val = e.target.value || null;
                        setCategories((prev) =>
                          prev.map((c) => (c.id === cat.id ? { ...c, badge: val } : c))
                        );
                      }}
                      className="w-28 px-2.5 py-1 rounded-lg border border-stone-200 text-xs"
                    />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Link
                      href={`/admin/products?category=${cat.slug}`}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-stone-100 hover:bg-[#9B1B5A]/10 text-xs font-bold text-gray-800"
                    >
                      {cat.count}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => handlePatch(cat, { is_hidden: !cat.is_hidden })}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                        cat.is_hidden
                          ? "bg-stone-200 text-gray-600"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      {cat.is_hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      {cat.is_hidden ? "Hidden" : "Visible"}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={savingId === cat.id}
                        onClick={() => handlePatch(cat)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1A000A] text-white text-xs font-semibold hover:bg-[#9B1B5A]"
                        title="Save row"
                      >
                        {savingId === cat.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cat)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50"
                        title="Delete category"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
