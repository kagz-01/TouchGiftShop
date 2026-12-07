"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { formatKsh } from "@/lib/utils";
import type { OrderPriceBreakdown } from "@/lib/order-breakdown";
import {
  DriverDispatchModal,
  type DispatchAssignment,
} from "@/components/admin/DriverDispatchModal";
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
  Trash2,
} from "lucide-react";

const NEXT_STAGE: Record<string, { status: string; label: string }> = {
  processing: { status: "wrapped", label: "Mark Wrapped" },
  wrapped: { status: "dispatched", label: "Attach Driver & Dispatch" },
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
  "paid_active",
  "processing",
  "wrapped",
  "dispatched",
  "delivered",
  "unpaid_clutter",
  "refunded",
  "all",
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
  rider_assignment?: DispatchAssignment | null;
  price_breakdown?: OrderPriceBreakdown | null;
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
  const [unpaidCount, setUnpaidCount] = useState(0);
  const [loading, setLoading] = useState(true);
  // Default strictly to Paid & Active orders so abandoned checkout clicks never clutter fulfillment
  const [statusFilter, setStatusFilter] = useState("paid_active");
  const [search, setSearch] = useState("");
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cleaningUnpaid, setCleaningUnpaid] = useState(false);
  const [dispatchOrder, setDispatchOrder] = useState<Order | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const [showBankPanel, setShowBankPanel] = useState(false);
  const [settlementsData, setSettlementsData] = useState<SettlementsPayload | null>(null);
  const [loadingSettlements, setLoadingSettlements] = useState(false);

  const showToast = (type: "ok" | "err", msg: string) => {
    setNotice({ type, msg });
    setTimeout(() => setNotice(null), 5000);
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
      setUnpaidCount(data.unpaidCount ?? 0);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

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
        showToast(
          "ok",
          `Paystack confirmed! Receipt ${data.receiptNumber || data.trackingReference} · Order moved into Paid & Active.`
        );
        void fetchOrders();
      } else {
        showToast(
          "err",
          `Paystack status is "${data.transaction?.status || "pending"}". Order stays unpaid.`
        );
      }
    } finally {
      setVerifyingId(null);
    }
  };

  const handleAdvanceStatus = async (order: Order, nextStatus: string) => {
    // Dispatching ALWAYS goes through DriverDispatchModal so a driver & live rider_token are attached cleanly
    if (nextStatus === "dispatched") {
      setDispatchOrder(order);
      return;
    }

    setAdvancingId(order.id);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) => (o.id === order.id ? { ...o, status: nextStatus } : o))
        );
        showToast("ok", `Order #${order.id.slice(0, 8)} updated to ${STATUS_CONFIG[nextStatus]?.label || nextStatus}.`);
      } else {
        const data = await res.json().catch(() => ({}));
        showToast("err", data.error || "Could not update order status");
      }
    } finally {
      setAdvancingId(null);
    }
  };

  const handleDeleteOrder = async (order: Order) => {
    const isPaid = ["processing", "wrapped", "dispatched", "delivered"].includes(order.status);
    const confirmMsg = isPaid
      ? `Delete paid order #${order.id.slice(0, 8)} (${order.recipient_name}, ${formatKsh(order.total_amount)})?\n\nOnly do this for test or canceled records.`
      : `Delete unpaid order #${order.id.slice(0, 8)} (${order.recipient_name})?`;
    if (!window.confirm(confirmMsg)) return;

    setDeletingId(order.id);
    try {
      const url = isPaid
        ? `/api/admin/orders/${order.id}?force=true`
        : `/api/admin/orders/${order.id}`;
      const res = await fetch(url, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.recovered) {
          showToast("ok", data.error);
          void fetchOrders();
          return;
        }
        showToast("err", data.error || "Could not delete order");
        return;
      }
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
      setTotal((t) => Math.max(0, t - 1));
      if (!isPaid) setUnpaidCount((c) => Math.max(0, c - 1));
      showToast("ok", `Deleted order #${order.id.slice(0, 8)}.`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleCleanUnpaid = async () => {
    if (
      !window.confirm(
        `Sync all ${unpaidCount} unpaid/failed orders with Paystack and permanently delete every unfulfilled/abandoned one?`
      )
    ) {
      return;
    }
    setCleaningUnpaid(true);
    try {
      const res = await fetch("/api/admin/orders", { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast("err", data.error || "Cleanup failed");
        return;
      }
      showToast(
        "ok",
        `Cleared ${data.deleted ?? 0} unpaid/test orders.${
          data.recoveredPaid > 0 ? ` (${data.recoveredPaid} settled as paid on Paystack!)` : ""
        }`
      );
      void fetchOrders();
    } finally {
      setCleaningUnpaid(false);
    }
  };

  return (
    <AdminShell
      title="Orders & Bank Reconciliation"
      subtitle={`${total} ${statusFilter === "paid_active" ? "paid & active " : ""}orders — Paystack-locked fulfillment, driver dispatch & live payouts`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {unpaidCount > 0 && (
            <button
              type="button"
              disabled={cleaningUnpaid}
              onClick={handleCleanUnpaid}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700 hover:bg-red-100 min-h-[40px] disabled:opacity-50"
            >
              {cleaningUnpaid ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              Clean {unpaidCount} Unpaid
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowBankPanel((v) => !v)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#D4A853]/60 bg-[#D4A853]/15 text-xs font-bold text-[#1A000A] hover:bg-[#D4A853]/25 min-h-[40px]"
          >
            <Landmark className="w-4 h-4 text-[#9B1B5A]" />
            Paystack &amp; Bank Payouts
            {showBankPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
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
                    Paystack Merchant Balance &amp; Bank Settlement Batches
                  </h2>
                  <p className="text-xs text-gray-500">
                    Unsettled Paystack balance drops to KES 0 after each payout batch sweeps funds into Touch Line Ltd&apos;s bank account.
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
                    <p className="text-gray-500">Unsettled Paystack Wallet</p>
                    <p className="font-bold text-sm mt-0.5 text-[#1A000A]">
                      {settlementsData.paystack.balances.length
                        ? settlementsData.paystack.balances
                            .map((b) => `${b.currency} ${b.balance.toLocaleString()}`)
                            .join(" · ")
                        : "KES 0"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-3">
                    <p className="text-gray-500">Confirmed Paid Orders</p>
                    <p className="font-bold text-sm mt-0.5 text-emerald-700">
                      {settlementsData.ordersSummary.confirmedOrdersCount} ·{" "}
                      {formatKsh(settlementsData.ordersSummary.confirmedOrdersAmount)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-3">
                    <p className="text-gray-500">Abandoned / Unpaid Locks</p>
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
          {STATUS_FILTERS.map((s) => {
            const label =
              s === "paid_active"
                ? "Paid & Active"
                : s === "unpaid_clutter"
                ? `Unpaid / Failed${unpaidCount > 0 ? ` (${unpaidCount})` : ""}`
                : s === "all"
                ? "All Records"
                : STATUS_CONFIG[s]?.label || s;
            return (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                  statusFilter === s
                    ? "bg-brand text-white"
                    : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
                }`}
              >
                {label}
              </button>
            );
          })}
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
            <p className="text-gray-500 font-medium">
              {statusFilter === "paid_active"
                ? "No confirmed paid orders in queue right now."
                : "No orders found"}
            </p>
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
                      <div className="text-right shrink-0">
                        <span className="font-bold text-[#1A000A] block">
                          {formatKsh(
                            order.price_breakdown?.paidTotal ??
                              Number(order.total_amount) + Number(order.shipping_fee || 0)
                          )}
                        </span>
                        {(order.shipping_fee > 0 || (order.price_breakdown?.wrappingCost ?? 0) > 0) && (
                          <span className="text-[10px] text-gray-500">
                            Item {formatKsh(order.total_amount)}
                            {order.shipping_fee > 0 ? ` + Ship ${formatKsh(order.shipping_fee)}` : ""}
                            {(order.price_breakdown?.wrappingCost ?? 0) > 0
                              ? ` + Wrap ${formatKsh(order.price_breakdown!.wrappingCost)}`
                              : ""}
                          </span>
                        )}
                      </div>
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
                      {order.rider_assignment && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700">
                          <Truck className="w-3 h-3" /> Driver: {order.rider_assignment.riderName}
                        </span>
                      )}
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

                    <div className="flex flex-wrap items-center gap-2 pt-1">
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
                          onClick={() => handleAdvanceStatus(order, NEXT_STAGE[order.status].status)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-[#9B1B5A] text-white hover:bg-[#7A1345] transition-colors disabled:opacity-50 min-h-[44px]"
                        >
                          {advancingId === order.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : order.status === "wrapped" ? (
                            <Truck className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          {NEXT_STAGE[order.status].label}
                        </button>
                      ) : null}

                      {(order.status === "processing" || order.status === "dispatched") && (
                        <button
                          type="button"
                          onClick={() => setDispatchOrder(order)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 min-h-[44px]"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          {order.status === "dispatched" ? "Driver Link" : "Dispatch"}
                        </button>
                      )}

                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-stone-100 text-[#1A000A] hover:bg-stone-200 transition-colors min-h-[44px]"
                      >
                        View <ExternalLink className="w-3.5 h-3.5" />
                      </Link>

                      <button
                        type="button"
                        disabled={deletingId === order.id}
                        onClick={() => handleDeleteOrder(order)}
                        aria-label={`Delete order ${order.id.slice(0, 8)}`}
                        className="inline-flex items-center justify-center p-2.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 min-h-[44px]"
                      >
                        {deletingId === order.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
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
                      <th className="text-left px-4 py-3 font-semibold text-gray-600">Gift &amp; Custom</th>
                      <th className="text-right px-4 py-3 font-semibold text-gray-600">Amount</th>
                      <th className="text-left px-4 py-3 font-semibold text-gray-600">Payment / Status</th>
                      <th className="text-left px-4 py-3 font-semibold text-gray-600">Driver &amp; Alerts</th>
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
                            <span className="font-bold text-[#1A000A] block">
                              {formatKsh(
                                order.price_breakdown?.paidTotal ??
                                  Number(order.total_amount) + Number(order.shipping_fee || 0)
                              )}
                            </span>
                            {(order.shipping_fee > 0 || (order.price_breakdown?.wrappingCost ?? 0) > 0) && (
                              <span className="text-[10px] text-gray-400 font-normal block">
                                Item {formatKsh(order.total_amount)}
                                {order.shipping_fee > 0 ? ` + Ship ${formatKsh(order.shipping_fee)}` : ""}
                                {(order.price_breakdown?.wrappingCost ?? 0) > 0
                                  ? ` + Wrap ${formatKsh(order.price_breakdown!.wrappingCost)}`
                                  : ""}
                              </span>
                            )}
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
                              {order.rider_assignment && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700">
                                  <Truck className="w-2.5 h-2.5" /> {order.rider_assignment.riderName}
                                </span>
                              )}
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
                              {!order.rider_assignment && order.rider_token && order.status === "dispatched" && (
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
                                    handleAdvanceStatus(order, NEXT_STAGE[order.status].status)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#9B1B5A] text-white hover:bg-[#7A1345] transition-colors disabled:opacity-50"
                                >
                                  {advancingId === order.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : order.status === "wrapped" ? (
                                    <Truck className="w-3 h-3" />
                                  ) : (
                                    <CheckCircle2 className="w-3 h-3" />
                                  )}
                                  {NEXT_STAGE[order.status].label}
                                </button>
                              ) : null}

                              {(order.status === "processing" || order.status === "dispatched") && (
                                <button
                                  type="button"
                                  onClick={() => setDispatchOrder(order)}
                                  title={
                                    order.status === "dispatched"
                                      ? "View or change driver / WhatsApp rider link"
                                      : "Fast-dispatch directly with driver"
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 transition-colors"
                                >
                                  <Truck className="w-3 h-3" />
                                  {order.status === "dispatched" ? "Driver" : "Dispatch"}
                                </button>
                              )}

                              <Link
                                href={`/admin/orders/${order.id}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
                              >
                                View <ExternalLink className="w-3 h-3" />
                              </Link>

                              <button
                                type="button"
                                disabled={deletingId === order.id}
                                onClick={() => handleDeleteOrder(order)}
                                title="Delete order"
                                aria-label={`Delete order ${order.id.slice(0, 8)}`}
                                className="inline-flex items-center justify-center p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 transition-colors disabled:opacity-50"
                              >
                                {deletingId === order.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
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

      {dispatchOrder && (
        <DriverDispatchModal
          order={{
            id: dispatchOrder.id,
            recipient_name: dispatchOrder.recipient_name,
            recipient_phone: dispatchOrder.recipient_phone,
            product_name: dispatchOrder.products?.name ?? null,
            rider_token: dispatchOrder.rider_token,
            rider_assignment: dispatchOrder.rider_assignment ?? null,
          }}
          onClose={() => setDispatchOrder(null)}
          onDispatched={({ orderId, riderToken, riderAssignment }) => {
            setOrders((prev) =>
              prev.map((o) =>
                o.id === orderId
                  ? {
                      ...o,
                      status: "dispatched",
                      rider_token: riderToken,
                      rider_assignment: riderAssignment,
                    }
                  : o
              )
            );
            showToast(
              "ok",
              `Order #${orderId.slice(0, 8)} dispatched${
                riderAssignment?.riderName ? ` with ${riderAssignment.riderName}` : ""
              }.`
            );
          }}
        />
      )}
    </AdminShell>
  );
}
