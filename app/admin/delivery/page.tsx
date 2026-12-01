"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { formatKsh } from "@/lib/utils";
import {
  Truck,
  MapPin,
  Clock,
  Plus,
  Trash2,
  Save,
  ExternalLink,
  Loader2,
  Eye,
  EyeOff,
} from "lucide-react";

interface DeliverySlot {
  id: string;
  slot_name: string;
  slot_key: string;
  description: string | null;
  start_hour: number;
  end_hour: number;
  extra_fee: number;
  max_orders_per_day: number;
  is_active: boolean;
}

interface RiderOrder {
  id: string;
  recipient_name: string;
  recipient_phone: string;
  total_amount: number;
  rider_token: string | null;
  delivery_lat: number | null;
  created_at: string;
  products?: { name?: string } | null;
}

interface PinOrder {
  id: string;
  status: string;
  recipient_name: string;
  recipient_phone: string;
  total_amount: number;
  created_at: string;
  products?: { name?: string } | null;
}

export default function AdminDeliveryPage() {
  const [slots, setSlots] = useState<DeliverySlot[]>([]);
  const [dispatched, setDispatched] = useState<RiderOrder[]>([]);
  const [pendingPins, setPendingPins] = useState<PinOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [newName, setNewName] = useState("");
  const [newStart, setNewStart] = useState(9);
  const [newEnd, setNewEnd] = useState(12);
  const [newFee, setNewFee] = useState(0);
  const [newMax, setNewMax] = useState(25);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/delivery");
      const data = await res.json();
      setSlots(data.slots ?? []);
      setDispatched(data.dispatched ?? []);
      setPendingPins(data.pendingPins ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/admin/delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slot_name: newName.trim(),
          start_hour: newStart,
          end_hour: newEnd,
          extra_fee: newFee,
          max_orders_per_day: newMax,
        }),
      });
      if (res.ok) {
        setNewName("");
        loadData();
      } else {
        const d = await res.json().catch(() => ({}));
        alert(d.error || "Could not add delivery slot");
      }
    } finally {
      setCreating(false);
    }
  };

  const handleSaveSlot = async (slot: DeliverySlot, patch?: Partial<DeliverySlot>) => {
    setSavingId(slot.id);
    try {
      const res = await fetch("/api/admin/delivery", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: slot.id,
          slot_name: patch?.slot_name ?? slot.slot_name,
          start_hour: patch?.start_hour ?? slot.start_hour,
          end_hour: patch?.end_hour ?? slot.end_hour,
          extra_fee: patch?.extra_fee ?? Number(slot.extra_fee),
          max_orders_per_day: patch?.max_orders_per_day ?? slot.max_orders_per_day,
          is_active: patch?.is_active !== undefined ? patch.is_active : slot.is_active,
        }),
      });
      if (res.ok) loadData();
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteSlot = async (slot: DeliverySlot) => {
    if (!confirm(`Delete slot "${slot.slot_name}"?`)) return;
    await fetch(`/api/admin/delivery?id=${slot.id}`, { method: "DELETE" });
    setSlots((prev) => prev.filter((s) => s.id !== slot.id));
  };

  return (
    <AdminShell
      title="Delivery Windows, Riders & Pin-Drops"
      subtitle="Control checkout time slots, monitor live rider dispatches & follow up pending recipient pins"
    >
      {/* Active Riders & Pin Drops Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold text-lg text-[#1A000A] flex items-center gap-2">
              <Truck className="w-4 h-4 text-orange-600" />
              Active Rider Dispatches ({dispatched.length})
            </h2>
            <Link href="/admin/orders" className="text-xs font-semibold text-[#9B1B5A] hover:underline">
              All orders →
            </Link>
          </div>
          {dispatched.length === 0 ? (
            <p className="text-xs text-gray-400 py-4">No orders currently dispatched with riders.</p>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {dispatched.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF7F5] border border-stone-200 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 truncate">
                      {o.recipient_name} · {o.products?.name || "Gift Order"}
                    </p>
                    <p className="text-gray-500">
                      {o.recipient_phone} · {formatKsh(o.total_amount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {o.rider_token && (
                      <Link
                        href={`/rider?token=${o.rider_token}`}
                        target="_blank"
                        className="px-2.5 py-1 rounded-lg bg-orange-100 text-orange-800 font-bold"
                      >
                        Rider Link
                      </Link>
                    )}
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="p-1.5 rounded-lg bg-white border border-stone-200 text-gray-700"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
          <h2 className="font-display font-bold text-lg text-[#1A000A] flex items-center gap-2 mb-3">
            <MapPin className="w-4 h-4 text-[#9B1B5A]" />
            Awaiting Recipient GPS Pin ({pendingPins.length})
          </h2>
          {pendingPins.length === 0 ? (
            <p className="text-xs text-gray-400 py-4">No recipient pin-drop requests pending.</p>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {pendingPins.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF7F5] border border-stone-200 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 truncate">
                      {o.recipient_name} ({o.status})
                    </p>
                    <p className="text-gray-500">
                      {o.recipient_phone} · {o.products?.name || "Gift"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={`/pin-drop/${o.id}`}
                      target="_blank"
                      className="px-2.5 py-1 rounded-lg bg-rose-100 text-[#9B1B5A] font-bold"
                    >
                      Pin Link
                    </Link>
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="p-1.5 rounded-lg bg-white border border-stone-200"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Delivery Slots Builder */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-lg text-[#1A000A] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#9B1B5A]" />
              Checkout Delivery Slots
            </h2>
            <p className="text-xs text-gray-500">
              Time windows & surcharge pricing offered to customers at checkout
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreateSlot}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-4 rounded-xl bg-[#FAF7F5] border border-stone-200 items-end"
        >
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-bold text-gray-600 mb-1">Slot Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Morning Express (9AM – 12PM)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-gray-600 mb-1">Start Hour</label>
            <input
              type="number"
              min={0}
              max={23}
              value={newStart}
              onChange={(e) => setNewStart(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-gray-600 mb-1">End Hour</label>
            <input
              type="number"
              min={1}
              max={24}
              value={newEnd}
              onChange={(e) => setNewEnd(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-gray-600 mb-1">Extra Fee (KES)</label>
            <input
              type="number"
              min={0}
              value={newFee}
              onChange={(e) => setNewFee(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={creating}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold hover:bg-[#7A1345]"
            >
              {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Add Slot
            </button>
          </div>
        </form>

        {/* Mobile Delivery Slot Cards */}
        <div className="md:hidden space-y-3">
          {loading ? (
            <p className="py-6 text-center text-xs text-gray-400">Loading delivery slots…</p>
          ) : slots.length === 0 ? (
            <p className="py-6 text-center text-xs text-gray-400">
              No delivery slots configured yet. Add one above.
            </p>
          ) : (
            slots.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-stone-200 bg-[#FAF7F5] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-gray-600">
                    {String(s.start_hour).padStart(2, "0")}:00 – {String(s.end_hour).padStart(2, "0")}:00
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSaveSlot(s, { is_active: !s.is_active })}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold min-h-[32px] ${
                      s.is_active ? "bg-emerald-50 text-emerald-700" : "bg-stone-200 text-gray-600"
                    }`}
                  >
                    {s.is_active ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    {s.is_active ? "Active" : "Paused"}
                  </button>
                </div>
                <input
                  type="text"
                  value={s.slot_name}
                  onChange={(e) =>
                    setSlots((prev) =>
                      prev.map((x) => (x.id === s.id ? { ...x, slot_name: e.target.value } : x))
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold min-h-[40px]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">
                      Extra Fee (KES)
                    </label>
                    <input
                      type="number"
                      value={s.extra_fee}
                      onChange={(e) =>
                        setSlots((prev) =>
                          prev.map((x) =>
                            x.id === s.id ? { ...x, extra_fee: Number(e.target.value) || 0 } : x
                          )
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold min-h-[40px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">
                      Daily Cap
                    </label>
                    <input
                      type="number"
                      value={s.max_orders_per_day}
                      onChange={(e) =>
                        setSlots((prev) =>
                          prev.map((x) =>
                            x.id === s.id
                              ? { ...x, max_orders_per_day: Number(e.target.value) || 1 }
                              : x
                          )
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs min-h-[40px]"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={savingId === s.id}
                    onClick={() => handleSaveSlot(s)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#1A000A] text-white text-xs font-bold hover:bg-[#9B1B5A] min-h-[42px]"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Slot
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSlot(s)}
                    className="p-2.5 rounded-xl border border-stone-200 bg-white text-gray-500 hover:text-red-600 min-h-[42px] min-w-[42px] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-left font-bold uppercase tracking-wider text-gray-500">
                <th className="py-2.5 px-3">Slot Label</th>
                <th className="py-2.5 px-3">Hours</th>
                <th className="py-2.5 px-3">Fee (KES)</th>
                <th className="py-2.5 px-3">Daily Cap</th>
                <th className="py-2.5 px-3 text-center">Active</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-400">
                    Loading delivery slots…
                  </td>
                </tr>
              ) : slots.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-400">
                    No delivery slots configured yet. Add one above.
                  </td>
                </tr>
              ) : (
                slots.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        value={s.slot_name}
                        onChange={(e) =>
                          setSlots((prev) =>
                            prev.map((x) => (x.id === s.id ? { ...x, slot_name: e.target.value } : x))
                          )
                        }
                        className="w-full min-w-[180px] px-2.5 py-1.5 rounded-lg border border-stone-200 font-semibold"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono text-gray-700">
                      {String(s.start_hour).padStart(2, "0")}:00 – {String(s.end_hour).padStart(2, "0")}:00
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        value={s.extra_fee}
                        onChange={(e) =>
                          setSlots((prev) =>
                            prev.map((x) =>
                              x.id === s.id ? { ...x, extra_fee: Number(e.target.value) || 0 } : x
                            )
                          )
                        }
                        className="w-24 px-2 py-1 rounded-lg border border-stone-200 font-bold"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        value={s.max_orders_per_day}
                        onChange={(e) =>
                          setSlots((prev) =>
                            prev.map((x) =>
                              x.id === s.id
                                ? { ...x, max_orders_per_day: Number(e.target.value) || 1 }
                                : x
                            )
                          )
                        }
                        className="w-20 px-2 py-1 rounded-lg border border-stone-200"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleSaveSlot(s, { is_active: !s.is_active })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold ${
                          s.is_active ? "bg-emerald-50 text-emerald-700" : "bg-stone-200 text-gray-600"
                        }`}
                      >
                        {s.is_active ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        {s.is_active ? "Active" : "Paused"}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={savingId === s.id}
                          onClick={() => handleSaveSlot(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1A000A] text-white font-bold hover:bg-[#9B1B5A]"
                        >
                          <Save className="w-3 h-3" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSlot(s)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
