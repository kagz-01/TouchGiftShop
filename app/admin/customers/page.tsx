"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import AdminShell from "@/components/admin/AdminShell";
import { formatKsh } from "@/lib/utils";
import {
  Users,
  Gift,
  Search,
  Mail,
  KeyRound,
  UserCheck,
  UserX,
  Trash2,
  Edit3,
  Download,
  Send,
  Copy,
  Check,
  MessageCircle,
  Sparkles,
  Loader2,
  X,
  AlertTriangle,
  Tag,
} from "lucide-react";

interface CustomerAccount {
  id: string;
  fullName: string;
  username: string | null;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  adminLabel: string;
  adminNotes: string;
  marketingOptOut: boolean;
  provider: string;
  emailConfirmed: boolean;
  isBanned: boolean;
  ordersCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  createdAt: string;
  lastSignInAt: string | null;
}

interface OrderRecipient {
  key: string;
  recipientName: string;
  recipientPhone: string;
  lastAddress: string | null;
  ordersCount: number;
  totalGifted: number;
  lastGiftAt: string;
  lastSenderName: string | null;
  adminLabel: string;
  relationship: string;
  adminNote: string;
}

interface CustomersPayload {
  accounts: CustomerAccount[];
  recipients: OrderRecipient[];
  stats: {
    totalAccounts: number;
    subscribedEmailCount: number;
    suspendedCount: number;
    totalRecipients: number;
  };
  emailProvider: {
    resendConfigured: boolean;
    sendgridConfigured: boolean;
  };
}

type DirectoryTab = "accounts" | "recipients";

const FESTIVE_PRESETS = [
  {
    id: "festive",
    label: "Christmas & New Year",
    subject: "Festive Luxury Gift Hampers Are Here — Same-Day Nairobi Delivery 🎁",
    message:
      "Celebrate the festive season with TouchGift's curated Christmas hampers, artisan chocolates, fine wines & personalized keepsakes.\n\nOrder before 4:30 PM for same-day Nairobi dispatch or schedule ahead for your family, friends & corporate clients.",
    ctaLabel: "Shop Festive Hampers",
    ctaPath: "/shop?category=gift-sets",
  },
  {
    id: "valentine",
    label: "Valentine's & Romance",
    subject: "Make Valentine's Unforgettable with Fresh Flowers & Curated Gifts 🌹",
    message:
      "Surprise someone special with same-day Nairobi flower bouquets, luxury fragrances, personalized mugs, and custom gift boxes.\n\nAnonymous gifting & custom gift notes included at checkout.",
    ctaLabel: "Explore Romantic Gifts",
    ctaPath: "/shop?occasion=romantic",
  },
  {
    id: "corporate",
    label: "Year-End Corporate",
    subject: "Branded Client & Team Hampers — Bulk Pricing Across Kenya",
    message:
      "Thank your top clients and team members with custom-branded TouchGift hampers, proforma invoices & multi-address Nairobi dispatch.\n\nBuild your bespoke corporate brief online in under 3 minutes.",
    ctaLabel: "Open Corporate Studio",
    ctaPath: "/corporate",
  },
];

function cleanWaPhone(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) return `254${digits.slice(1)}`;
  return digits;
}

export default function AdminCustomersPage() {
  const [data, setData] = useState<CustomersPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<DirectoryTab>("accounts");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Modals
  const [editingAccount, setEditingAccount] = useState<CustomerAccount | null>(null);
  const [accountForm, setAccountForm] = useState({
    fullName: "",
    username: "",
    phone: "",
    adminLabel: "",
    adminNotes: "",
    marketingOptOut: false,
  });

  const [editingRecipient, setEditingRecipient] = useState<OrderRecipient | null>(null);
  const [recipientForm, setRecipientForm] = useState({
    label: "",
    relationship: "",
    note: "",
  });

  const [resetResult, setResetResult] = useState<{
    account: CustomerAccount;
    actionLink: string;
    emailed: boolean;
    emailError?: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState<CustomerAccount | null>(null);
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [campaignForm, setCampaignForm] = useState({
    subject: FESTIVE_PRESETS[0].subject,
    message: FESTIVE_PRESETS[0].message,
    ctaLabel: FESTIVE_PRESETS[0].ctaLabel,
    ctaPath: FESTIVE_PRESETS[0].ctaPath,
    audience: "selected" as "selected" | "all_subscribed",
  });

  const [busyKey, setBusyKey] = useState<string | null>(null);

  const fetchCustomers = useCallback(async (qStr: string) => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (qStr.trim()) sp.set("q", qStr.trim());
      const res = await fetch(`/api/admin/customers?${sp.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as CustomersPayload;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchCustomers(search);
    }, 220);
    return () => clearTimeout(t);
  }, [search, fetchCustomers]);

  const showNotice = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 5000);
  };

  const accounts = useMemo(() => data?.accounts ?? [], [data]);
  const recipients = useMemo(() => data?.recipients ?? [], [data]);

  const eligibleSelectedIds = useMemo(
    () =>
      selectedIds.filter((id) => {
        const acc = accounts.find((a) => a.id === id);
        return Boolean(acc?.email && !acc.marketingOptOut && !acc.isBanned);
      }),
    [selectedIds, accounts]
  );

  const allSubscribedIds = useMemo(
    () =>
      accounts
        .filter((a) => Boolean(a.email && !a.marketingOptOut && !a.isBanned))
        .map((a) => a.id),
    [accounts]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openEditAccount = (acc: CustomerAccount) => {
    setEditingAccount(acc);
    setAccountForm({
      fullName: acc.fullName || "",
      username: acc.username || "",
      phone: acc.phone || "",
      adminLabel: acc.adminLabel || "",
      adminNotes: acc.adminNotes || "",
      marketingOptOut: acc.marketingOptOut,
    });
  };

  const handleSaveAccount = async () => {
    if (!editingAccount) return;
    setBusyKey(`save-${editingAccount.id}`);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_account",
          id: editingAccount.id,
          ...accountForm,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showNotice("err", json.error || "Failed to update account");
        return;
      }
      setEditingAccount(null);
      showNotice("ok", "Customer account updated");
      await fetchCustomers(search);
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleBan = async (acc: CustomerAccount) => {
    setBusyKey(`ban-${acc.id}`);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_ban",
          id: acc.id,
          banned: !acc.isBanned,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showNotice("err", json.error || "Action failed");
        return;
      }
      showNotice("ok", acc.isBanned ? "Account restored" : "Account suspended");
      await fetchCustomers(search);
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteAccount = async () => {
    if (!confirmDeleteAccount) return;
    setBusyKey(`del-${confirmDeleteAccount.id}`);
    try {
      const res = await fetch(`/api/admin/customers?id=${encodeURIComponent(confirmDeleteAccount.id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        showNotice("err", json.error || "Failed to delete account");
        return;
      }
      setSelectedIds((prev) => prev.filter((x) => x !== confirmDeleteAccount.id));
      setConfirmDeleteAccount(null);
      showNotice("ok", "Customer profile removed (historical order ledger retained)");
      await fetchCustomers(search);
    } finally {
      setBusyKey(null);
    }
  };

  const handleTriggerPasswordReset = async (acc: CustomerAccount) => {
    setBusyKey(`reset-${acc.id}`);
    setCopiedLink(false);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset_password",
          id: acc.id,
          sendEmailNotification: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showNotice("err", json.error || "Failed to generate reset link");
        return;
      }
      setResetResult({
        account: acc,
        actionLink: json.actionLink,
        emailed: Boolean(json.emailed),
        emailError: json.emailError,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const openEditRecipient = (r: OrderRecipient) => {
    setEditingRecipient(r);
    setRecipientForm({
      label: r.adminLabel || r.recipientName,
      relationship: r.relationship || "",
      note: r.adminNote || "",
    });
  };

  const handleSaveRecipient = async () => {
    if (!editingRecipient) return;
    setBusyKey(`rec-${editingRecipient.key}`);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "name_recipient",
          key: editingRecipient.key,
          ...recipientForm,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showNotice("err", json.error || "Failed to save recipient label");
        return;
      }
      setEditingRecipient(null);
      showNotice("ok", "Recipient label & notes saved");
      await fetchCustomers(search);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSendCampaign = async () => {
    const targetIds =
      campaignForm.audience === "all_subscribed" ? allSubscribedIds : eligibleSelectedIds;
    if (targetIds.length === 0) {
      showNotice("err", "Select at least one subscribed customer with an email address.");
      return;
    }
    setBusyKey("campaign");
    try {
      const res = await fetch("/api/admin/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_campaign",
          subject: campaignForm.subject,
          message: campaignForm.message,
          ctaLabel: campaignForm.ctaLabel,
          ctaPath: campaignForm.ctaPath,
          recipientIds: targetIds.slice(0, 150),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showNotice("err", json.error || "Campaign dispatch failed");
        return;
      }
      setCampaignOpen(false);
      showNotice(
        "ok",
        `Sent festive email to ${json.sentCount} customer(s)${json.failedCount ? ` (${json.failedCount} failed)` : ""}`
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleExportCsv = () => {
    const rows: string[][] =
      tab === "accounts"
        ? [
            [
              "Name",
              "Username",
              "Admin Label",
              "Email",
              "Phone",
              "Orders",
              "Total Spent (KES)",
              "Status",
              "Joined",
            ],
            ...accounts.map((a) => [
              a.fullName || "",
              a.username || "",
              a.adminLabel || "",
              a.email || "",
              a.phone || "",
              String(a.ordersCount),
              String(a.totalSpent),
              a.isBanned ? "Suspended" : a.marketingOptOut ? "Opted Out" : "Active",
              a.createdAt.slice(0, 10),
            ]),
          ]
        : [
            [
              "Recipient Name",
              "Admin Label",
              "Relationship",
              "Phone",
              "Last Address",
              "Gifts Received",
              "Total Value (KES)",
              "Last Sender",
            ],
            ...recipients.map((r) => [
              r.recipientName,
              r.adminLabel || "",
              r.relationship || "",
              r.recipientPhone,
              r.lastAddress || "",
              String(r.ordersCount),
              String(r.totalGifted),
              r.lastSenderName || "",
            ]),
          ];

    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `touchgift-${tab}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasEmailProvider = Boolean(
    data?.emailProvider.resendConfigured || data?.emailProvider.sendgridConfigured
  );

  return (
    <AdminShell
      title="Customers & Recipients CRM"
      subtitle="Name recipients, manage registered accounts, send festive promos & trigger password resets"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-gray-700 hover:bg-stone-50 min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5 text-[#B8872A]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setCampaignForm((prev) => ({
                ...prev,
                audience: eligibleSelectedIds.length > 0 ? "selected" : "all_subscribed",
              }));
              setCampaignOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold hover:bg-[#7A1345] min-h-[40px]"
          >
            <Mail className="w-3.5 h-3.5" />
            Festive Email{eligibleSelectedIds.length > 0 ? ` (${eligibleSelectedIds.length})` : ""}
          </button>
        </div>
      }
    >
      {toast && (
        <div
          className={`mb-4 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium border flex items-center justify-between gap-2 ${
            toast.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          <span>{toast.msg}</span>
          <button type="button" onClick={() => setToast(null)} className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <p className="text-[11px] font-medium text-gray-500">Registered Accounts</p>
          <p className="font-display text-2xl font-bold text-[#1A000A] mt-0.5">
            {data?.stats.totalAccounts ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <p className="text-[11px] font-medium text-gray-500">Promo Email Reach</p>
          <p className="font-display text-2xl font-bold text-emerald-700 mt-0.5">
            {data?.stats.subscribedEmailCount ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <p className="text-[11px] font-medium text-gray-500">Order Recipients</p>
          <p className="font-display text-2xl font-bold text-[#9B1B5A] mt-0.5">
            {data?.stats.totalRecipients ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <p className="text-[11px] font-medium text-gray-500">Suspended Accounts</p>
          <p className="font-display text-2xl font-bold text-amber-700 mt-0.5">
            {data?.stats.suspendedCount ?? 0}
          </p>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setTab("accounts")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border whitespace-nowrap min-h-[42px] ${
              tab === "accounts"
                ? "bg-[#1A000A] text-white border-[#1A000A]"
                : "bg-white text-gray-700 border-stone-200"
            }`}
          >
            <Users className="w-4 h-4" />
            Registered Accounts ({accounts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("recipients")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border whitespace-nowrap min-h-[42px] ${
              tab === "recipients"
                ? "bg-[#1A000A] text-white border-[#1A000A]"
                : "bg-white text-gray-700 border-stone-200"
            }`}
          >
            <Gift className="w-4 h-4" />
            Order Recipients ({recipients.length})
          </button>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, @username, email, phone, tag…"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-200 bg-white text-sm min-h-[42px]"
          />
        </div>
      </div>

      {loading && !data ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-gray-400 text-sm">
          Loading TouchGift customers & recipients…
        </div>
      ) : tab === "accounts" ? (
        accounts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-gray-500 text-sm">
            No matching registered accounts found.
          </div>
        ) : (
          <>
            {/* Selection toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={accounts.length > 0 && selectedIds.length === accounts.length}
                  onChange={(e) =>
                    setSelectedIds(e.target.checked ? accounts.map((a) => a.id) : [])
                  }
                  className="w-4 h-4 accent-[#9B1B5A]"
                />
                Select all visible ({accounts.length})
              </label>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-gray-500 hover:text-gray-800 underline"
                >
                  Clear {selectedIds.length} selected
                </button>
              )}
            </div>

            {/* Mobile Account Cards */}
            <div className="md:hidden space-y-3">
              {accounts.map((acc) => {
                const wa = cleanWaPhone(acc.phone);
                return (
                  <div
                    key={acc.id}
                    className={`bg-white rounded-2xl border p-4 shadow-sm space-y-3 ${
                      acc.isBanned ? "border-red-200 bg-red-50/20" : "border-stone-200"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(acc.id)}
                        onChange={() => toggleSelect(acc.id)}
                        className="mt-1 w-4 h-4 accent-[#9B1B5A]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-bold text-sm text-[#1A000A] truncate">
                            {acc.fullName || acc.username || acc.email || "Customer"}
                          </p>
                          {acc.adminLabel && (
                            <span className="px-2 py-0.5 rounded-full bg-[#D4A853]/20 text-[#1A000A] text-[10px] font-bold">
                              {acc.adminLabel}
                            </span>
                          )}
                          {acc.isBanned && (
                            <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">
                              Suspended
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 font-mono truncate">
                          {acc.username ? `@${acc.username} · ` : ""}
                          {acc.email || "No email"}
                        </p>
                        {acc.phone && (
                          <p className="text-xs text-gray-600 mt-0.5">{acc.phone}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs bg-[#FAF7F5] rounded-xl px-3 py-2 border border-stone-200/70">
                      <span>{acc.ordersCount} orders</span>
                      <span className="font-bold text-[#1A000A]">
                        {formatKsh(acc.totalSpent)}
                      </span>
                      <span className="text-gray-400">
                        Joined {new Date(acc.createdAt).toLocaleDateString("en-KE")}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openEditAccount(acc)}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-stone-100 text-[#1A000A] text-xs font-bold min-h-[42px]"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Name & Edit
                      </button>
                      <button
                        type="button"
                        disabled={!acc.email || busyKey === `reset-${acc.id}`}
                        onClick={() => handleTriggerPasswordReset(acc)}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#9B1B5A]/10 text-[#9B1B5A] text-xs font-bold disabled:opacity-40 min-h-[42px]"
                      >
                        <KeyRound className="w-3.5 h-3.5" /> Reset Password
                      </button>
                      {wa ? (
                        <a
                          href={`https://wa.me/${wa}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold min-h-[42px]"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleBan(acc)}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-50 text-amber-800 text-xs font-bold min-h-[42px]"
                        >
                          {acc.isBanned ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" /> Restore
                            </>
                          ) : (
                            <>
                              <UserX className="w-3.5 h-3.5" /> Suspend
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAccount(acc)}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-red-50 text-red-700 text-xs font-bold min-h-[42px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Accounts Table */}
            <div className="hidden md:block bg-white rounded-2xl border border-stone-200 overflow-x-auto shadow-sm">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#FAF7F5] border-b border-stone-200 text-left font-bold uppercase tracking-wider text-gray-500">
                    <th className="py-3 px-3 w-8"></th>
                    <th className="py-3 px-3">Customer / Label</th>
                    <th className="py-3 px-3">Username & Contact</th>
                    <th className="py-3 px-3">Orders & Spend</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {accounts.map((acc) => {
                    const wa = cleanWaPhone(acc.phone);
                    return (
                      <tr key={acc.id} className={acc.isBanned ? "bg-red-50/30" : "hover:bg-[#FAF7F5]/60"}>
                        <td className="py-3 px-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(acc.id)}
                            onChange={() => toggleSelect(acc.id)}
                            className="w-4 h-4 accent-[#9B1B5A]"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-sm text-[#1A000A]">
                              {acc.fullName || "Unnamed User"}
                            </span>
                            {acc.adminLabel && (
                              <span className="px-2 py-0.5 rounded-full bg-[#D4A853]/25 text-[#1A000A] text-[10px] font-bold">
                                {acc.adminLabel}
                              </span>
                            )}
                          </div>
                          {acc.adminNotes && (
                            <p className="text-[11px] text-gray-500 truncate max-w-[220px]">
                              {acc.adminNotes}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3 space-y-0.5">
                          <p className="font-mono text-[#9B1B5A] font-semibold">
                            {acc.username ? `@${acc.username}` : "no username"}
                          </p>
                          <p className="text-gray-700">{acc.email || "—"}</p>
                          <p className="text-gray-500">{acc.phone || "—"}</p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-[#1A000A]">{formatKsh(acc.totalSpent)}</p>
                          <p className="text-gray-500">{acc.ordersCount} order(s)</p>
                        </td>
                        <td className="py-3 px-3 space-y-1">
                          {acc.isBanned ? (
                            <span className="inline-block px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold">
                              Suspended
                            </span>
                          ) : (
                            <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                              Active
                            </span>
                          )}
                          {acc.marketingOptOut && (
                            <span className="block text-[10px] text-gray-400">Emails muted</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {wa && (
                              <a
                                href={`https://wa.me/${wa}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                title="Message on WhatsApp"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditAccount(acc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 text-[#1A000A] font-semibold hover:bg-stone-200"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Edit
                            </button>
                            <button
                              type="button"
                              disabled={!acc.email || busyKey === `reset-${acc.id}`}
                              onClick={() => handleTriggerPasswordReset(acc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#9B1B5A]/10 text-[#9B1B5A] font-semibold hover:bg-[#9B1B5A]/20 disabled:opacity-40"
                            >
                              <KeyRound className="w-3.5 h-3.5" /> Reset
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `ban-${acc.id}`}
                              onClick={() => handleToggleBan(acc)}
                              className="p-2 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100"
                              title={acc.isBanned ? "Restore account" : "Suspend account"}
                            >
                              {acc.isBanned ? (
                                <UserCheck className="w-3.5 h-3.5" />
                              ) : (
                                <UserX className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAccount(acc)}
                              className="p-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100"
                              title="Remove profile"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )
      ) : recipients.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-gray-500 text-sm">
          No gift recipients found yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {recipients.map((r) => {
            const wa = cleanWaPhone(r.recipientPhone);
            return (
              <div
                key={r.key}
                className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="font-bold text-sm text-[#1A000A]">
                        {r.adminLabel || r.recipientName}
                      </h3>
                      {r.adminLabel && r.adminLabel !== r.recipientName && (
                        <span className="text-xs text-gray-400">({r.recipientName})</span>
                      )}
                      {r.relationship && (
                        <span className="px-2 py-0.5 rounded-full bg-[#D4A853]/20 text-[#1A000A] text-[10px] font-bold">
                          {r.relationship}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-[#9B1B5A]">
                      {r.ordersCount} gift{r.ordersCount === 1 ? "" : "s"} · {formatKsh(r.totalGifted)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 font-mono">
                    {r.recipientPhone || "No phone"}
                    {r.lastSenderName ? ` · Gifted by ${r.lastSenderName}` : ""}
                  </p>
                  {r.lastAddress && (
                    <p className="text-xs text-gray-500 truncate">{r.lastAddress}</p>
                  )}
                  {r.adminNote && (
                    <p className="text-xs bg-[#FAF7F5] border border-stone-200 rounded-xl px-3 py-2 text-gray-700">
                      {r.adminNote}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditRecipient(r)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-[#1A000A] min-h-[42px]"
                  >
                    <Tag className="w-3.5 h-3.5 text-[#9B1B5A]" />
                    Name / Tag Recipient
                  </button>
                  {wa && (
                    <a
                      href={`https://wa.me/${wa}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold min-h-[42px]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Registered Account Modal */}
      {editingAccount && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          onClick={() => setEditingAccount(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-stone-200 p-5 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#1A000A]">
                Edit Customer Account
              </h3>
              <button type="button" onClick={() => setEditingAccount(null)} className="p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-gray-500 font-mono">{editingAccount.email || editingAccount.id}</p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-600 mb-1">Full Name</label>
                <input
                  type="text"
                  value={accountForm.fullName}
                  onChange={(e) => setAccountForm({ ...accountForm, fullName: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm min-h-[42px]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-600 mb-1">@Username</label>
                  <input
                    type="text"
                    placeholder="e.g. wanjiku_k"
                    value={accountForm.username}
                    onChange={(e) => setAccountForm({ ...accountForm, username: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs font-mono min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Phone</label>
                  <input
                    type="text"
                    placeholder="+2547..."
                    value={accountForm.phone}
                    onChange={(e) => setAccountForm({ ...accountForm, phone: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs font-mono min-h-[42px]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-gray-600 mb-1">
                  Admin Name / VIP Tag (internal CRM label)
                </label>
                <input
                  type="text"
                  placeholder="e.g. VIP Corporate Buyer · Westlands"
                  value={accountForm.adminLabel}
                  onChange={(e) => setAccountForm({ ...accountForm, adminLabel: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs min-h-[42px]"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-600 mb-1">Notes & Gift Preferences</label>
                <textarea
                  rows={2}
                  value={accountForm.adminNotes}
                  onChange={(e) => setAccountForm({ ...accountForm, adminNotes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs resize-none"
                />
              </div>
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF7F5] border border-stone-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={accountForm.marketingOptOut}
                  onChange={(e) =>
                    setAccountForm({ ...accountForm, marketingOptOut: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#9B1B5A]"
                />
                <span>Opt out of promotional & festive emails</span>
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                className="flex-1 py-2.5 rounded-xl border border-stone-200 text-xs font-bold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyKey === `save-${editingAccount.id}`}
                onClick={handleSaveAccount}
                className="flex-1 py-2.5 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold min-h-[44px]"
              >
                {busyKey === `save-${editingAccount.id}` ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Name / Tag Order Recipient Modal */}
      {editingRecipient && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          onClick={() => setEditingRecipient(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-stone-200 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#1A000A]">
                Name & Tag Recipient
              </h3>
              <button type="button" onClick={() => setEditingRecipient(null)} className="p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-600 mb-1">Display Name / Nickname</label>
                <input
                  type="text"
                  value={recipientForm.label}
                  onChange={(e) => setRecipientForm({ ...recipientForm, label: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm min-h-[42px]"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-600 mb-1">Relationship / Segment</label>
                <input
                  type="text"
                  placeholder="e.g. Executive Client, Spouse, HR Lead"
                  value={recipientForm.relationship}
                  onChange={(e) =>
                    setRecipientForm({ ...recipientForm, relationship: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs min-h-[42px]"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-600 mb-1">Delivery & Taste Notes</label>
                <textarea
                  rows={2}
                  placeholder="Prefers morning Westlands delivery, loves dark chocolate & lilies…"
                  value={recipientForm.note}
                  onChange={(e) => setRecipientForm({ ...recipientForm, note: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs resize-none"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingRecipient(null)}
                className="flex-1 py-2.5 rounded-xl border border-stone-200 text-xs font-bold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyKey === `rec-${editingRecipient.key}`}
                onClick={handleSaveRecipient}
                className="flex-1 py-2.5 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold min-h-[44px]"
              >
                Save Recipient
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Password Reset Link Result Modal */}
      {resetResult && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          onClick={() => setResetResult(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-stone-200 p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-bold text-lg text-[#1A000A]">
              Password Reset Ready
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              {resetResult.emailed
                ? `A password reset email was dispatched to ${resetResult.account.email}.`
                : `Recovery link generated for ${resetResult.account.email}. Copy and send it directly via WhatsApp or email:`}
            </p>
            <div className="p-3 rounded-xl bg-[#FAF7F5] border border-stone-200 font-mono text-[11px] break-all text-gray-700 max-h-28 overflow-y-auto">
              {resetResult.actionLink}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(resetResult.actionLink);
                  setCopiedLink(true);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#1A000A] text-white text-xs font-bold min-h-[42px]"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-[#D4A853]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? "Copied Link!" : "Copy Reset Link"}
              </button>
              {cleanWaPhone(resetResult.account.phone) && (
                <a
                  href={`https://wa.me/${cleanWaPhone(resetResult.account.phone)}?text=${encodeURIComponent(
                    `Hi ${resetResult.account.fullName || ""}, here is your secure TouchGift password reset link: ${resetResult.actionLink}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-bold min-h-[42px]"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Remove Profile Confirmation Modal */}
      {confirmDeleteAccount && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          onClick={() => setConfirmDeleteAccount(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-stone-200 p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-display font-bold text-lg">Remove Account Profile?</h3>
            </div>
            <p className="text-xs text-gray-600 leading-relaxed">
              This permanently removes{" "}
              <strong>{confirmDeleteAccount.fullName || confirmDeleteAccount.email}</strong> and
              their login access. Past TouchGift financial order records remain preserved.
            </p>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(null)}
                className="flex-1 py-2.5 rounded-xl border border-stone-200 text-xs font-bold min-h-[42px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyKey === `del-${confirmDeleteAccount.id}`}
                onClick={handleDeleteAccount}
                className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold min-h-[42px]"
              >
                {busyKey === `del-${confirmDeleteAccount.id}` ? "Removing…" : "Yes, Remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Festive & Promotional Email Composer Modal */}
      {campaignOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          onClick={() => setCampaignOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border border-stone-200 p-5 space-y-4 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#9B1B5A]" />
                <h3 className="font-display font-bold text-lg text-[#1A000A]">
                  Festive & Promo Email Campaign
                </h3>
              </div>
              <button type="button" onClick={() => setCampaignOpen(false)} className="p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {!hasEmailProvider && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                No email API key (<code>RESEND_API_KEY</code> or <code>SENDGRID_API_KEY</code>) is active on this server yet. Add one in Vercel env vars to blast directly, or use Export CSV / WhatsApp.
              </div>
            )}

            <div>
              <p className="text-[11px] font-bold uppercase text-gray-400 mb-1.5">
                Quick Seasonal Templates
              </p>
              <div className="flex flex-wrap gap-1.5">
                {FESTIVE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setCampaignForm((prev) => ({
                        ...prev,
                        subject: preset.subject,
                        message: preset.message,
                        ctaLabel: preset.ctaLabel,
                        ctaPath: preset.ctaPath,
                      }))
                    }
                    className="px-3 py-1.5 rounded-full border border-stone-200 bg-[#FAF7F5] hover:border-[#9B1B5A] text-xs font-semibold"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setCampaignForm((p) => ({ ...p, audience: "selected" }))}
                className={`p-3 rounded-xl border text-left font-semibold ${
                  campaignForm.audience === "selected"
                    ? "border-[#9B1B5A] bg-[#9B1B5A]/5 text-[#9B1B5A]"
                    : "border-stone-200 text-gray-600"
                }`}
              >
                Selected Customers ({eligibleSelectedIds.length})
              </button>
              <button
                type="button"
                onClick={() => setCampaignForm((p) => ({ ...p, audience: "all_subscribed" }))}
                className={`p-3 rounded-xl border text-left font-semibold ${
                  campaignForm.audience === "all_subscribed"
                    ? "border-[#9B1B5A] bg-[#9B1B5A]/5 text-[#9B1B5A]"
                    : "border-stone-200 text-gray-600"
                }`}
              >
                All Subscribed ({allSubscribedIds.length})
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-600 mb-1">Email Subject</label>
                <input
                  type="text"
                  value={campaignForm.subject}
                  onChange={(e) => setCampaignForm({ ...campaignForm, subject: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm font-semibold min-h-[42px]"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-600 mb-1">Campaign Message</label>
                <textarea
                  rows={5}
                  value={campaignForm.message}
                  onChange={(e) => setCampaignForm({ ...campaignForm, message: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Button Label</label>
                  <input
                    type="text"
                    value={campaignForm.ctaLabel}
                    onChange={(e) => setCampaignForm({ ...campaignForm, ctaLabel: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs min-h-[40px]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Destination URL / Path</label>
                  <input
                    type="text"
                    value={campaignForm.ctaPath}
                    onChange={(e) => setCampaignForm({ ...campaignForm, ctaPath: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono min-h-[40px]"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCampaignOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-stone-200 text-xs font-bold min-h-[44px]"
              >
                Close
              </button>
              <button
                type="button"
                disabled={busyKey === "campaign"}
                onClick={handleSendCampaign}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold min-h-[44px]"
              >
                {busyKey === "campaign" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Send Campaign
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
