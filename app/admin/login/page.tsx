"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Lock, Eye, EyeOff } from "lucide-react";

function safeAdminPath(value: string | null): string {
  const fallback = "/admin";
  if (!value) return fallback;
  if (!value.startsWith("/admin")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}

function DeskLoginForm() {
  const searchParams = useSearchParams();
  const from = safeAdminPath(searchParams.get("from"));
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Invalid password");
        setLoading(false);
        return;
      }

      window.location.href = from;
    } catch {
      setError("Network error verifying password");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#1A000A] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#9B1B5A] to-[#D4A853] flex items-center justify-center text-white font-display font-bold text-xl shadow-lg">
            TG
          </div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#D4A853] font-bold">
            TouchGift Desk
          </p>
          <h1 className="font-display text-2xl font-bold text-white mt-1">Admin Sign In</h1>
          <p className="text-xs text-white/60 mt-1">
            Operations, telemetry & live storefront CMS
          </p>
        </div>

        <form
          onSubmit={handleLogin}
          className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4 shadow-2xl"
        >
          <div>
            <label
              htmlFor="desk-password"
              className="text-xs font-bold text-gray-500 uppercase tracking-wider"
            >
              Admin Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                id="desk-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                autoFocus
                className="w-full pl-10 pr-10 py-3 bg-[#FAF7F5] border border-stone-200 rounded-xl text-sm focus:outline-none focus:border-[#9B1B5A]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="Toggle password visibility"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-xl text-center font-medium">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            className="w-full py-3.5 min-h-[48px] bg-[#9B1B5A] text-white rounded-xl font-bold text-sm hover:bg-[#7A1345] transition-colors disabled:opacity-50"
          >
            {loading ? "Signing in…" : "Open TouchGift Desk"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#1A000A] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#D4A853] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <DeskLoginForm />
    </Suspense>
  );
}
