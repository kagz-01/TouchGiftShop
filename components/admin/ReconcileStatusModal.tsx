"use client";

import { useState } from "react";
import {
  Camera,
  FileCheck2,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  OrderReconciliationEntry,
  ReconciliationMethod,
} from "@/lib/order-reconciliation";

interface ReconcileStatusModalProps {
  order: {
    id: string;
    status: string;
    paidTotal: number;
  };
  onClose: () => void;
  onReconciled: (entries: OrderReconciliationEntry[], toStatus: string) => void;
}

const TARGET_STATUS_OPTIONS = [
  { value: "refunded", label: "Refunded (Settled)" },
  { value: "processing", label: "Processing (Paid)" },
  { value: "cancelled", label: "Cancelled" },
  { value: "failed", label: "Failed" },
  { value: "wrapped", label: "Wrapped & Ready" },
  { value: "dispatched", label: "Dispatched" },
  { value: "delivered", label: "Delivered" },
  { value: "pending_payment", label: "Pending Payment" },
];

export const RECONCILIATION_METHOD_LABELS: Record<ReconciliationMethod, string> = {
  mpesa_manual: "M-Pesa (Manual / Till / Send Money)",
  paystack: "Paystack Dashboard",
  bank_transfer: "Bank Transfer",
  wallet: "TouchGift Wallet",
  gift_card: "Gift Card Credit",
  cash: "Cash",
  other: "Other",
};

export function ReconcileStatusModal({
  order,
  onClose,
  onReconciled,
}: ReconcileStatusModalProps) {
  const defaultTarget =
    order.status === "failed"
      ? "refunded"
      : order.status === "pending_payment"
      ? "processing"
      : "refunded";

  const [toStatus, setToStatus] = useState(defaultTarget);
  const [paymentMethod, setPaymentMethod] = useState<ReconciliationMethod>("mpesa_manual");
  const [proofReference, setProofReference] = useState("");
  const [amount, setAmount] = useState(String(order.paidTotal || 0));
  const [note, setNote] = useState("");
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleUploadProof = async (file: File) => {
    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "reconciliation-proofs");
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.url) {
        setError(json.error || "Could not upload proof screenshot");
        return;
      }
      setProofUrl(json.url);
    } catch {
      setError("Network error uploading screenshot");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proofReference.trim()) {
      setError("Please enter a Transaction / Proof Reference (e.g. M-Pesa code).");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/reconcile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toStatus,
          paymentMethod,
          proofReference: proofReference.trim(),
          amount: Number(amount) || 0,
          proofUrl,
          note: note.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Failed to save reconciliation");
        return;
      }
      onReconciled(json.entries ?? [], toStatus);
      onClose();
    } catch {
      setError("Network error saving reconciliation");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-stone-200 max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A6216] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Audit-Logged Conversion · #{order.id.slice(0, 8)}
            </p>
            <h3 className="font-display text-lg font-bold text-[#1A000A]">
              Convert Status &amp; Record Proof
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:bg-stone-100 hover:text-gray-700"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-gray-600 bg-stone-50 border border-stone-200 rounded-xl p-3">
          Converts order from <strong>{order.status}</strong> without triggering a new Paystack
          charge or refund. Every conversion is permanently recorded in the order ledger and audit log.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
              Convert To Status
            </label>
            <select
              value={toStatus}
              onChange={(e) => setToStatus(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-[#FAF7F5] px-3 py-2 text-xs font-semibold text-[#1A000A] focus:outline-none focus:border-[#9B1B5A]"
            >
              {TARGET_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
              Amount (KES)
            </label>
            <input
              type="number"
              min={0}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-[#FAF7F5] px-3 py-2 text-xs font-semibold text-[#1A000A] focus:outline-none focus:border-[#9B1B5A]"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
            Payment / Settlement Method
          </label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as ReconciliationMethod)}
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F5] px-3 py-2 text-xs font-semibold text-[#1A000A] focus:outline-none focus:border-[#9B1B5A]"
          >
            {Object.entries(RECONCILIATION_METHOD_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
            Transaction / Proof Reference <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            required
            value={proofReference}
            onChange={(e) => setProofReference(e.target.value)}
            placeholder="e.g. UA82K9X12M or Paystack Refund ID"
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F5] px-3 py-2 text-xs text-[#1A000A] focus:outline-none focus:border-[#9B1B5A]"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
            Proof Screenshot / Receipt (optional)
          </label>
          <label className="flex items-center justify-center gap-2 p-2.5 rounded-xl border border-dashed border-stone-300 bg-[#FAF7F5] hover:bg-stone-100 cursor-pointer text-xs font-semibold text-gray-700">
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#9B1B5A]" />
            ) : proofUrl ? (
              <FileCheck2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <Camera className="w-4 h-4 text-gray-500" />
            )}
            <span>
              {uploading
                ? "Uploading proof..."
                : proofUrl
                ? "Screenshot uploaded ✓ (Click to replace)"
                : "Upload M-Pesa / Bank / Paystack Screenshot"}
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUploadProof(file);
              }}
            />
          </label>
        </div>

        <div>
          <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
            Reason / Audit Note
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Sent remaining KES 150 via M-Pesa after Paystack refunded KES 1,540."
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F5] p-2.5 text-xs text-[#1A000A] focus:outline-none focus:border-[#9B1B5A]"
          />
        </div>

        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-bold text-gray-700 hover:bg-stone-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || uploading}
            className="px-4 py-2 rounded-xl bg-[#1A000A] text-white text-xs font-bold hover:opacity-95 disabled:opacity-50 inline-flex items-center gap-2"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save Proof &amp; Convert
          </button>
        </div>
      </form>
    </div>
  );
}
