"use client";

import { useState, useEffect } from "react";
import {
  Truck,
  X,
  UserCheck,
  Loader2,
  CheckCircle2,
  Navigation,
  ExternalLink,
  AlertCircle,
} from "lucide-react";
import { ShareSendPanel } from "@/components/ui/ShareSendPanel";

export interface FleetRiderOption {
  id: string;
  name: string;
  phone: string;
  vehicle?: string;
}

export interface DispatchAssignment {
  orderId: string;
  riderName: string;
  riderPhone: string;
  riderVehicle?: string;
  assignedAt: string;
}

interface DriverDispatchModalProps {
  order: {
    id: string;
    recipient_name: string;
    recipient_phone?: string;
    product_name?: string | null;
    rider_token?: string | null;
    rider_assignment?: DispatchAssignment | null;
  };
  onClose: () => void;
  onDispatched: (result: {
    orderId: string;
    riderToken: string;
    riderUrl: string;
    riderAssignment: DispatchAssignment | null;
  }) => void;
}

export function DriverDispatchModal({
  order,
  onClose,
  onDispatched,
}: DriverDispatchModalProps) {
  const [riders, setRiders] = useState<FleetRiderOption[]>([]);
  const [riderName, setRiderName] = useState(order.rider_assignment?.riderName ?? "");
  const [riderPhone, setRiderPhone] = useState(order.rider_assignment?.riderPhone ?? "");
  const [riderVehicle, setRiderVehicle] = useState(order.rider_assignment?.riderVehicle ?? "");
  const [saveRider, setSaveRider] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [dispatchedUrl, setDispatchedUrl] = useState(() => {
    if (!order.rider_token) return "";
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://touchgiftshop.co.ke";
    return `${origin}/rider?orderId=${order.id}&token=${order.rider_token}`;
  });
  const [activeToken, setActiveToken] = useState(order.rider_token ?? "");

  useEffect(() => {
    fetch("/api/admin/riders")
      .then((r) => (r.ok ? r.json() : { riders: [] }))
      .then((d) => setRiders(Array.isArray(d.riders) ? d.riders : []))
      .catch(() => {});
  }, []);

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!riderName.trim() && !riderPhone.trim()) {
      setError("Enter the driver name or WhatsApp number before dispatching.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/orders/${order.id}/dispatch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          riderName: riderName.trim(),
          riderPhone: riderPhone.trim(),
          riderVehicle: riderVehicle.trim() || undefined,
          saveRider,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not dispatch order.");
        return;
      }
      const origin =
        typeof window !== "undefined" ? window.location.origin : "https://touchgiftshop.co.ke";
      const localUrl = `${origin}/rider?orderId=${order.id}&token=${data.riderToken}`;
      setActiveToken(data.riderToken);
      setDispatchedUrl(localUrl);
      onDispatched({
        orderId: order.id,
        riderToken: data.riderToken,
        riderUrl: localUrl,
        riderAssignment: data.riderAssignment ?? null,
      });
    } catch {
      setError("Network error while dispatching order.");
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappText =
    `🛵 TouchGift Dispatch — Order #${order.id.slice(0, 8)}\n\n` +
    `Hi ${riderName.trim() || "Rider"},\n` +
    `Gift: ${order.product_name || "Curated Gift"}\n` +
    `Recipient: ${order.recipient_name}${order.recipient_phone ? ` (${order.recipient_phone})` : ""}\n\n` +
    `Open this link to view the drop-off pin, start live GPS tracking, and mark Delivered:\n${dispatchedUrl}`;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#9B1B5A]/10 flex items-center justify-center">
              <Truck className="w-4 h-4 text-[#9B1B5A]" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-[#1A000A]">
                {dispatchedUrl ? "Driver Attached & Dispatched" : "Attach Driver & Mark Dispatched"}
              </h3>
              <p className="text-xs text-gray-500">
                #{order.id.slice(0, 8)} · To {order.recipient_name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-gray-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {riders.length > 0 && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
                Quick-Pick Saved Rider
              </p>
              <div className="flex flex-wrap gap-2">
                {riders.map((r) => {
                  const selected =
                    riderPhone.replace(/\D/g, "") === r.phone.replace(/\D/g, "") &&
                    riderPhone.length > 0;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setRiderName(r.name);
                        setRiderPhone(r.phone);
                        setRiderVehicle(r.vehicle || "");
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${
                        selected
                          ? "border-[#9B1B5A] bg-[#9B1B5A] text-white"
                          : "border-stone-200 bg-[#FAF7F5] text-[#1A000A] hover:border-[#9B1B5A]/50"
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{r.name}</span>
                      {r.vehicle && <span className="opacity-70">· {r.vehicle}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <form onSubmit={handleDispatch} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Driver / Rider Name *
                </label>
                <input
                  type="text"
                  required
                  value={riderName}
                  onChange={(e) => setRiderName(e.target.value)}
                  placeholder="e.g. Peter Kamau"
                  className="w-full border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#9B1B5A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Driver WhatsApp / Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={riderPhone}
                  onChange={(e) => setRiderPhone(e.target.value)}
                  placeholder="e.g. 0712 345 678"
                  className="w-full border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#9B1B5A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Vehicle / Plate / Courier <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <input
                type="text"
                value={riderVehicle}
                onChange={(e) => setRiderVehicle(e.target.value)}
                placeholder="e.g. Boda KMFA 123X · Uber Connect"
                className="w-full border border-stone-200 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:border-[#9B1B5A]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveRider}
                onChange={(e) => setSaveRider(e.target.checked)}
                className="rounded border-gray-300 text-[#9B1B5A] focus:ring-[#9B1B5A]"
              />
              Save driver to quick-pick fleet for future orders
            </label>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#9B1B5A] hover:bg-[#7A1345] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Assigning Driver...
                </>
              ) : dispatchedUrl ? (
                <>
                  <CheckCircle2 className="w-4 h-4" /> Update Assigned Driver
                </>
              ) : (
                <>
                  <Truck className="w-4 h-4" /> Attach Driver &amp; Mark Dispatched
                </>
              )}
            </button>
          </form>

          {dispatchedUrl && (
            <div className="space-y-3 pt-2 border-t border-stone-100">
              <ShareSendPanel
                compact
                variant="light"
                url={dispatchedUrl}
                title="Send Drop-off & GPS Link to Driver"
                defaultPhone={riderPhone}
                whatsappText={whatsappText}
                emailSubject={`TouchGift Dispatch Link — Order #${order.id.slice(0, 8)}`}
                emailBody={whatsappText}
              />
              {activeToken && (
                <a
                  href={`/track/${order.id}/live?token=${activeToken}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 w-full py-2.5 bg-stone-100 hover:bg-stone-200 text-[#1A000A] rounded-xl text-xs font-bold transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5 text-blue-600" />
                  Preview Live Customer Tracking Map
                  <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
