"use client";

import { useState, useEffect, useCallback } from "react";
import AdminShell from "@/components/admin/AdminShell";
import { formatKsh } from "@/lib/utils";
import {
  Search,
  CheckCircle2,
  XCircle,
  Send,
  ExternalLink,
  Loader2,
  Building2,
  Phone,
  Mail,
} from "lucide-react";

type QuoteStatus = "pending" | "quoted" | "accepted" | "declined";

interface CorporateQuote {
  id: string;
  reference: string | null;
  company_name: string;
  email: string;
  phone: string | null;
  product_name: string;
  quantity: number;
  unit_price: number | null;
  total_estimate: number | null;
  quoted_amount: number | null;
  moq_tier: string | null;
  assignee: string | null;
  notes: string | null;
  internal_notes: string | null;
  design_preview_url: string | null;
  status: QuoteStatus;
  created_at: string;
  valid_until: string | null;
}

const STATUS_BADGES: Record<QuoteStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  quoted: "bg-blue-100 text-blue-800",
  accepted: "bg-emerald-100 text-emerald-800",
  declined: "bg-red-100 text-red-700",
};

export default function AdminQuotesPage() {
  const [quotes, setQuotes] = useState<CorporateQuote[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { quoted_amount: string; assignee: string; internal_notes: string; moq_tier: string }>
  >({});

  const fetchQuotes = useCallback(async () => {
    setLoading(true);
    const sp = new URLSearchParams();
    sp.set("status", statusFilter);
    if (search.trim()) sp.set("q", search.trim());
    try {
      const res = await fetch(`/api/corporate/quotes?${sp}`);
      const data = await res.json();
      const rows: CorporateQuote[] = data.quotes ?? [];
      setQuotes(rows);
      setTotal(data.total ?? 0);
      const nextDrafts: typeof drafts = {};
      for (const q of rows) {
        nextDrafts[q.id] = {
          quoted_amount: q.quoted_amount != null ? String(q.quoted_amount) : q.total_estimate != null ? String(q.total_estimate) : "",
          assignee: q.assignee || "",
          internal_notes: q.internal_notes || "",
          moq_tier: q.moq_tier || "",
        };
      }
      setDrafts(nextDrafts);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    fetchQuotes();
  }, [fetchQuotes]);

  const updateQuote = async (id: string, nextStatus?: QuoteStatus) => {
    setBusyId(id);
    const d = drafts[id];
    const body: Record<string, unknown> = {
      id,
      assignee: d?.assignee || null,
      internal_notes: d?.internal_notes || null,
      moq_tier: d?.moq_tier || null,
    };
    if (d?.quoted_amount) {
      body.quoted_amount = Number(d.quoted_amount);
    }
    if (nextStatus) {
      body.status = nextStatus;
    }

    try {
      const res = await fetch("/api/corporate/quotes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Update failed");
      } else {
        setQuotes((prev) => prev.map((q) => (q.id === id ? data.quote : q)));
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell
      title="Corporate Quotes & Custom Proofs"
      subtitle={`${total} quote request(s) — set custom bulk pricing, inspect customizer artwork & approve requests`}
    >
      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {["all", "pending", "quoted", "accepted", "declined"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold capitalize border transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                statusFilter === s
                  ? "bg-[#9B1B5A] text-white border-[#9B1B5A]"
                  : "bg-white text-gray-600 border-stone-200 hover:bg-stone-50"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search company, ref, email, item…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-gray-400 text-sm">
          Loading quote queue…
        </div>
      ) : quotes.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-gray-400 text-sm">
          No quote requests matching this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {quotes.map((q) => {
            const d = drafts[q.id] ?? {
              quoted_amount: "",
              assignee: "",
              internal_notes: "",
              moq_tier: "",
            };
            return (
              <div
                key={q.id}
                className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-5"
              >
                {/* Left Info */}
                <div className="lg:col-span-5 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${STATUS_BADGES[q.status]}`}>
                      {q.status}
                    </span>
                    {q.reference && (
                      <span className="font-mono text-xs font-bold text-[#9B1B5A] bg-[#9B1B5A]/10 px-2 py-0.5 rounded">
                        {q.reference}
                      </span>
                    )}
                    <span className="text-xs text-gray-400">
                      {new Date(q.created_at).toLocaleDateString("en-KE")}
                    </span>
                  </div>

                  <h3 className="font-display font-bold text-lg text-[#1A000A] flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#9B1B5A]" />
                    {q.company_name}
                  </h3>

                  <p className="text-sm font-semibold text-gray-800">
                    {q.quantity} × {q.product_name}
                    {q.total_estimate != null && (
                      <span className="text-gray-500 font-normal ml-2">
                        (Est. {formatKsh(q.total_estimate)})
                      </span>
                    )}
                  </p>

                  <div className="flex flex-wrap gap-3 text-xs text-gray-600 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-gray-400" />
                      {q.email}
                    </span>
                    {q.phone && (
                      <a
                        href={`https://wa.me/${q.phone.replace(/[^0-9]/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {q.phone}
                      </a>
                    )}
                  </div>

                  {q.notes && (
                    <p className="text-xs bg-[#FAF7F5] border border-stone-200 rounded-xl p-2.5 text-gray-700">
                      “{q.notes}”
                    </p>
                  )}

                  {q.design_preview_url && (
                    <a
                      href={q.design_preview_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9B1B5A] hover:underline"
                    >
                      Inspect Custom Branding Proof <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                {/* Right Ops Form & Approval Transitions */}
                <div className="lg:col-span-7 bg-[#FAF7F5] rounded-xl border border-stone-200 p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 mb-1">
                        Quoted Total (KES)
                      </label>
                      <input
                        type="number"
                        value={d.quoted_amount}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [q.id]: { ...d, quoted_amount: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 mb-1">
                        MOQ / Tier Note
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 50+ units tier"
                        value={d.moq_tier}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [q.id]: { ...d, moq_tier: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 mb-1">
                        Ops Owner
                      </label>
                      <input
                        type="text"
                        placeholder="Assignee name"
                        value={d.assignee}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [q.id]: { ...d, assignee: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1">
                      Internal Ops Notes
                    </label>
                    <input
                      type="text"
                      placeholder="Supplier lead time, branding specs, invoice status…"
                      value={d.internal_notes}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [q.id]: { ...d, internal_notes: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyId === q.id}
                      onClick={() => updateQuote(q.id)}
                      className="px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-gray-700 hover:bg-stone-50 min-h-[40px]"
                    >
                      Save Notes
                    </button>

                    {q.status === "pending" && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === q.id}
                          onClick={() => updateQuote(q.id, "quoted")}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold hover:bg-[#7A1345] min-h-[40px]"
                        >
                          {busyId === q.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                          Approve & Mark Quoted
                        </button>
                        <button
                          type="button"
                          disabled={busyId === q.id}
                          onClick={() => updateQuote(q.id, "declined")}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 min-h-[40px]"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Decline
                        </button>
                      </>
                    )}

                    {q.status === "quoted" && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === q.id}
                          onClick={() => updateQuote(q.id, "accepted")}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 min-h-[40px]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Accepted
                        </button>
                        <button
                          type="button"
                          disabled={busyId === q.id}
                          onClick={() => updateQuote(q.id, "declined")}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 min-h-[40px]"
                        >
                          Decline
                        </button>
                      </>
                    )}

                    {q.status === "declined" && (
                      <button
                        type="button"
                        disabled={busyId === q.id}
                        onClick={() => updateQuote(q.id, "pending")}
                        className="px-3.5 py-2 rounded-xl bg-amber-100 text-amber-800 text-xs font-bold min-h-[40px]"
                      >
                        Reopen to Pending
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AdminShell>
  );
}
