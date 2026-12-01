"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { formatKsh } from "@/lib/utils";
import {
  Search, Truck, CheckCircle2,
  Package, MapPin, ExternalLink, Loader2,
} from "lucide-react";

const NEXT_STAGE: Record<string, { status: string; label: string }> = {
  pending_payment: { status: "processing", label: "Approve → Processing" },
  processing: { status: "wrapped", label: "Mark Wrapped" },
  wrapped: { status: "dispatched", label: "Dispatch" },
  dispatched: { status: "delivered", label: "Mark Delivered" },
};

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  pending_payment: { label: "Pending", color: "bg-yellow-100 text-yellow-700" },
  processing: { label: "Processing", color: "bg-blue-100 text-blue-700" },
  wrapped: { label: "Ready", color: "bg-rose-100 text-rose-700" },
  dispatched: { label: "Dispatched", color: "bg-orange-100 text-orange-700" },
  delivered: { label: "Delivered", color: "bg-green-100 text-green-700" },
  failed: { label: "Failed", color: "bg-red-100 text-red-700" },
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
  total_amount: number;
  shipping_fee: number;
  created_at: string;
  recipient_pin_requested: boolean;
  delivery_lat: number | null;
  rider_token: string | null;
  products: { name: string; image_url: string | null } | null;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [advancingId, setAdvancingId] = useState<string | null>(null);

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
        alert(data.error || "Could not update order status");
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
      title="Orders & Fulfillment"
      subtitle={`${total} total orders — approve pending payments, advance gift prep, or inspect rider tracking`}
    >
      <div>

        {/* Search */}
        <div className="mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, phone, or order ID..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand"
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
                return (
                  <div
                    key={order.id}
                    className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#1A000A] truncate">
                          {order.recipient_name}
                        </p>
                        <p className="text-xs text-gray-500 font-mono">
                          {order.recipient_phone} · #{order.id.slice(0, 8)}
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
                        {order.products?.name || "Custom Gift Order"}
                      </span>
                      <span className="font-bold text-[#1A000A] shrink-0">
                        {formatKsh(order.total_amount)}
                      </span>
                    </div>

                    {(order.recipient_pin_requested && !order.delivery_lat) ||
                    (order.rider_token && order.status === "dispatched") ? (
                      <div className="flex flex-wrap gap-1.5">
                        {order.recipient_pin_requested && !order.delivery_lat && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-700">
                            <MapPin className="w-3 h-3" /> Pin pending
                          </span>
                        )}
                        {order.rider_token && order.status === "dispatched" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-orange-100 text-orange-700">
                            <Truck className="w-3 h-3" /> Rider active
                          </span>
                        )}
                      </div>
                    ) : null}

                    <div className="flex items-center gap-2 pt-1">
                      {NEXT_STAGE[order.status] && (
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
                      )}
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
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Order</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Recipient</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Product</th>
                    <th className="text-right px-4 py-3 font-semibold text-gray-600">Amount</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Status</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Flags</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Date</th>
                    <th className="text-right px-4 py-3 font-semibold text-gray-600"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.map((order) => {
                    const config = STATUS_CONFIG[order.status];
                    return (
                      <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs text-gray-500">
                            {order.id.slice(0, 8)}...
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-900">{order.recipient_name}</p>
                          <p className="text-xs text-gray-500">{order.recipient_phone}</p>
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {order.products?.name || "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-gray-900">
                          {formatKsh(order.total_amount)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${config?.color || "bg-gray-100 text-gray-600"}`}>
                            {config?.label || order.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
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
                        <td className="px-4 py-3 text-xs text-gray-500">
                          {new Date(order.created_at).toLocaleDateString("en-KE", {
                            month: "short",
                            day: "numeric",
                          })}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {NEXT_STAGE[order.status] && (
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
                            )}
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
