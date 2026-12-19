"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { formatKsh } from "@/lib/utils";
import type { OrderPriceBreakdown } from "@/lib/order-breakdown";
import { ShareSendPanel } from "@/components/ui/ShareSendPanel";
import {
  DriverDispatchModal,
  type DispatchAssignment,
} from "@/components/admin/DriverDispatchModal";
import { ConciergeResolutionModal } from "@/components/admin/ConciergeResolutionModal";
import {
  ReconcileStatusModal,
  RECONCILIATION_METHOD_LABELS,
} from "@/components/admin/ReconcileStatusModal";
import type { OrderReconciliationEntry } from "@/lib/order-reconciliation";
import {
  ArrowLeft,
  Package,
  Truck,
  CheckCircle,
  Clock,
  MapPin,
  Phone,
  User,
  Gift,
  Copy,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  XCircle,
  Undo2,
  Navigation,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  EyeOff,
  PhoneOff,
  Sparkles,
  Camera,
  Loader2,
  MessageCircle,
  Lock,
  Trash2,
  HeartHandshake,
  FileCheck2,
} from "lucide-react";

const STATUSES = [
  { value: "processing", label: "Processing (Paid)", icon: <Package className="w-4 h-4" />, color: "bg-blue-600" },
  { value: "wrapped", label: "Wrapped & Ready", icon: <Gift className="w-4 h-4" />, color: "bg-rose-600" },
  { value: "dispatched", label: "Dispatched", icon: <Truck className="w-4 h-4" />, color: "bg-orange-600" },
  { value: "delivered", label: "Delivered", icon: <CheckCircle className="w-4 h-4" />, color: "bg-green-600" },
];

const STATUS_INDEX: Record<string, number> = {
  pending_payment: 0,
  processing: 1,
  wrapped: 2,
  dispatched: 3,
  delivered: 4,
  failed: -1,
};

function computeOrderPaidTotal(order: Order): number {
  if (order.price_breakdown?.paidTotal != null && Number(order.price_breakdown.paidTotal) > 0) {
    return Math.round(Number(order.price_breakdown.paidTotal));
  }
  return Math.max(
    0,
    Math.round(
      Number(order.total_amount ?? 0) +
        Number(order.shipping_fee ?? 0) -
        Number(order.tier_discount ?? 0) -
        Number(order.points_discount ?? 0) -
        Number(order.gift_card_discount ?? 0)
    )
  );
}

const REVERSAL_ACTIONS = [
  {
    value: "refunded",
    label: "Mark refunded",
    hint: "Payment returned to the customer",
    icon: <RotateCcw className="w-4 h-4" />,
    color: "bg-amber-600",
  },
  {
    value: "cancelled",
    label: "Cancel order",
    hint: "Called off before fulfilment",
    icon: <XCircle className="w-4 h-4" />,
    color: "bg-gray-700",
  },
];

const REVERSIBLE_STATUSES = ["processing", "wrapped", "dispatched", "delivered"];

function describeReversal(data: {
  giftCardRestored?: number;
  payment?: { state: string; message: string };
}): string {
  const parts: string[] = [];

  if (Number(data.giftCardRestored) > 0) {
    parts.push(`Gift card credited back KSh ${Number(data.giftCardRestored).toLocaleString()}`);
  }

  const pay = data.payment;
  if (pay?.state === "completed") {
    parts.push("Paystack refund submitted");
  } else if (pay?.state === "failed") {
    parts.push(`Paystack refund FAILED — ${pay.message}. Reconcile manually.`);
  } else if (pay?.state === "not_supported") {
    parts.push(`Money not refunded — ${pay.message}`);
  } else if (pay?.state === "skipped") {
    parts.push(pay.message);
  }

  return parts.join(". ") || "Order reversed.";
}

function cleanWaPhone(phone?: string | null): string | null {
  if (!phone) return null;
  const d = phone.replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("0")) return `254${d.slice(1)}`;
  return d;
}

interface Order {
  id: string;
  status: string;
  sender_name: string;
  sender_phone: string;
  recipient_name: string;
  recipient_phone: string;
  total_amount: number;
  shipping_fee: number;
  quantity?: number;
  is_anonymous?: boolean;
  dont_call_recipient?: boolean;
  created_at: string;
  gift_note: string | null;
  engraving?: string | null;
  customization_image_url?: string | null;
  gift_card_code?: string | null;
  gift_card_discount?: number | null;
  points_redeemed?: number | null;
  points_discount?: number | null;
  tier_discount?: number | null;
  pesapal_tracking_id?: string | null;
  mpesa_receipt_number?: string | null;
  refund_status?: string | null;
  refund_message?: string | null;
  recipient_pin_requested: boolean;
  delivery_lat: number | null;
  delivery_lng: number | null;
  delivery_landmark: string | null;
  delivery_time_window: string | null;
  rider_token: string | null;
  rider_assignment?: DispatchAssignment | null;
  price_breakdown?: OrderPriceBreakdown | null;
  track_token?: string | null;
  pre_dispatch_photo_url: string | null;
  products: { name: string; image_url: string | null } | null;
}

interface LiveVerifyInfo {
  status: string;
  receiptNumber?: string;
  amount?: number;
  fees?: number;
  channel?: string;
  paidAt?: string;
  currency?: string;
  gatewayResponse?: string;
  customerEmail?: string;
  reference?: string;
}

export default function AdminOrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const orderId = params.id as string;

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [verifyingPaystack, setVerifyingPaystack] = useState(false);
  const [liveTx, setLiveTx] = useState<LiveVerifyInfo | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [riderUrl, setRiderUrl] = useState("");
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [showResolutionModal, setShowResolutionModal] = useState(false);
  const [showReconcileModal, setShowReconcileModal] = useState(false);
  const [reconciliations, setReconciliations] = useState<OrderReconciliationEntry[]>([]);
  const [reversalModal, setReversalModal] = useState<{
    mode: "failed" | "cancelled" | "refunded";
  } | null>(null);
  const [refundViaPaystack, setRefundViaPaystack] = useState(false);
  const [customRefundAmount, setCustomRefundAmount] = useState("");
  const [deletingOrder, setDeletingOrder] = useState(false);
  const [pinDropLink, setPinDropLink] = useState<{ url: string; wa: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fetchOrder = useCallback(async () => {
    try {
      const [ordRes, recRes] = await Promise.all([
        fetch(`/api/admin/orders/${orderId}`),
        fetch(`/api/admin/orders/${orderId}/reconcile`),
      ]);
      const data = await ordRes.json();
      setOrder(data.order);
      if (recRes.ok) {
        const recJson = await recRes.json().catch(() => ({}));
        if (Array.isArray(recJson.entries)) setReconciliations(recJson.entries);
      }
    } catch {
      setError("Failed to load order");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const verifyPaymentLive = async () => {
    setVerifyingPaystack(true);
    setError("");
    try {
      const res = await fetch("/api/admin/settlements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to query Paystack");
        return;
      }
      if (data.transaction) {
        setLiveTx(data.transaction);
      }
      if (data.transaction?.status === "completed") {
        setNotice(
          `Paystack confirmed! Receipt: ${data.receiptNumber || data.trackingReference}${
            data.transaction.channel ? ` · Channel: ${data.transaction.channel}` : ""
          }`
        );
        await fetchOrder();
      } else {
        setError(
          `Paystack returned "${data.transaction?.status || "pending"}" (${
            data.transaction?.gatewayResponse || "no confirmed payment yet"
          }). Do not process or dispatch yet.`
        );
      }
    } catch {
      setError("Network error checking Paystack");
    } finally {
      setVerifyingPaystack(false);
    }
  };

  const updateStatus = async (
    newStatus: string,
    opts?: { issueRefund?: boolean; refundAmount?: number }
  ) => {
    if (newStatus === "dispatched") {
      setShowDispatchModal(true);
      return;
    }
    setUpdating(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          ...(opts?.issueRefund !== undefined ? { issueRefund: opts.issueRefund } : {}),
          ...(opts?.refundAmount !== undefined ? { refundAmount: opts.refundAmount } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to update");
        return;
      }
      if (newStatus === "failed" || REVERSAL_ACTIONS.some((a) => a.value === newStatus)) {
        const msg = describeReversal(data);
        if (data.payment?.state === "failed") {
          setError(msg);
        } else {
          setNotice(msg);
        }
      } else {
        setNotice(`Order status updated to ${newStatus}.`);
      }
      setReversalModal(null);
      await fetchOrder();
    } catch {
      setError("Something went wrong");
    } finally {
      setUpdating(false);
    }
  };

  const openReversalModal = (mode: "failed" | "cancelled" | "refunded") => {
    if (!order) return;
    const paidTotal = computeOrderPaidTotal(order);
    setRefundViaPaystack(mode === "refunded");
    setCustomRefundAmount(String(paidTotal));
    setReversalModal({ mode });
  };

  const handleUploadPreDispatchPhoto = async (file: File) => {
    setUploadingPhoto(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "pre-dispatch");

      const uploadRes = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const uploadJson = await uploadRes.json();
      if (!uploadRes.ok || !uploadJson.url) {
        setError(uploadJson.error || "Image upload failed");
        return;
      }

      const patchRes = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pre_dispatch_photo_url: uploadJson.url }),
      });
      if (!patchRes.ok) {
        setError("Uploaded photo but failed saving URL to order");
        return;
      }

      setOrder((prev) =>
        prev ? { ...prev, pre_dispatch_photo_url: uploadJson.url } : null
      );
      setNotice("Pre-dispatch wrapped gift photo saved — buyer can see it on their order tracker.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleGeneratePinDrop = async () => {
    setUpdating(true);
    setError("");
    try {
      const res = await fetch("/api/pin-drop/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not generate pin-drop link");
        return;
      }
      setPinDropLink({ url: data.pinDropUrl, wa: data.whatsappUrl });
    } finally {
      setUpdating(false);
    }
  };

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {}
  };

  const handleDeleteOrder = async () => {
    if (!order) return;
    const isPaid = ["processing", "wrapped", "dispatched", "delivered"].includes(order.status);
    const confirmMsg = isPaid
      ? `Delete paid order #${order.id.slice(0, 8)} (${order.recipient_name}, ${formatKsh(order.total_amount)})?\n\nThis permanently removes the record from Supabase.`
      : `Delete order #${order.id.slice(0, 8)} (${order.recipient_name})?`;
    if (!window.confirm(confirmMsg)) return;

    setDeletingOrder(true);
    setError("");
    try {
      const url = isPaid
        ? `/api/admin/orders/${order.id}?force=true`
        : `/api/admin/orders/${order.id}`;
      const res = await fetch(url, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.recovered) {
          setNotice(data.error);
          await fetchOrder();
          return;
        }
        setError(data.error || "Could not delete order");
        return;
      }
      router.push("/admin/orders");
    } finally {
      setDeletingOrder(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F5] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#9B1B5A] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#FAF7F5] flex items-center justify-center">
        <p className="text-gray-500">Order not found</p>
      </div>
    );
  }

  const currentIdx = STATUS_INDEX[order.status] ?? 0;
  const isUnpaid = order.status === "pending_payment";
  const isClosed =
    order.status === "failed" ||
    order.status === "cancelled" ||
    order.status === "refunded";
  const senderWa = cleanWaPhone(order.sender_phone);
  const recipientWa = cleanWaPhone(order.recipient_phone);
  const fullRiderUrl =
    riderUrl ||
    (order.rider_token && typeof window !== "undefined"
      ? `${window.location.origin}/rider?orderId=${order.id}&token=${order.rider_token}`
      : "");

  return (
    <AdminShell
      title={`Order #${order.id.slice(0, 8)}`}
      subtitle={`${order.recipient_name} · ${formatKsh(order.total_amount)}`}
    >
      <div className="space-y-5">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800 font-medium min-h-[38px]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to orders
        </button>

        {/* Payment & Settlement Verification Banner */}
        <div
          className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isUnpaid
              ? "bg-red-50 border-red-200 text-red-900"
              : isClosed
              ? "bg-stone-100 border-stone-300 text-gray-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-900"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isUnpaid
                  ? "bg-red-600 text-white"
                  : isClosed
                  ? "bg-gray-600 text-white"
                  : "bg-emerald-600 text-white"
              }`}
            >
              {isUnpaid ? <Lock className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div className="space-y-1 text-xs sm:text-sm">
              <p className="font-bold text-sm sm:text-base">
                {isUnpaid
                  ? "UNPAID — Fulfillment Locked Until Paystack Confirms"
                  : isClosed
                  ? `Order Closed (${order.status.toUpperCase()})`
                  : "PAYMENT CONFIRMED BY PAYSTACK — Safe to Process & Dispatch"}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs opacity-90">
                <span>
                  Paystack Ref:{" "}
                  <code className="font-mono font-bold">
                    {order.pesapal_tracking_id || order.id}
                  </code>
                </span>
                <span>
                  Receipt #:{" "}
                  <code className="font-mono font-bold">
                    {order.mpesa_receipt_number || liveTx?.receiptNumber || "Pending"}
                  </code>
                </span>
                {liveTx?.channel && <span>Channel: {liveTx.channel}</span>}
                {typeof liveTx?.amount === "number" && (
                  <span>
                    Paid: {liveTx.currency || "KES"} {liveTx.amount.toLocaleString()}
                    {typeof liveTx.fees === "number" ? ` (Fee: ${liveTx.fees})` : ""}
                  </span>
                )}
                {liveTx?.paidAt && (
                  <span>Paid at: {new Date(liveTx.paidAt).toLocaleString("en-KE")}</span>
                )}
              </div>
              {order.refund_status && (
                <p className="text-xs font-semibold">
                  Refund: {order.refund_status} — {order.refund_message}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={verifyingPaystack}
            onClick={verifyPaymentLive}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 min-h-[44px] ${
              isUnpaid
                ? "bg-red-700 hover:bg-red-800 text-white"
                : "bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100"
            }`}
          >
            {verifyingPaystack ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            Verify Live with Paystack
          </button>
        </div>

        {/* Gift Privacy Safeguard Alerts */}
        {(order.is_anonymous || order.dont_call_recipient) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {order.is_anonymous && (
              <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3 text-amber-950">
                <EyeOff className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold uppercase tracking-wide">
                    SHH! Anonymous Gift Requested
                  </p>
                  <p className="mt-0.5">
                    Do <strong>NOT</strong> write the sender&apos;s name/phone on the parcel, card, or mention it to the recipient.
                  </p>
                </div>
              </div>
            )}
            {order.dont_call_recipient && (
              <div className="rounded-2xl bg-rose-50 border border-rose-300 p-4 flex items-start gap-3 text-rose-950">
                <PhoneOff className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold uppercase tracking-wide">
                    Surprise Delivery — Do NOT Call Recipient
                  </p>
                  <p className="mt-0.5">
                    Buyer requested not to spoil the surprise by calling the recipient. Coordinate via pin-drop or call sender instead.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs sm:text-sm text-red-700 font-medium">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3.5 rounded-xl text-xs sm:text-sm flex items-start gap-2 border bg-emerald-50 border-emerald-200 text-emerald-800 font-medium">
            <Undo2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Columns: Fulfillment & Customizations */}
          <div className="lg:col-span-2 space-y-6">
            {/* Gift Customization, Engraving, Artwork & Notes */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#1A000A] uppercase tracking-wider flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#9B1B5A]" />
                  Gift Preparation & Buyer Instructions
                </h2>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-stone-100 text-[#1A000A]">
                  Qty: {order.quantity ?? 1}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-3.5">
                  <p className="text-[11px] font-bold uppercase text-gray-400 mb-1">Gift Note (Card)</p>
                  <p className="text-sm text-gray-800 italic">
                    {order.gift_note ? `“${order.gift_note}”` : "No gift note left."}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-3.5">
                  <p className="text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Custom Engraving / Text
                  </p>
                  <p className="text-sm font-semibold text-[#1A000A]">
                    {order.engraving || "No engraving / custom text"}
                  </p>
                </div>
              </div>

              {order.customization_image_url && (
                <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={order.customization_image_url}
                      alt="Buyer custom artwork"
                      className="w-16 h-16 rounded-xl object-cover border border-stone-200 bg-white"
                    />
                    <div>
                      <p className="text-xs font-bold text-[#1A000A]">
                        Customer Uploaded Artwork / Print Photo
                      </p>
                      <p className="text-[11px] text-gray-500">
                        Use this file for mug/frame/brand printing
                      </p>
                    </div>
                  </div>
                  <a
                    href={order.customization_image_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1A000A] text-white text-xs font-bold min-h-[40px]"
                  >
                    Open Full Artwork <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

              {/* Pre-Dispatch Photo Upload (seen by buyer on /orders/[id] & live tracker) */}
              <div className="border-t border-stone-100 pt-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#1A000A] flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-[#9B1B5A]" />
                      Pre-Dispatch Photo Proof (Shown to Buyer)
                    </p>
                    <p className="text-[11px] text-gray-500">
                      Snap the wrapped hamper before handing off to the rider so the buyer sees it live.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold cursor-pointer hover:bg-[#7A1345] min-h-[40px]">
                    {uploadingPhoto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    {uploadingPhoto ? "Uploading…" : order.pre_dispatch_photo_url ? "Replace Photo" : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingPhoto}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadPreDispatchPhoto(f);
                      }}
                    />
                  </label>
                </div>

                {order.pre_dispatch_photo_url && (
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                    <img
                      src={order.pre_dispatch_photo_url}
                      alt="Wrapped gift pre-dispatch proof"
                      className="w-16 h-16 rounded-lg object-cover border border-emerald-300"
                    />
                    <div className="text-xs text-emerald-900">
                      <p className="font-bold">Photo uploaded & visible to sender</p>
                      <a
                        href={order.pre_dispatch_photo_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline text-emerald-700 font-semibold"
                      >
                        View full image →
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Status Timeline */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
                  Fulfillment Timeline
                </h2>
                {isUnpaid && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 bg-red-50 px-2.5 py-1 rounded-full">
                    <Lock className="w-3 h-3" /> Locked (Unpaid)
                  </span>
                )}
              </div>
              <div className="space-y-2.5">
                {STATUSES.map((s, i) => {
                  const isPast = currentIdx > i + 1;
                  const isCurrent = order.status === s.value;
                  const blockedByPayment = isUnpaid && s.value !== "failed";

                  return (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => !updating && updateStatus(s.value)}
                      disabled={updating || blockedByPayment}
                      className={`w-full flex items-center gap-4 p-3 rounded-xl transition-all text-left min-h-[48px] ${
                        isCurrent
                          ? `${s.color} text-white shadow-md`
                          : isPast
                          ? "bg-green-50 text-green-700"
                          : blockedByPayment
                          ? "bg-stone-100 text-gray-400 cursor-not-allowed opacity-70"
                          : "bg-gray-50 hover:bg-gray-100 text-gray-700"
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          isCurrent ? "bg-white/20" : isPast ? "bg-green-100" : "bg-gray-200"
                        }`}
                      >
                        {isPast ? <CheckCircle className="w-4 h-4" /> : s.icon}
                      </div>
                      <span className="text-sm font-semibold">{s.label}</span>
                      {isCurrent && <span className="ml-auto text-xs opacity-75">Current</span>}
                      {isPast && <span className="ml-auto text-xs">Done</span>}
                    </button>
                  );
                })}
              </div>

              {(REVERSIBLE_STATUSES.includes(order.status) ||
                order.status === "pending_payment" ||
                ((order.status === "failed" || order.status === "cancelled") &&
                  order.refund_status !== "completed" &&
                  Boolean(order.pesapal_tracking_id))) && (
                <div className="mt-6 pt-6 border-t border-gray-200">
                  <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                    Exceptions, Cancellation &amp; Refunds
                  </h3>
                  <p className="text-xs text-gray-500 mb-4">
                    Marking an order <strong>Failed</strong> or <strong>Cancelled</strong> will not move Paystack money unless you explicitly confirm a refund.
                  </p>
                  <div className="space-y-2">
                    {order.status !== "pending_payment" && order.status !== "refunded" && (
                      <button
                        type="button"
                        onClick={() => setShowResolutionModal(true)}
                        disabled={updating}
                        className="w-full flex items-center gap-3 p-3 rounded-xl bg-[#9B1B5A]/10 border border-[#9B1B5A]/25 text-[#9B1B5A] hover:bg-[#9B1B5A]/15 disabled:opacity-50 transition-colors text-left min-h-[48px]"
                      >
                        <HeartHandshake className="w-4 h-4 shrink-0" />
                        <span className="flex flex-col">
                          <span className="font-semibold text-sm">
                            Item Unavailable? Offer Concierge Swap
                          </span>
                          <span className="text-xs text-[#9B1B5A]/80">
                            Let buyer swap, top up, or convert to Wallet / Gift Card (+10% bonus)
                          </span>
                        </span>
                      </button>
                    )}

                    {order.status !== "failed" && order.status !== "refunded" && (
                      <button
                        type="button"
                        onClick={() => openReversalModal("failed")}
                        disabled={updating}
                        className="w-full flex items-center gap-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 hover:bg-red-100 disabled:opacity-50 transition-colors text-left min-h-[48px]"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                        <span className="flex flex-col">
                          <span className="font-semibold text-sm">Mark as Failed</span>
                          <span className="text-xs text-red-700/80">
                            Status only · Does not move Paystack funds
                          </span>
                        </span>
                      </button>
                    )}

                    {order.status !== "cancelled" && order.status !== "refunded" && (
                      <button
                        type="button"
                        onClick={() => openReversalModal("cancelled")}
                        disabled={updating}
                        className="w-full flex items-center gap-3 p-3 rounded-xl bg-stone-100 border border-stone-200 text-gray-800 hover:bg-stone-200 disabled:opacity-50 transition-colors text-left min-h-[48px]"
                      >
                        <XCircle className="w-4 h-4 shrink-0 text-gray-600" />
                        <span className="flex flex-col">
                          <span className="font-semibold text-sm">Cancel Order</span>
                          <span className="text-xs text-gray-600">
                            Choose whether to cancel only or also refund via Paystack
                          </span>
                        </span>
                      </button>
                    )}

                    {order.status !== "pending_payment" &&
                      order.refund_status !== "completed" && (
                        <button
                          type="button"
                          onClick={() => openReversalModal("refunded")}
                          disabled={updating}
                          className="w-full flex items-center gap-3 p-3 rounded-xl bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition-colors text-left min-h-[48px]"
                        >
                          <RotateCcw className="w-4 h-4 shrink-0" />
                          <span className="flex flex-col">
                            <span className="font-semibold text-sm">
                              Issue Paystack Refund (KSh {computeOrderPaidTotal(order).toLocaleString()})
                            </span>
                            <span className="text-xs text-amber-100">
                              Returns items + shipping + wrapping minus discounts
                            </span>
                          </span>
                        </button>
                      )}
                  </div>
                </div>
              )}

              <div className="mt-4 pt-4 border-t border-gray-200 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowReconcileModal(true)}
                  disabled={updating}
                  className="w-full flex items-center gap-3 p-3 rounded-xl bg-[#1A000A] text-white hover:opacity-90 disabled:opacity-50 transition-opacity text-left min-h-[48px]"
                >
                  <FileCheck2 className="w-4 h-4 shrink-0 text-[#E8C97A]" />
                  <span className="flex flex-col">
                    <span className="font-semibold text-sm">
                      Convert Status with Proof (Audit Log)
                    </span>
                    <span className="text-xs text-white/75">
                      e.g. Failed → Refunded, Pending → Paid via M-Pesa/Bank with ref &amp; screenshot
                    </span>
                  </span>
                </button>

                {reconciliations.length > 0 && (
                  <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Reconciliation Ledger ({reconciliations.length})
                    </p>
                    <div className="space-y-2">
                      {reconciliations.map((entry) => (
                        <div
                          key={entry.id}
                          className="rounded-lg bg-white border border-stone-200 p-2.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#1A000A]">
                              {entry.fromStatus} → {entry.toStatus}
                            </span>
                            {entry.amount > 0 && (
                              <span className="font-bold text-[#8A6216]">
                                KSh {entry.amount.toLocaleString()}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-gray-600">
                            {RECONCILIATION_METHOD_LABELS[entry.paymentMethod] || entry.paymentMethod} · Ref:{" "}
                            <span className="font-mono font-semibold text-[#1A000A]">
                              {entry.proofReference}
                            </span>
                          </p>
                          {entry.note && (
                            <p className="text-[11px] text-gray-500">{entry.note}</p>
                          )}
                          <div className="flex items-center justify-between text-[10px] text-gray-400 pt-0.5">
                            <span>{new Date(entry.createdAt).toLocaleString()}</span>
                            {entry.proofUrl && (
                              <a
                                href={entry.proofUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#9B1B5A] font-bold hover:underline"
                              >
                                View Proof ↗
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Rider Dispatch */}
            {order.status !== "delivered" && !isClosed && (
              <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
                    Driver Dispatch &amp; Live Tracking
                  </h2>
                  {!isUnpaid && (
                    <button
                      type="button"
                      onClick={() => setShowDispatchModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9B1B5A]/10 text-[#9B1B5A] text-xs font-bold hover:bg-[#9B1B5A]/20 transition-colors"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      {order.rider_token || order.rider_assignment ? "Attach / Swap Driver" : "Attach Driver"}
                    </button>
                  )}
                </div>

                {order.rider_assignment && (
                  <div className="mb-3 p-3 rounded-xl bg-[#FAF7F5] border border-stone-200 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-[#1A000A]">
                        Driver: {order.rider_assignment.riderName}
                      </p>
                      <p className="text-gray-500 font-mono">
                        {order.rider_assignment.riderPhone}
                        {order.rider_assignment.riderVehicle
                          ? ` · ${order.rider_assignment.riderVehicle}`
                          : ""}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10px] font-bold">
                      Assigned
                    </span>
                  </div>
                )}

                {order.rider_token || riderUrl ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-green-700 bg-green-50 p-3 rounded-xl">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4" />
                        <span className="font-medium">Dispatch link active</span>
                      </div>
                      <a
                        href={`/track/${order.id}/live?token=${order.rider_token || order.track_token}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-sm"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Live Map</span>
                        <ExternalLink className="w-3 h-3 opacity-70" />
                      </a>
                    </div>
                    {fullRiderUrl && (
                      <ShareSendPanel
                        compact
                        variant="light"
                        url={fullRiderUrl}
                        title="Send Rider Link via WhatsApp / Email"
                        defaultPhone={order.rider_assignment?.riderPhone ?? ""}
                        whatsappText={`🛵 TouchGift Delivery Dispatch — #${order.id.slice(0, 8)}\n\nGift: ${order.products?.name || "Curated Gift"}\nRecipient: ${order.recipient_name} (${order.recipient_phone})\n\nTap to view drop-off pin, start live GPS & mark Delivered:\n${fullRiderUrl}`}
                        emailSubject={`TouchGift Rider Dispatch — #${order.id.slice(0, 8)}`}
                      />
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowDispatchModal(true)}
                    disabled={updating || isUnpaid}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-[#9B1B5A] text-white rounded-xl font-semibold text-sm hover:bg-[#7A1345] transition-colors disabled:opacity-50 min-h-[46px]"
                  >
                    {isUnpaid ? (
                      <>
                        <Lock className="w-4 h-4" /> Locked Until Paystack Confirms Payment
                      </>
                    ) : (
                      <>
                        <Truck className="w-4 h-4" /> Attach Driver &amp; Generate Live Link
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Sidebar: Parties, Pricing Breakdown, Delivery Pin & Share Links */}
          <div className="space-y-4">
            {/* Parties */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                Sender & Recipient
              </h3>

              <div className="space-y-3 text-sm">
                <div className="p-3 rounded-xl bg-[#FAF7F5] border border-stone-200/80 space-y-1">
                  <p className="text-[10px] font-bold uppercase text-gray-400">Sender (Buyer)</p>
                  <p className="font-bold text-[#1A000A]">{order.sender_name || "Customer"}</p>
                  <p className="text-xs text-gray-600 font-mono">{order.sender_phone}</p>
                  <div className="flex gap-2 pt-1">
                    <a
                      href={`tel:${order.sender_phone}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold"
                    >
                      <Phone className="w-3 h-3" /> Call
                    </a>
                    {senderWa && (
                      <a
                        href={`https://wa.me/${senderWa}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold"
                      >
                        <MessageCircle className="w-3 h-3" /> WhatsApp
                      </a>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF7F5] border border-stone-200/80 space-y-1">
                  <p className="text-[10px] font-bold uppercase text-gray-400">Recipient</p>
                  <p className="font-bold text-[#1A000A]">{order.recipient_name}</p>
                  <p className="text-xs text-gray-600 font-mono">{order.recipient_phone}</p>
                  <div className="flex gap-2 pt-1">
                    <a
                      href={`tel:${order.recipient_phone}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold"
                    >
                      <Phone className="w-3 h-3" /> Call
                    </a>
                    {recipientWa && (
                      <a
                        href={`https://wa.me/${recipientWa}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold"
                      >
                        <MessageCircle className="w-3 h-3" /> WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Pricing & Discounts */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-2.5 text-xs">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
                Order Summary
              </h3>
              <div className="flex items-start gap-2.5 pb-2 border-b border-stone-100">
                <Gift className="w-4 h-4 text-[#9B1B5A] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sm text-[#1A000A]">
                    {order.quantity && order.quantity > 1 ? `${order.quantity}× ` : ""}
                    {order.products?.name || "TouchGift Item"}
                  </p>
                  <p className="text-gray-400">
                    {new Date(order.created_at).toLocaleString("en-KE", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Items Total</span>
                <span className="font-semibold">{formatKsh(order.total_amount)}</span>
              </div>
              {(order.price_breakdown?.wrappingCost ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-500">
                    Gift Wrapping ({order.price_breakdown?.wrappingLabel || "Wrap"})
                  </span>
                  <span className="font-semibold">
                    {formatKsh(order.price_breakdown!.wrappingCost)}
                  </span>
                </div>
              )}
              {order.price_breakdown ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Delivery Distance Fee</span>
                    <span className="font-semibold">
                      {order.price_breakdown.baseDeliveryFee > 0
                        ? formatKsh(order.price_breakdown.baseDeliveryFee)
                        : order.recipient_pin_requested
                        ? "Pin-Drop TBD"
                        : "Free (CBD)"}
                    </span>
                  </div>
                  {order.price_breakdown.slotExtraFee > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">
                        Time Slot ({order.price_breakdown.slotName || "Priority"})
                      </span>
                      <span className="font-semibold">
                        {formatKsh(order.price_breakdown.slotExtraFee)}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex justify-between">
                  <span className="text-gray-500">Shipping Fee</span>
                  <span className="font-semibold">
                    {order.shipping_fee > 0 ? formatKsh(order.shipping_fee) : "Pin-Drop / Free"}
                  </span>
                </div>
              )}
              {Number(order.gift_card_discount || 0) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Gift Card ({order.gift_card_code})</span>
                  <span>−{formatKsh(Number(order.gift_card_discount))}</span>
                </div>
              )}
              {Number(order.points_discount || 0) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Loyalty Points ({order.points_redeemed} pts)</span>
                  <span>−{formatKsh(Number(order.points_discount))}</span>
                </div>
              )}
              {Number(order.tier_discount || 0) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>VIP Tier Discount</span>
                  <span>−{formatKsh(Number(order.tier_discount))}</span>
                </div>
              )}
              <div className="border-t border-stone-200 pt-2.5 flex justify-between font-bold text-sm text-[#1A000A]">
                <span>Total Billed</span>
                <span>
                  {formatKsh(
                    liveTx?.amount ??
                      order.price_breakdown?.paidTotal ??
                      Math.max(
                        0,
                        Number(order.total_amount) +
                          Number(order.shipping_fee || 0) -
                          Number(order.gift_card_discount || 0) -
                          Number(order.points_discount || 0) -
                          Number(order.tier_discount || 0)
                      )
                  )}
                </span>
              </div>
            </div>

            {/* Delivery Pin & Pin-Drop Request */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 text-xs">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                Delivery Location & Time Slot
              </h3>
              {order.delivery_time_window && (
                <p className="px-3 py-2 rounded-xl bg-[#FAF7F5] border border-stone-200 font-semibold text-[#1A000A]">
                  Window: {order.delivery_time_window}
                </p>
              )}
              {order.delivery_lat && order.delivery_lng ? (
                <>
                  <div className="flex items-center gap-2 text-gray-700">
                    <MapPin className="w-4 h-4 text-red-500 shrink-0" />
                    <span>{order.delivery_landmark || "Exact GPS Pin Dropped"}</span>
                  </div>
                  <a
                    href={`https://www.google.com/maps?q=${order.delivery_lat},${order.delivery_lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-bold text-[#9B1B5A] hover:underline"
                  >
                    Open Pin in Google Maps <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </>
              ) : (
                <div className="space-y-2">
                  <p className="text-gray-600">
                    {order.delivery_landmark
                      ? `Landmark: ${order.delivery_landmark}`
                      : "Waiting for recipient GPS pin-drop"}
                  </p>
                  <button
                    type="button"
                    onClick={handleGeneratePinDrop}
                    className="w-full py-2.5 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 font-bold text-[#1A000A] min-h-[40px]"
                  >
                    Generate / Resend Pin-Drop Link
                  </button>
                  {pinDropLink && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => copyText("pindrop", pinDropLink.url)}
                        className="flex-1 py-2 rounded-lg bg-[#1A000A] text-white font-bold"
                      >
                        {copiedKey === "pindrop" ? "Copied!" : "Copy Pin Link"}
                      </button>
                      <a
                        href={pinDropLink.wa}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2 rounded-lg bg-[#25D366] text-white font-bold text-center"
                      >
                        WhatsApp Pin
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Customer Tracking Shortcuts */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-2 text-xs">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                Share & Customer View
              </h3>
              <Link
                href={`/orders/${order.id}`}
                target="_blank"
                className="flex items-center justify-between w-full p-2.5 rounded-xl text-gray-700 bg-stone-50 hover:bg-stone-100 font-semibold min-h-[40px]"
              >
                <span className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#9B1B5A]" /> Open Customer Order Page
                </span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() =>
                  copyText("cust", `${window.location.origin}/orders/${order.id}`)
                }
                className="flex items-center justify-between w-full p-2.5 rounded-xl text-gray-700 bg-stone-50 hover:bg-stone-100 font-semibold min-h-[40px]"
              >
                <span className="flex items-center gap-2">
                  <Copy className="w-4 h-4 text-[#B8872A]" />
                  {copiedKey === "cust" ? "Tracking Link Copied!" : "Copy Customer Tracking Link"}
                </span>
              </button>
              <button
                type="button"
                disabled={deletingOrder}
                onClick={handleDeleteOrder}
                className="flex items-center justify-center gap-2 w-full p-2.5 rounded-xl text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 font-bold min-h-[40px] transition-colors disabled:opacity-50"
              >
                {deletingOrder ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                Delete Order
              </button>
            </div>
          </div>
        </div>
      </div>

      {reversalModal && order && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Order #{order.id.slice(0, 8)}
                </p>
                <h3 className="font-display text-lg font-bold text-[#1A000A]">
                  {reversalModal.mode === "failed"
                    ? "Mark Order as Failed?"
                    : reversalModal.mode === "cancelled"
                    ? "Cancel Order"
                    : "Confirm Paystack Refund"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReversalModal(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-stone-100 hover:text-gray-700"
                aria-label="Close modal"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {reversalModal.mode === "failed" && (
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 text-xs text-gray-700 leading-relaxed">
                <p className="font-semibold text-[#1A000A] mb-1">No money will be moved</p>
                <p>
                  This only updates the order status to <strong>Failed</strong>. Paystack will{" "}
                  <strong>not</strong> be asked to refund the customer automatically. If you need
                  to return money later, use <strong>Issue Paystack Refund</strong>.
                </p>
              </div>
            )}

            {reversalModal.mode === "cancelled" && (
              <div className="space-y-3">
                <p className="text-xs text-gray-600">
                  Choose whether cancelling this order should also trigger a real-money Paystack
                  refund:
                </p>
                <label className="flex items-start gap-3 p-3 rounded-xl border border-stone-200 cursor-pointer hover:bg-stone-50">
                  <input
                    type="radio"
                    name="cancelRefundMode"
                    checked={!refundViaPaystack}
                    onChange={() => setRefundViaPaystack(false)}
                    className="mt-0.5 accent-[#9B1B5A]"
                  />
                  <span className="text-xs">
                    <span className="block font-bold text-[#1A000A]">
                      Cancel only (keep payment / settle offline)
                    </span>
                    <span className="text-gray-500">
                      Marks order cancelled without calling Paystack.
                    </span>
                  </span>
                </label>
                {order.status !== "pending_payment" && order.refund_status !== "completed" && (
                  <label className="flex items-start gap-3 p-3 rounded-xl border border-amber-200 bg-amber-50/50 cursor-pointer hover:bg-amber-50">
                    <input
                      type="radio"
                      name="cancelRefundMode"
                      checked={refundViaPaystack}
                      onChange={() => setRefundViaPaystack(true)}
                      className="mt-0.5 accent-amber-600"
                    />
                    <span className="text-xs">
                      <span className="block font-bold text-amber-950">
                        Cancel &amp; refund KSh {computeOrderPaidTotal(order).toLocaleString()} via Paystack
                      </span>
                      <span className="text-amber-800">
                        Includes items + shipping + wrapping minus discounts.
                      </span>
                    </span>
                  </label>
                )}
              </div>
            )}

            {(reversalModal.mode === "refunded" ||
              (reversalModal.mode === "cancelled" && refundViaPaystack)) && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2.5 text-xs">
                <div className="flex justify-between text-amber-900">
                  <span>Items subtotal</span>
                  <span className="font-semibold">KSh {Number(order.total_amount).toLocaleString()}</span>
                </div>
                {Number(order.shipping_fee) > 0 && (
                  <div className="flex justify-between text-amber-900">
                    <span>Delivery / Shipping fee</span>
                    <span className="font-semibold">+ KSh {Number(order.shipping_fee).toLocaleString()}</span>
                  </div>
                )}
                {Number(order.price_breakdown?.wrappingCost ?? 0) > 0 && (
                  <div className="flex justify-between text-amber-900">
                    <span>Gift wrapping</span>
                    <span className="font-semibold">
                      + KSh {Number(order.price_breakdown?.wrappingCost ?? 0).toLocaleString()}
                    </span>
                  </div>
                )}
                {Number(order.tier_discount ?? 0) +
                  Number(order.points_discount ?? 0) +
                  Number(order.gift_card_discount ?? 0) >
                  0 && (
                  <div className="flex justify-between text-emerald-800">
                    <span>Discounts / Gift card</span>
                    <span className="font-semibold">
                      - KSh{" "}
                      {(
                        Number(order.tier_discount ?? 0) +
                        Number(order.points_discount ?? 0) +
                        Number(order.gift_card_discount ?? 0)
                      ).toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-amber-200 flex items-center justify-between gap-3">
                  <label htmlFor="refund-amount-input" className="font-bold text-amber-950">
                    Refund amount (KES)
                  </label>
                  <input
                    id="refund-amount-input"
                    type="number"
                    min={1}
                    max={computeOrderPaidTotal(order) || undefined}
                    value={customRefundAmount}
                    onChange={(e) => setCustomRefundAmount(e.target.value)}
                    className="w-32 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-right font-bold text-[#1A000A] focus:outline-none focus:border-[#9B1B5A]"
                  />
                </div>
                <p className="text-[11px] text-amber-900 leading-relaxed">
                  Paystack will immediately queue this refund back to the customer&apos;s M-Pesa/card.
                </p>
              </div>
            )}

            {order.gift_card_code && Number(order.gift_card_discount ?? 0) > 0 && (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                Gift card <strong>{order.gift_card_code}</strong> will also be credited back{" "}
                <strong>KSh {Number(order.gift_card_discount).toLocaleString()}</strong>.
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={updating}
                onClick={() => setReversalModal(null)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-bold text-gray-700 hover:bg-stone-50"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={updating}
                onClick={() => {
                  const parsedAmount = Number(customRefundAmount);
                  const shouldRefund =
                    reversalModal.mode === "refunded" ||
                    (reversalModal.mode === "cancelled" && refundViaPaystack);
                  void updateStatus(reversalModal.mode, {
                    issueRefund: shouldRefund,
                    ...(shouldRefund && Number.isFinite(parsedAmount) && parsedAmount > 0
                      ? { refundAmount: Math.round(parsedAmount) }
                      : {}),
                  });
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 disabled:opacity-50 ${
                  reversalModal.mode === "failed"
                    ? "bg-red-600 hover:bg-red-700"
                    : reversalModal.mode === "refunded" || refundViaPaystack
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-gray-800 hover:bg-gray-900"
                }`}
              >
                {updating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {reversalModal.mode === "failed"
                  ? "Confirm Failed"
                  : reversalModal.mode === "cancelled" && !refundViaPaystack
                  ? "Confirm Cancel Only"
                  : `Confirm Refund (KSh ${Number(customRefundAmount || 0).toLocaleString()})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {showReconcileModal && order && (
        <ReconcileStatusModal
          order={{
            id: order.id,
            status: order.status,
            paidTotal: computeOrderPaidTotal(order),
          }}
          onClose={() => setShowReconcileModal(false)}
          onReconciled={(entries, toStatus) => {
            setReconciliations(entries);
            setNotice(`Order status converted to ${toStatus} and proof recorded in the audit ledger.`);
            void fetchOrder();
          }}
        />
      )}

      {showResolutionModal && order && (
        <ConciergeResolutionModal
          order={{
            id: order.id,
            sender_name: order.sender_name,
            sender_phone: order.sender_phone,
            recipient_name: order.recipient_name,
            total_amount: order.total_amount,
            product_name: order.products?.name ?? null,
          }}
          onClose={() => setShowResolutionModal(false)}
          onSaved={() => {
            setNotice("Concierge swap & resolution link saved. Send it to the customer on WhatsApp!");
          }}
        />
      )}

      {showDispatchModal && order && (
        <DriverDispatchModal
          order={{
            id: order.id,
            recipient_name: order.recipient_name,
            recipient_phone: order.recipient_phone,
            product_name: order.products?.name ?? null,
            rider_token: order.rider_token,
            rider_assignment: order.rider_assignment ?? null,
          }}
          onClose={() => setShowDispatchModal(false)}
          onDispatched={({ riderToken, riderUrl: nextRiderUrl, riderAssignment }) => {
            setRiderUrl(nextRiderUrl);
            setOrder((prev) =>
              prev
                ? {
                    ...prev,
                    status: "dispatched",
                    rider_token: riderToken,
                    rider_assignment: riderAssignment,
                  }
                : null
            );
            setNotice(
              `Order dispatched${
                riderAssignment?.riderName ? ` with ${riderAssignment.riderName}` : ""
              }. Share the GPS link with the driver above.`
            );
          }}
        />
      )}
    </AdminShell>
  );
}
