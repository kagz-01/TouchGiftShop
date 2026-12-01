"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { formatKsh } from "@/lib/utils";
import {
  CreditCard,
  Users,
  Building2,
  Inbox,
  Plus,
  CheckCircle2,
  XCircle,
  Loader2,
  ExternalLink,
} from "lucide-react";

type ProgramTab = "gift_cards" | "pools" | "corporate" | "inquiries";

interface GiftCardRow {
  id: string;
  code: string;
  initial_amount: number;
  balance: number;
  recipient_name: string | null;
  recipient_phone: string | null;
  status: string;
  is_redeemed: boolean;
  created_at: string;
}

interface PoolRow {
  id: string;
  slug: string;
  title: string;
  status: string;
  recipient_name: string;
  occasion: string;
  target_amount: number;
  current_balance: number;
  deadline: string;
}

interface CorporateAccountRow {
  id: string;
  company_name: string;
  company_email: string | null;
  company_phone: string | null;
  industry: string | null;
  credit_limit: number;
  credit_used: number;
  is_verified: boolean;
}

interface InquiryRow {
  id: string;
  ref_code: string;
  company_name: string;
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  gift_description: string | null;
  budget: string | null;
  recipient_count: number;
  status: string;
  created_at: string;
}

export default function AdminProgramsPage() {
  const [tab, setTab] = useState<ProgramTab>("gift_cards");
  const [giftCards, setGiftCards] = useState<GiftCardRow[]>([]);
  const [pools, setPools] = useState<PoolRow[]>([]);
  const [accounts, setAccounts] = useState<CorporateAccountRow[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [issuing, setIssuing] = useState(false);

  const [cardAmount, setCardAmount] = useState(2500);
  const [cardRecipient, setCardRecipient] = useState("");
  const [cardPhone, setCardPhone] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/programs");
      const d = await res.json();
      setGiftCards(d.giftCards ?? []);
      setPools(d.pools ?? []);
      setAccounts(d.corporateAccounts ?? []);
      setInquiries(d.inquiries ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleIssueCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setIssuing(true);
    try {
      const res = await fetch("/api/admin/programs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_gift_card",
          amount: Number(cardAmount),
          recipient_name: cardRecipient || undefined,
          recipient_phone: cardPhone || undefined,
        }),
      });
      if (res.ok) {
        setCardRecipient("");
        setCardPhone("");
        loadData();
      }
    } finally {
      setIssuing(false);
    }
  };

  const runPatch = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/admin/programs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) loadData();
  };

  return (
    <AdminShell
      title="Gift Cards, Group Pools & B2B Control"
      subtitle="Issue gift cards, supervise collaborative gift pools, verify corporate accounts & manage inquiries"
    >
      {/* Tabs */}
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1.5 -mx-1 px-1">
        {[
          { id: "gift_cards" as ProgramTab, label: `Gift Cards (${giftCards.length})`, icon: <CreditCard className="w-4 h-4 shrink-0" /> },
          { id: "pools" as ProgramTab, label: `Group Pools (${pools.length})`, icon: <Users className="w-4 h-4 shrink-0" /> },
          { id: "corporate" as ProgramTab, label: `Corporate (${accounts.length})`, icon: <Building2 className="w-4 h-4 shrink-0" /> },
          { id: "inquiries" as ProgramTab, label: `Inquiries (${inquiries.length})`, icon: <Inbox className="w-4 h-4 shrink-0" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors min-h-[44px] whitespace-nowrap shrink-0 ${
              tab === t.id
                ? "bg-[#1A000A] text-white border-[#1A000A]"
                : "bg-white text-gray-700 border-stone-200 hover:bg-stone-50"
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-sm text-gray-400">
          Loading platform programs…
        </div>
      ) : (
        <>
          {/* GIFT CARDS */}
          {tab === "gift_cards" && (
            <div className="space-y-5">
              <form
                onSubmit={handleIssueCard}
                className="bg-white rounded-2xl border border-stone-200 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
              >
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Amount (KES)</label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={cardAmount}
                    onChange={(e) => setCardAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-bold"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Recipient Name (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Amina"
                    value={cardRecipient}
                    onChange={(e) => setCardRecipient(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Phone (Optional)</label>
                  <input
                    type="text"
                    placeholder="07..."
                    value={cardPhone}
                    onChange={(e) => setCardPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={issuing}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold hover:bg-[#7A1345]"
                  >
                    {issuing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    Issue Card
                  </button>
                </div>
              </form>

              {/* Mobile Gift Cards List */}
              <div className="md:hidden space-y-3">
                {giftCards.map((c) => (
                  <div
                    key={c.id}
                    className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-sm text-[#9B1B5A]">{c.code}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          c.status === "active"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-stone-200 text-gray-600"
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">
                      {c.recipient_name || "Unassigned"}{" "}
                      {c.recipient_phone ? `· ${c.recipient_phone}` : ""}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs font-bold text-[#1A000A]">
                        {formatKsh(c.balance)} / {formatKsh(c.initial_amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          runPatch({
                            action: "toggle_gift_card",
                            id: c.id,
                            status: c.status === "active" ? "disabled" : "active",
                          })
                        }
                        className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold min-h-[40px]"
                      >
                        {c.status === "active" ? "Disable" : "Activate"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block bg-white rounded-2xl border border-stone-200 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#FAF7F5] border-b border-stone-200 text-left font-bold uppercase text-gray-500">
                      <th className="py-3 px-4">Code</th>
                      <th className="py-3 px-4">Recipient</th>
                      <th className="py-3 px-4">Balance / Initial</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {giftCards.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 px-4 font-mono font-bold text-[#9B1B5A]">{c.code}</td>
                        <td className="py-3 px-4">
                          {c.recipient_name || "Unassigned"} {c.recipient_phone ? `· ${c.recipient_phone}` : ""}
                        </td>
                        <td className="py-3 px-4 font-semibold">
                          {formatKsh(c.balance)} / {formatKsh(c.initial_amount)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold uppercase ${
                              c.status === "active"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-stone-200 text-gray-600"
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              runPatch({
                                action: "toggle_gift_card",
                                id: c.id,
                                status: c.status === "active" ? "disabled" : "active",
                              })
                            }
                            className="px-3 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 font-semibold"
                          >
                            {c.status === "active" ? "Disable" : "Activate"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* GROUP POOLS */}
          {tab === "pools" && (
            <>
              <div className="md:hidden space-y-3">
                {pools.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/pool/${p.slug}`}
                        target="_blank"
                        className="font-bold text-sm text-[#1A000A] hover:text-[#9B1B5A] inline-flex items-center gap-1"
                      >
                        {p.title} <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </Link>
                      <span className="px-2 py-0.5 rounded-full bg-stone-100 text-[10px] font-bold uppercase shrink-0">
                        {p.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">
                      {p.recipient_name} ({p.occasion})
                    </p>
                    <p className="text-xs font-bold text-[#9B1B5A]">
                      {formatKsh(p.current_balance)} / {formatKsh(p.target_amount)}
                    </p>
                    {p.status === "active" && (
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => runPatch({ action: "pool_status", id: p.id, status: "completed" })}
                          className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold min-h-[42px]"
                        >
                          Complete
                        </button>
                        <button
                          type="button"
                          onClick={() => runPatch({ action: "pool_status", id: p.id, status: "cancelled" })}
                          className="flex-1 py-2 px-3 rounded-xl bg-red-50 text-red-700 text-xs font-bold min-h-[42px]"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="hidden md:block bg-white rounded-2xl border border-stone-200 overflow-x-auto">
                <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#FAF7F5] border-b border-stone-200 text-left font-bold uppercase text-gray-500">
                    <th className="py-3 px-4">Pool Title</th>
                    <th className="py-3 px-4">Recipient</th>
                    <th className="py-3 px-4">Collected / Target</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {pools.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-bold text-gray-900">
                        <Link href={`/pool/${p.slug}`} target="_blank" className="hover:text-[#9B1B5A] inline-flex items-center gap-1">
                          {p.title} <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                      <td className="py-3 px-4">{p.recipient_name} ({p.occasion})</td>
                      <td className="py-3 px-4 font-semibold">
                        {formatKsh(p.current_balance)} / {formatKsh(p.target_amount)}
                      </td>
                      <td className="py-3 px-4 uppercase font-bold">{p.status}</td>
                      <td className="py-3 px-4 text-right space-x-1">
                        {p.status === "active" && (
                          <>
                            <button
                              type="button"
                              onClick={() => runPatch({ action: "pool_status", id: p.id, status: "completed" })}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                            >
                              Complete
                            </button>
                            <button
                              type="button"
                              onClick={() => runPatch({ action: "pool_status", id: p.id, status: "cancelled" })}
                              className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 font-bold"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}

          {/* CORPORATE ACCOUNTS */}
          {tab === "corporate" && (
            <>
              <div className="md:hidden space-y-3">
                {accounts.map((a) => (
                  <div
                    key={a.id}
                    className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#1A000A] truncate">{a.company_name}</p>
                        <p className="text-xs text-gray-500 truncate">
                          {a.company_email} {a.company_phone ? `· ${a.company_phone}` : ""}
                        </p>
                      </div>
                      {a.is_verified ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-bold shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 text-xs font-bold shrink-0">
                          <XCircle className="w-3.5 h-3.5" /> Pending
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-gray-700">
                      Credit Limit: {formatKsh(a.credit_limit)} (used {formatKsh(a.credit_used)})
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        runPatch({
                          action: "verify_corporate",
                          id: a.id,
                          is_verified: !a.is_verified,
                        })
                      }
                      className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold min-h-[42px] ${
                        a.is_verified ? "bg-stone-100 text-gray-700" : "bg-[#9B1B5A] text-white"
                      }`}
                    >
                      {a.is_verified ? "Revoke Verification" : "Approve Account"}
                    </button>
                  </div>
                ))}
              </div>

              <div className="hidden md:block bg-white rounded-2xl border border-stone-200 overflow-x-auto">
                <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#FAF7F5] border-b border-stone-200 text-left font-bold uppercase text-gray-500">
                    <th className="py-3 px-4">Company</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Credit Limit</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Approval</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {accounts.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 px-4 font-bold text-[#1A000A]">{a.company_name}</td>
                      <td className="py-3 px-4 text-gray-600">
                        {a.company_email} {a.company_phone ? `· ${a.company_phone}` : ""}
                      </td>
                      <td className="py-3 px-4 font-semibold">
                        {formatKsh(a.credit_limit)} (used {formatKsh(a.credit_used)})
                      </td>
                      <td className="py-3 px-4">
                        {a.is_verified ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                            <XCircle className="w-3.5 h-3.5" /> Pending
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            runPatch({
                              action: "verify_corporate",
                              id: a.id,
                              is_verified: !a.is_verified,
                            })
                          }
                          className={`px-3 py-1 rounded-lg font-bold ${
                            a.is_verified
                              ? "bg-stone-100 text-gray-700"
                              : "bg-[#9B1B5A] text-white"
                          }`}
                        >
                          {a.is_verified ? "Revoke Verification" : "Approve Account"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}

          {/* CORPORATE BULK INQUIRIES */}
          {tab === "inquiries" && (
            <div className="space-y-3">
              {inquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <p className="font-mono font-bold text-[#9B1B5A]">{inq.ref_code}</p>
                    <p className="text-sm font-bold text-[#1A000A]">
                      {inq.company_name} — {inq.contact_name}
                    </p>
                    <p className="text-gray-600">
                      {inq.contact_email} · {inq.contact_phone} · {inq.recipient_count} recipient(s) · Budget:{" "}
                      {inq.budget || "N/A"}
                    </p>
                    {inq.gift_description && <p className="text-gray-700 mt-1">{inq.gift_description}</p>}
                  </div>
                  <select
                    value={inq.status}
                    onChange={(e) =>
                      runPatch({ action: "inquiry_status", id: inq.id, status: e.target.value })
                    }
                    className="px-3 py-2 rounded-xl border border-stone-200 font-bold bg-[#FAF7F5]"
                  >
                    {["new", "in_progress", "quoted", "confirmed", "completed", "cancelled"].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              {inquiries.length === 0 && (
                <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-sm text-gray-400">
                  No corporate bulk inquiries yet.
                </div>
              )}
            </div>
          )}
        </>
      )}
    </AdminShell>
  );
}
