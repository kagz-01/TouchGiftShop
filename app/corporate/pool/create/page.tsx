"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Users, Target, Building2, Sparkles, Plus, AlertCircle,
  ArrowRight, ArrowLeft, Check, Clock, ExternalLink,
  TrendingUp, Shield, Cake, PartyPopper, Hand, Trophy, Baby, Flower2, TreePine,
} from "lucide-react";
import { ShareSendPanel } from "@/components/ui/ShareSendPanel";

type PoolRecipient = {
  name: string;
  occasion: string;
  customOccasion: string;
  role: string;
  department: string;
};

type PoolConfig = {
  title: string;
  description: string;
  targetAmount: number;
  minContribution: number;
  deadline: string;
  companyMatch: boolean;
  matchRatio: number;
  matchCap: number;
  showLeaderboard: boolean;
  autoReminders: boolean;
};

const OCCASIONS = [
  { id: "birthday", label: "Birthday", Icon: Cake },
  { id: "work_anniversary", label: "Work Anniversary", Icon: PartyPopper },
  { id: "farewell", label: "Farewell / Send-off", Icon: Hand },
  { id: "promotion", label: "Promotion", Icon: Trophy },
  { id: "new_baby", label: "New Baby", Icon: Baby },
  { id: "get_well", label: "Get Well Soon", Icon: Flower2 },
  { id: "holiday", label: "Holiday / Christmas", Icon: TreePine },
  { id: "team_celebration", label: "Team Celebration", Icon: Sparkles },
  { id: "custom", label: "Other / Custom", Icon: Plus },
];

const BUDGET_TIERS = [
  { label: "Casual", range: "KSh 1,500", target: 1500, description: "Thoughtful token" },
  { label: "Standard", range: "KSh 3,000", target: 3000, description: "Team favourite" },
  { label: "Premium", range: "KSh 5,000", target: 5000, description: "Curated hamper" },
  { label: "Executive", range: "KSh 10,000", target: 10000, description: "Milestone gift" },
];

function getDefaultDeadline(): string {
  const date = new Date(Date.now() + 7 * 86400000);
  return date.toISOString().split("T")[0];
}

export default function CorporatePoolCreate() {
  const [step, setStep] = useState(1);
  const [recipient, setRecipient] = useState<PoolRecipient>({
    name: "",
    occasion: "",
    customOccasion: "",
    role: "",
    department: "",
  });
  const [config, setConfig] = useState<PoolConfig>({
    title: "",
    description: "",
    targetAmount: 5000,
    minContribution: 500,
    deadline: getDefaultDeadline(),
    companyMatch: false,
    matchRatio: 1,
    matchCap: 5000,
    showLeaderboard: true,
    autoReminders: true,
  });
  const [poolLink, setPoolLink] = useState("");
  const [createdSlug, setCreatedSlug] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsAdminAuth, setNeedsAdminAuth] = useState(false);

  const selectedOccasion = OCCASIONS.find((o) => o.id === recipient.occasion);
  const resolvedOccasion =
    recipient.occasion === "custom"
      ? recipient.customOccasion.trim()
      : recipient.occasion;
  const occasionLabel =
    recipient.occasion === "custom"
      ? recipient.customOccasion.trim() || "Custom Occasion"
      : selectedOccasion?.label || "Celebration";

  const canProceedStep1 =
    recipient.name.trim().length > 0 &&
    recipient.occasion.length > 0 &&
    (recipient.occasion !== "custom" || recipient.customOccasion.trim().length > 0);

  const canProceedStep2 =
    config.title.trim().length > 0 &&
    Number(config.targetAmount) >= 500 &&
    Boolean(config.deadline);

  const handleNextFromStep1 = () => {
    if (!canProceedStep1) return;
    if (!config.title.trim()) {
      const firstName = recipient.name.trim().split(" ")[0];
      setConfig((prev) => ({
        ...prev,
        title: `${firstName}'s ${occasionLabel}`,
      }));
    }
    setStep(2);
  };

  const handleCreate = async () => {
    if (!resolvedOccasion) {
      setError("Please select or enter an occasion.");
      return;
    }
    if (!config.title.trim()) {
      setError("Please enter a pool title.");
      return;
    }
    if (!config.deadline) {
      setError("Please choose a deadline.");
      return;
    }

    setCreating(true);
    setError(null);
    setNeedsAdminAuth(false);

    try {
      const res = await fetch("/api/corporate/pools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: config.title.trim(),
          description: config.description.trim() || undefined,
          recipientName: recipient.name.trim(),
          recipientRole: recipient.role.trim() || undefined,
          recipientDepartment: recipient.department.trim() || undefined,
          occasion: resolvedOccasion,
          targetAmount: Math.max(500, Number(config.targetAmount) || 5000),
          minContribution: Math.max(100, Number(config.minContribution) || 200),
          deadline: config.deadline,
          companyMatch: config.companyMatch
            ? { enabled: true, ratio: config.matchRatio, cap: config.matchCap }
            : undefined,
          showLeaderboard: config.showLeaderboard,
          autoReminders: config.autoReminders,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          setNeedsAdminAuth(true);
          setError("Corporate pool creation requires an active corporate admin session.");
        } else {
          const errMsg =
            typeof data?.error === "string"
              ? data.error
              : "Failed to create corporate pool. Please check your entries.";
          setError(errMsg);
        }
        return;
      }

      const slug = data.pool?.slug || "";
      const origin = typeof window !== "undefined" ? window.location.origin : "https://touchgiftshop.co.ke";
      const fullUrl = slug ? `${origin}/corporate/pool/${slug}` : data.shareUrl;
      setCreatedSlug(slug);
      setPoolLink(fullUrl);
      setStep(4);
    } catch {
      setError("Network error while creating pool. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFF5F8] to-[#FDF8F4] text-ink pb-24">
      {/* Header */}
      <div className="bg-white/95 backdrop-blur-md border-b border-gray-100 sticky top-0 z-40">
        <div className="page-container-capped py-4">
          <div className="flex items-center justify-between mb-4">
            <Link
              href="/corporate/dashboard?tab=pools"
              className="text-muted hover:text-ink text-sm font-medium flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Corporate Dashboard
            </Link>
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-brand" />
              <h1 className="font-display text-lg font-bold text-ink">Corporate Gift Pool</h1>
            </div>
            <div className="text-sm text-muted">
              {step < 4 ? (
                <span className="text-xs font-semibold bg-brand/10 text-brand-deep px-2.5 py-1 rounded-full">
                  Step {step} of 3
                </span>
              ) : (
                <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full">
                  Live
                </span>
              )}
            </div>
          </div>

          {step < 4 && (
            <div className="flex items-center gap-2">
              {[1, 2, 3].map((s, i) => (
                <div key={s} className="flex items-center gap-2 flex-1">
                  <div
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all w-full ${
                      s === step
                        ? "bg-brand text-white shadow-sm"
                        : s < step
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-gray-50 text-muted border border-gray-200"
                    }`}
                  >
                    <span className="text-sm flex items-center">
                      {s < step ? (
                        <Check className="w-4 h-4" />
                      ) : s === 1 ? (
                        <Users className="w-4 h-4" />
                      ) : s === 2 ? (
                        <Target className="w-4 h-4" />
                      ) : (
                        <Shield className="w-4 h-4" />
                      )}
                    </span>
                    <span className="hidden sm:inline">
                      {s === 1 ? "Colleague & Occasion" : s === 2 ? "Budget & Deadline" : "Match & Launch"}
                    </span>
                  </div>
                  {i < 2 && (
                    <div
                      className={`w-4 h-0.5 flex-shrink-0 ${
                        s < step ? "bg-emerald-400" : "bg-gray-200"
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="page-container-capped py-8">
        {/* ═══ STEP 1: Recipient & Occasion ═══ */}
        {step === 1 && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mb-1.5 text-ink">
                Who is your team celebrating?
              </h2>
              <p className="text-muted text-sm">
                Set up a shared gift pool for a colleague, client milestone, or team celebration.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-5">
              <div>
                <label className="block text-sm font-semibold mb-1.5 text-ink">
                  Colleague&apos;s Name <span className="text-brand">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sarah Wanjiku"
                  value={recipient.name}
                  onChange={(e) => setRecipient({ ...recipient, name: e.target.value })}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm text-ink focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 placeholder:text-gray-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-1.5 text-ink">
                    Role / Title <span className="text-xs font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Senior Designer"
                    value={recipient.role}
                    onChange={(e) => setRecipient({ ...recipient, role: e.target.value })}
                    className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm text-ink focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 placeholder:text-gray-400"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5 text-ink">
                    Department <span className="text-xs font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Product & Design"
                    value={recipient.department}
                    onChange={(e) => setRecipient({ ...recipient, department: e.target.value })}
                    className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm text-ink focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 placeholder:text-gray-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-3 text-ink">
                  Occasion <span className="text-brand">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {OCCASIONS.map((occ) => {
                    const active = recipient.occasion === occ.id;
                    return (
                      <button
                        key={occ.id}
                        type="button"
                        onClick={() => setRecipient({ ...recipient, occasion: occ.id })}
                        className={`p-3.5 rounded-xl border-2 text-left flex items-center gap-2.5 transition-all ${
                          active
                            ? "border-brand bg-brand/5 text-brand-deep shadow-sm"
                            : "border-gray-200 bg-white hover:border-brand/40 text-ink"
                        }`}
                      >
                        <occ.Icon
                          className={`w-4 h-4 shrink-0 ${active ? "text-brand" : "text-muted"}`}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-semibold leading-snug">{occ.label}</span>
                      </button>
                    );
                  })}
                </div>

                {recipient.occasion === "custom" && (
                  <div className="mt-3">
                    <label className="block text-xs font-semibold text-ink mb-1.5">
                      Custom occasion name <span className="text-brand">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 5-Year Tenure, Retirement Party, Office Housewarming"
                      value={recipient.customOccasion}
                      onChange={(e) =>
                        setRecipient({ ...recipient, customOccasion: e.target.value })
                      }
                      className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 placeholder:text-gray-400"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <Link
                href="/pool/create"
                className="text-xs font-medium text-muted hover:text-brand underline underline-offset-4"
              >
                Creating a personal/family pool instead?
              </Link>
              <button
                type="button"
                onClick={handleNextFromStep1}
                disabled={!canProceedStep1}
                className="px-6 py-3 bg-brand text-white rounded-full font-semibold text-sm hover:bg-brand-deep transition-colors disabled:opacity-40 flex items-center gap-2 shadow-sm"
              >
                Next: Budget &amp; Deadline <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ═══ STEP 2: Budget & Deadline ═══ */}
        {step === 2 && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mb-1.5 text-ink">
                Set the goal &amp; timeline
              </h2>
              <p className="text-muted text-sm">
                Configuring pool for{" "}
                <span className="font-semibold text-brand-deep">{recipient.name}</span> &middot;{" "}
                {occasionLabel}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-5">
              <div>
                <label className="block text-sm font-semibold mb-1.5 text-ink">
                  Pool Title <span className="text-brand">*</span>
                </label>
                <input
                  type="text"
                  placeholder={`e.g. Let's celebrate ${recipient.name.split(" ")[0]}!`}
                  value={config.title}
                  onChange={(e) => setConfig({ ...config, title: e.target.value })}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm text-ink focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 placeholder:text-gray-400"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1.5 text-ink">
                  Note for Colleagues <span className="text-xs font-normal text-muted">(optional)</span>
                </label>
                <textarea
                  placeholder="Share why you're celebrating and what gift you're aiming to surprise them with..."
                  value={config.description}
                  onChange={(e) => setConfig({ ...config, description: e.target.value })}
                  rows={3}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm text-ink focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 resize-none placeholder:text-gray-400"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2.5 text-ink">
                  Target Gift Budget
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-3">
                  {BUDGET_TIERS.map((tier) => {
                    const selected = config.targetAmount === tier.target;
                    return (
                      <button
                        key={tier.label}
                        type="button"
                        onClick={() => setConfig({ ...config, targetAmount: tier.target })}
                        className={`p-3 rounded-xl border-2 text-center transition-all ${
                          selected
                            ? "border-brand bg-brand/5 text-brand-deep"
                            : "border-gray-200 bg-white hover:border-brand/40 text-ink"
                        }`}
                      >
                        <p className="text-xs font-bold">{tier.label}</p>
                        <p className="text-sm font-extrabold mt-0.5">{tier.range}</p>
                        <p className="text-[11px] text-muted mt-0.5">{tier.description}</p>
                      </button>
                    );
                  })}
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted text-sm font-semibold">
                    KSh
                  </span>
                  <input
                    type="number"
                    min={500}
                    step={500}
                    value={config.targetAmount}
                    onChange={(e) => setConfig({ ...config, targetAmount: Number(e.target.value) })}
                    className="w-full bg-white border border-gray-200 rounded-xl pl-12 pr-4 py-3 text-sm font-semibold text-ink focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-2 text-ink">
                    Suggested Min. Contribution
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[200, 500, 1000, 2000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setConfig({ ...config, minContribution: amt })}
                        className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-all ${
                          config.minContribution === amt
                            ? "bg-brand text-white"
                            : "bg-gray-100 text-muted hover:bg-gray-200 hover:text-ink"
                        }`}
                      >
                        KSh {amt.toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2 text-ink">
                    Contribution Deadline <span className="text-brand">*</span>
                  </label>
                  <input
                    type="date"
                    value={config.deadline}
                    onChange={(e) => setConfig({ ...config, deadline: e.target.value })}
                    min={new Date().toISOString().split("T")[0]}
                    className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-5 py-3 bg-white border border-gray-200 text-muted rounded-full font-semibold text-sm hover:text-ink hover:border-gray-300 transition-colors flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                disabled={!canProceedStep2}
                className="px-6 py-3 bg-brand text-white rounded-full font-semibold text-sm hover:bg-brand-deep transition-colors disabled:opacity-40 flex items-center gap-2 shadow-sm"
              >
                Next: Match &amp; Launch <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ═══ STEP 3: Settings & Preview ═══ */}
        {step === 3 && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mb-1.5 text-ink">
                Company match &amp; review
              </h2>
              <p className="text-muted text-sm">
                Configure corporate matching and review your pool before sharing it with the team.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-5">
              {/* Company matching */}
              <div className="p-4 bg-[#FFF5F8] border border-brand/20 rounded-2xl">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-brand/10 rounded-xl flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5 text-brand" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink">Company Contribution Match</p>
                      <p className="text-xs text-muted">
                        Double or boost colleague contributions up to a set cap
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.companyMatch}
                    onClick={() => setConfig({ ...config, companyMatch: !config.companyMatch })}
                    className={`w-12 h-7 rounded-full transition-all relative shrink-0 ${
                      config.companyMatch ? "bg-brand" : "bg-gray-300"
                    }`}
                  >
                    <div
                      className={`w-5 h-5 bg-white rounded-full absolute top-1 transition-all shadow-sm ${
                        config.companyMatch ? "left-6" : "left-1"
                      }`}
                    />
                  </button>
                </div>

                {config.companyMatch && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 pt-3 border-t border-brand/15">
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-ink">Match Ratio</label>
                      <select
                        value={config.matchRatio}
                        onChange={(e) => setConfig({ ...config, matchRatio: Number(e.target.value) })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm text-ink focus:outline-none focus:border-brand"
                      >
                        <option value={0.5}>1:0.5 (50% match)</option>
                        <option value={1}>1:1 (100% match)</option>
                        <option value={1.5}>1:1.5 (150% match)</option>
                        <option value={2}>1:2 (200% match)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-ink">
                        Company Cap (KSh)
                      </label>
                      <input
                        type="number"
                        min={500}
                        value={config.matchCap}
                        onChange={(e) => setConfig({ ...config, matchCap: Number(e.target.value) })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm text-ink focus:outline-none focus:border-brand"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Contributor experience */}
              <div className="space-y-2.5">
                <label className="block text-sm font-semibold text-ink">Contributor Experience</label>

                <button
                  type="button"
                  onClick={() => setConfig({ ...config, showLeaderboard: !config.showLeaderboard })}
                  className="w-full flex items-center justify-between p-4 bg-gray-50/70 border border-gray-200 rounded-xl hover:border-brand/30 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <TrendingUp className="w-5 h-5 text-brand" />
                    <div className="text-left">
                      <p className="text-sm font-semibold text-ink">Show Contributor Wall</p>
                      <p className="text-xs text-muted">
                        Display colleague names &amp; celebration wishes on the pool page
                      </p>
                    </div>
                  </div>
                  <div
                    className={`w-10 h-6 rounded-full transition-all relative shrink-0 ${
                      config.showLeaderboard ? "bg-brand" : "bg-gray-300"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all shadow-sm ${
                        config.showLeaderboard ? "left-5" : "left-1"
                      }`}
                    />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setConfig({ ...config, autoReminders: !config.autoReminders })}
                  className="w-full flex items-center justify-between p-4 bg-gray-50/70 border border-gray-200 rounded-xl hover:border-brand/30 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-brand" />
                    <div className="text-left">
                      <p className="text-sm font-semibold text-ink">Deadline Nudges</p>
                      <p className="text-xs text-muted">
                        Flag pool reminders before the closing date
                      </p>
                    </div>
                  </div>
                  <div
                    className={`w-10 h-6 rounded-full transition-all relative shrink-0 ${
                      config.autoReminders ? "bg-brand" : "bg-gray-300"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all shadow-sm ${
                        config.autoReminders ? "left-5" : "left-1"
                      }`}
                    />
                  </div>
                </button>
              </div>
            </div>

            {/* Live Preview */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">Pool Preview</h3>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-brand/10 text-brand-deep">
                  {occasionLabel}
                </span>
              </div>
              <div className="bg-[#FDF8F4] border border-gray-200/80 rounded-xl p-5 text-center">
                <h4 className="font-display text-xl font-bold text-ink">
                  {config.title || `Celebrate ${recipient.name}`}
                </h4>
                <p className="text-xs text-muted mt-1">
                  For {recipient.name}
                  {recipient.role ? ` · ${recipient.role}` : ""}
                  {recipient.department ? ` (${recipient.department})` : ""}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-4 border-t border-gray-200/70 pt-4 text-sm">
                  <div>
                    <p className="font-bold text-brand-deep">
                      KSh {Number(config.targetAmount).toLocaleString()}
                    </p>
                    <p className="text-[11px] text-muted">Goal</p>
                  </div>
                  <div>
                    <p className="font-bold text-ink">KSh {config.minContribution}</p>
                    <p className="text-[11px] text-muted">Min chip-in</p>
                  </div>
                  <div>
                    <p className="font-bold text-ink">{config.deadline || "TBD"}</p>
                    <p className="text-[11px] text-muted">Closes</p>
                  </div>
                </div>
                {config.companyMatch && (
                  <div className="mt-3 inline-flex items-center gap-1.5 bg-brand/10 text-brand-deep text-xs font-semibold px-3 py-1 rounded-full">
                    <Building2 className="w-3.5 h-3.5" /> Company matches {config.matchRatio}:1 up to KSh{" "}
                    {config.matchCap.toLocaleString()}
                  </div>
                )}
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700 space-y-2">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="font-medium">{error}</p>
                </div>
                {needsAdminAuth && (
                  <div className="flex flex-wrap gap-3 pl-6 text-xs font-semibold">
                    <Link href="/admin" className="text-brand-deep underline underline-offset-2">
                      Sign in to Corporate / Admin →
                    </Link>
                    <Link href="/pool/create" className="text-ink underline underline-offset-2">
                      Launch a Public Group Pool (no admin needed) →
                    </Link>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-5 py-3 bg-white border border-gray-200 text-muted rounded-full font-semibold text-sm hover:text-ink transition-colors flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={creating}
                className="px-8 py-3 bg-brand text-white rounded-full font-semibold text-sm hover:bg-brand-deep transition-colors disabled:opacity-50 flex items-center gap-2 shadow-sm"
              >
                {creating ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Launching Pool...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> Launch Corporate Pool
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* ═══ STEP 4: Success & 3-Channel Share ═══ */}
        {step === 4 && (
          <div className="max-w-xl mx-auto space-y-6">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 mx-auto bg-emerald-500 rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <Check className="w-8 h-8 text-white" />
              </div>
              <h2 className="font-display text-3xl font-bold text-ink">
                Corporate pool is live!
              </h2>
              <p className="text-muted text-sm">
                Send the invite link to colleagues via WhatsApp, email, or copy it to your Slack / Teams channel.
              </p>
            </div>

            <ShareSendPanel
              url={poolLink}
              title="Send Pool Invite to Colleagues"
              whatsappText={`🎉 *${config.title}*\n\nHelp us celebrate *${recipient.name}* (${occasionLabel})!\n🎯 Target: KSh ${Number(config.targetAmount).toLocaleString()}\n\nChip in here:\n${poolLink}`}
              emailSubject={`Team Gift Pool: ${config.title}`}
              emailBody={`Hi team,\n\nWe're organizing a corporate gift pool to celebrate ${recipient.name} (${occasionLabel})!\n\nPool Title: ${config.title}\nTarget Goal: KSh ${Number(config.targetAmount).toLocaleString()}\nCloses: ${config.deadline}\n\nContribute using the link below:\n${poolLink}`}
              variant="light"
            />

            <div className="flex flex-col sm:flex-row gap-3">
              {createdSlug && (
                <Link
                  href={`/corporate/pool/${createdSlug}`}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-brand text-white rounded-full text-sm font-semibold hover:bg-brand-deep transition-colors"
                >
                  Open Live Pool Page <ExternalLink className="w-4 h-4" />
                </Link>
              )}
              <Link
                href="/corporate/dashboard?tab=pools"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-white border border-gray-200 text-ink rounded-full text-sm font-semibold hover:bg-gray-50 transition-colors"
              >
                Corporate Dashboard
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
