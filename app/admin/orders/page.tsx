"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { formatKsh } from "@/lib/utils";
import {
  Search,
  Truck,
  CheckCircle2,
  Package,
  MapPin,
  ExternalLink,
  Loader2,
  Landmark,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  EyeOff,
  PhoneOff,
  Sparkles,
} from "lucide-react";

const NEXT_STAGE: Record<string, { status: string; label: string }> = {
  processing: { status: "wrapped", label: "Mark Wrapped" },
  wrapped: { status: "dispatched", label: "Dispatch" },
  dispatched: { status: "delivered", label: "Mark Delivered" },
};

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  pending_payment: { label: "Unpaid Lock", color: "bg-amber-100 text-amber-800" },
  processing: { label: "Paid · Processing", color: "bg-blue-100 text-blue-700" },
  wrapped: { label: "Ready", color: "bg-rose-100 text-rose-700" },
  dispatched: { label: "Dispatched", color: "bg-orange-100 text-orange-700" },
  delivered: { label: "Delivered", color: "bg-green-100 text-green-700" },
  failed: { label: "Failed", color: "bg-red-100 text-red-700" },
  cancelled: { label: "Cancelled", color: "bg-stone-200 text-gray-700" },
  refunded: { label: "Refunded", color: "bg-amber-50 text-amber-800" },
};

const STATUS_FILTERS = [
  "all",
  "pending_payment",
  "processing",
  "wrapped",
  "dispatched",
  "delivered",
  "failed",
  "cancelled",
  "refunded",
];

interface Order {
  id: string;
  status: string;
  recipient_name: string;
  recipient_phone: string;
  sender_name?: string;
  total_amount: number;
  shipping_fee: number;
  quantity?: number;
  is_anonymous?: boolean;
  dont_call_recipient?: boolean;
  mpesa_receipt_number?: string | null;
  pesapal_tracking_id?: string | null;
  engraving?: string | null;
  customization_image_url?: string | null;
  pre_dispatch_photo_url?: string | null;
  created_at: string;
  recipient_pin_requested: boolean;
  delivery_lat: number | null;
  rider_token: string | null;
  products: { name: string; image_url: string | null } | null;
}

interface SettlementsPayload {
  paystack: {
    configured: boolean;
    isLiveKey: boolean;
    balances: Array<{ currency: string; balance: number }>;
    settlements: Array<{
      id: number;
      status: string;
      currency: string;
      totalAmount: number;
      effectiveAmount: number;
      totalFees: number;
      settlementDate: string;
      settledBy: string | null;
    }>;
    error?: string;
  };
  ordersSummary: {
    pendingPaymentCount: number;
    pendingPaymentAmount: number;
    confirmedOrdersCount: number;
    confirmedOrdersAmount: number;
    missingReceiptCount: number;
  };
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const [showBankPanel, setShowBankPanel] = useState(false);
  const [settlementsData, setSettlementsData] = useState<SettlementsPayload | null>(null);
  const [loadingSettlements, setLoadingSettlements] = useState(false);

  const showToast = (type: "ok" | "err", msg: string) => {
    setNotice({ type, msg });
    setTimeout(() => setNotice(null), 5000);
  };

  const fetchSettlements = useCallback(async () => {
    setLoadingSettlements(true);
    try {
      const res = await fetch("/api/admin/settlements", { cache: "no-store" });
      if (res.ok) {
        setSettlementsData(await res.json());
      }
    } finally {
      setLoadingSettlements(false);
    }
  }, []);

  useEffect(() => {
    if (showBankPanel && !settlementsData) {
      void fetchSettlements();
    }
  }, [showBankPanel, settlementsData, fetchSettlements]);

  const handleVerifyPaystack = async (orderId: string) => {
    setVerifyingId(orderId);
    try {
      const res = await fetch("/api/admin/settlements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "Could not query Paystack");
        return;
      }
      if (data.transaction?.status === "completed") {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: data.orderStatus || "processing",
                  mpesa_receipt_number: data.receiptNumber ?? o.mpesa_receipt_number,
                }
              : o
          )
        );
        showToast(
          "ok",
          `Paystack confirmed! Receipt ${data.receiptNumber || data.trackingReference} · Order unlocked for fulfillment.`
        );
      } else {
        showToast(
          "err",
          `Paystack status is "${data.transaction?.status || "pending"}". Order stays locked.`
        );
      }
    } finally {
      setVerifyingId(null);
    }
  };

  const handleAdvanceStatus = async (orderId: string, nextStatus: string) => {
    setAdvancingId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
        );
      } else {
        const data = await res.json().catch(() => ({}));
        showToast("err", data.error || "Could not update order status");
      }
    } finally {
      setAdvancingId(null);
    }
  };

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("limit", "50");
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (search) params.set("search", search);

    try {
      const res = await fetch(`/api/admin/orders?${params}`);
      const data = await res.json();
      setOrders(data.orders ?? []);
      setTotal(data.total ?? 0);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  return (
    <AdminShell
      title="Orders & Bank Reconciliation"
      subtitle={`${total} orders — Paystack-locked fulfillment, live bank payouts & rider tracking`}
      actions={
        <button
          type="button"
          onClick={() => setShowBankPanel((v) => !v)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#D4A853]/60 bg-[#D4A853]/15 text-xs font-bold text-[#1A000A] hover:bg-[#D4A853]/25 min-h-[40px]"
        >
          <Landmark className="w-4 h-4 text-[#9B1B5A]" />
          Paystack & Bank Payouts
          {showBankPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      }
    >
      <div>
        {notice && (
          <div
            className={`mb-4 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium border ${
              notice.type === "ok"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-red-50 text-red-700 border-red-200"
            }`}
          >
            {notice.msg}
          </div>
        )}

        {/* Collapsible Live Paystack Balance & Bank Settlement Batches Panel */}
        {showBankPanel && (
          <div className="mb-6 bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-[#9B1B5A]" />
                <div>
                  <h2 className="font-display font-bold text-base text-[#1A000A]">
                    Paystack Merchant Balance & Bank Settlement Batches
                  </h2>
                  <p className="text-xs text-gray-500">
                    Paystack collects M-Pesa/Card instantly and settles into Touch Line Ltd&apos;s bank account per payout batch.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={loadingSettlements}
                onClick={fetchSettlements}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold min-h-[38px]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingSettlements ? "animate-spin" : ""}`} />
                Refresh Paystack
              </button>
            </div>

            {loadingSettlements && !settlementsData ? (
              <p className="text-xs text-gray-400 py-4">Querying Paystack API…</p>
            ) : settlementsData ? (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-3">
                    <p className="text-gray-500">Paystack Key Mode</p>
                    <p className="font-bold text-sm mt-0.5 text-[#1A000A]">
                      {settlementsData.paystack.isLiveKey ? (
                        <span className="text-emerald-700">LIVE MODE</span>
                      ) : (
                        <span className="text-amber-700">TEST / SANDBOX</span>
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-3">
                    <p className="text-gray-500">Paystack Balance</p>
                    <p className="font-bold text-sm mt-0.5 text-[#1A000A]">
                      {settlementsData.paystack.balances.length
                        ? settlementsData.paystack.balances
                            .map((b) => `${b.currency} ${b.balance.toLocaleString()}`)
                            .join(" · ")
                        : "KES 0"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-3">
                    <p className="text-gray-500">Paid Orders (Recent 200)</p>
                    <p className="font-bold text-sm mt-0.5 text-emerald-700">
                      {settlementsData.ordersSummary.confirmedOrdersCount} ·{" "}
                      {formatKsh(settlementsData.ordersSummary.confirmedOrdersAmount)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-3">
                    <p className="text-gray-500">Locked Unpaid Orders</p>
                    <p className="font-bold text-sm mt-0.5 text-amber-700">
                      {settlementsData.ordersSummary.pendingPaymentCount} ·{" "}
                      {formatKsh(settlementsData.ordersSummary.pendingPaymentAmount)}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
                    Recent Paystack → Bank Payout Batches
                  </p>
                  {settlementsData.paystack.settlements.length === 0 ? (
                    <p className="text-xs text-gray-500 bg-stone-50 rounded-xl p-3">
                      {settlementsData.paystack.error ||
                        "No settled payout batches returned yet from Paystack."}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {settlementsData.paystack.settlements.slice(0, 8).map((s) => (
                        <div
                          key={s.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#FAF7F5] border border-stone-200/80 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#1A000A]">
                              Batch #{s.id} · {s.currency} {s.effectiveAmount.toLocaleString()} settled to bank
                            </p>
                            <p className="text-[11px] text-gray-500">
                              Gross {s.currency} {s.totalAmount.toLocaleString()} (Fees {s.totalFees.toLocaleString()}) ·{" "}
                              {s.settlementDate ? new Date(s.settlementDate).toLocaleDateString("en-KE") : "—"}
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                              s.status === "success" || s.status === "processed"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {s.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </div>
        )}

        {/* Search */}
        <div className="mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by recipient name, phone, or order ID..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand min-h-[42px]"
            />
          </div>
        </div>

        {/* Status filters */}
        <div className="flex gap-2 mb-5 overflow-x-auto pb-1 -mx-1 px-1">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                statusFilter === s
                  ? "bg-brand text-white"
                  : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
              }`}
            >
              {s === "all" ? "All" : STATUS_CONFIG[s]?.label || s}
            </button>
          ))}
        </div>

        {/* Orders list (mobile cards + desktop table) */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="bg-white rounded-xl p-4 animate-pulse h-20" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-2xl border border-gray-200">
            <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">No orders found</p>
          </div>
        ) : (
          <>
            {/* Mobile Action Cards */}
            <div className="md:hidden space-y-3">
              {orders.map((order) => {
                const config = STATUS_CONFIG[order.status];
                const isLocked = order.status === "pending_payment";
                return (
                  <div
                    key={order.id}
                    className={`bg-white rounded-2xl border p-4 shadow-sm space-y-3 ${
                      isLocked ? "border-amber-300 bg-amber-50/20" : "border-stone-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#1A000A] truncate">
                          To: {order.recipient_name}
                        </p>
                        <p className="text-xs text-gray-500 truncate">
                          From: {order.sender_name || "Guest"} · #{order.id.slice(0, 8)}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                          config?.color || "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {config?.label || order.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs bg-[#FAF7F5] rounded-xl px-3 py-2 border border-stone-200/70">
                      <span className="text-gray-700 truncate font-medium">
                        {order.quantity && order.quantity > 1 ? `${order.quantity}× ` : ""}
                        {order.products?.name || "Custom Gift Order"}
                      </span>
                      <span className="font-bold text-[#1A000A] shrink-0">
                        {formatKsh(order.total_amount)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {order.mpesa_receipt_number ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                          <ShieldCheck className="w-3 h-3" /> Receipt: {order.mpesa_receipt_number}
                        </span>
                      ) : isLocked ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          <ShieldAlert className="w-3 h-3" /> Paystack verification needed
                        </span>
                      ) : null}
                      {order.is_anonymous && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-200 text-gray-800">
                          <EyeOff className="w-3 h-3" /> Anonymous
                        </span>
                      )}
                      {order.dont_call_recipient && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                          <PhoneOff className="w-3 h-3" /> Do Not Call
                        </span>
                      )}
                      {(order.engraving || order.customization_image_url) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D4A853]/20 text-[#1A000A]">
                          <Sparkles className="w-3 h-3" /> Custom
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      {isLocked ? (
                        <button
                          type="button"
                          disabled={verifyingId === order.id}
                          onClick={() => handleVerifyPaystack(order.id)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 transition-colors disabled:opacity-50 min-h-[44px]"
                        >
                          {verifyingId === order.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          )}
                          Verify on Paystack
                        </button>
                      ) : NEXT_STAGE[order.status] ? (
                        <button
                          type="button"
                          disabled={advancingId === order.id}
                          onClick={() =>
                            handleAdvanceStatus(order.id, NEXT_STAGE[order.status].status)
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-[#9B1B5A] text-white hover:bg-[#7A1345] transition-colors disabled:opacity-50 min-h-[44px]"
                        >
                          {advancingId === order.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          {NEXT_STAGE[order.status].label}
                        </button>
                      ) : null}
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-stone-100 text-[#1A000A] hover:bg-stone-200 transition-colors min-h-[44px]"
                      >
                        Manage <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold text-gray-600">Order / Sender</th>
                      <th className="text-left px-4 py-3 font-semibold text-gray-600">Recipient</th>
                      <th className="text-left px-4 py-3 font-semibold text-gray-600">Gift & Custom</th>
                      <th className="text-right px-4 py-3 font-semibold text-gray-600">Amount</th>
                      <th className="text-left px-4 py-3 font-semibold text-gray-600">Payment / Status</th>
                      <th className="text-left px-4 py-3 font-semibold text-gray-600">Alerts</th>
                      <th className="text-right px-4 py-3 font-semibold text-gray-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {orders.map((order) => {
                      const config = STATUS_CONFIG[order.status];
                      const isLocked = order.status === "pending_payment";
                      return (
                        <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3">
                            <span className="font-mono text-xs text-gray-500 block">
                              #{order.id.slice(0, 8)}
                            </span>
                            <span className="text-xs text-gray-700 font-medium">
                              From: {order.sender_name || "Guest"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-gray-900">{order.recipient_name}</p>
                            <p className="text-xs text-gray-500">{order.recipient_phone}</p>
                          </td>
                          <td className="px-4 py-3 text-gray-600">
                            <p className="font-medium text-gray-800">
                              {order.quantity && order.quantity > 1 ? `${order.quantity}× ` : ""}
                              {order.products?.name || "—"}
                            </p>
                            {(order.engraving || order.customization_image_url) && (
                              <span className="text-[11px] text-[#9B1B5A] font-semibold">
                                Custom art/text attached
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-gray-900">
                            {formatKsh(order.total_amount)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                                config?.color || "bg-gray-100 text-gray-600"
                              }`}
                            >
                              {config?.label || order.status}
                            </span>
                            {order.mpesa_receipt_number && (
                              <p className="text-[10px] font-mono text-emerald-700 mt-1">
                                Rec: {order.mpesa_receipt_number}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1">
                              {order.is_anonymous && (
                                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-stone-200 text-gray-700">
                                  Anon
                                </span>
                              )}
                              {order.dont_call_recipient && (
                                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                                  No-Call
                                </span>
                              )}
                              {order.recipient_pin_requested && !order.delivery_lat && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-rose-100 text-rose-600">
                                  <MapPin className="w-2.5 h-2.5" /> Pin pending
                                </span>
                              )}
                              {order.rider_token && order.status === "dispatched" && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-orange-100 text-orange-600">
                                  <Truck className="w-2.5 h-2.5" /> Rider active
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {isLocked ? (
                                <button
                                  type="button"
                                  disabled={verifyingId === order.id}
                                  onClick={() => handleVerifyPaystack(order.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 transition-colors disabled:opacity-50"
                                >
                                  {verifyingId === order.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <ShieldCheck className="w-3 h-3" />
                                  )}
                                  Verify Paystack
                                </button>
                              ) : NEXT_STAGE[order.status] ? (
                                <button
                                  type="button"
                                  disabled={advancingId === order.id}
                                  onClick={() =>
                                    handleAdvanceStatus(order.id, NEXT_STAGE[order.status].status)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#9B1B5A] text-white hover:bg-[#7A1345] transition-colors disabled:opacity-50"
                                >
                                  {advancingId === order.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <CheckCircle2 className="w-3 h-3" />
                                  )}
                                  {NEXT_STAGE[order.status].label}
                                </button>
                              ) : null}
                              <Link
                                href={`/admin/orders/${order.id}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
                              >
                                View <ExternalLink className="w-3 h-3" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
