"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogIn, UserPlus } from "lucide-react";
import { JpmLogo } from "@/components/JpmLogo";

const DEMO_ACCOUNTS = [
  { role: "Fan / Supporter (Community Hub)", email: "fan@jessepratt.org", pass: "Fan123!" },
  { role: "Super Admin (Jesse Pratt)", email: "jesse@jessepratt.org", pass: "Admin123!" },
  { role: "Ticket-Selling Agent 1", email: "agent1@jessepratt.org", pass: "Agent123!" },
  { role: "Finance Officer", email: "finance@jessepratt.org", pass: "Finance123!" },
  { role: "Gate Check-In Officer", email: "gate1@jessepratt.org", pass: "Gate123!" },
];

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "register">("signin");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "register") {
      setMode("register");
    }
  }, []);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const endpoint = mode === "signin" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "signin"
          ? { email, password }
          : { fullName, phone, email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Authentication failed");
      router.push(data.redirectTo || "/community");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const fieldCls =
    "w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-3 text-sm text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none";

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:px-6 space-y-6">
      <div className="rounded-[28px] border border-[#7DA0CA]/25 bg-white p-7 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <JpmLogo variant="dark" size="md" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#021024]">
            {mode === "signin" ? "Welcome Back" : "Join JPM Family"}
          </h1>
          <p className="text-xs text-[#5483B3]">
            {mode === "signin"
              ? "Sign in to access the Ministry Hub, Tickets, or Staff Portals"
              : "Create your free supporter account for Ministry Feed, Projects, Chat & Tickets"}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 rounded-full bg-[#F2F5F9] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
            }}
            className={`rounded-full py-2 text-xs font-semibold transition ${
              mode === "signin"
                ? "bg-[#052659] text-white shadow-xs"
                : "text-[#5483B3] hover:text-[#021024]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`rounded-full py-2 text-xs font-semibold transition ${
              mode === "register"
                ? "bg-[#052659] text-white shadow-xs"
                : "text-[#5483B3] hover:text-[#021024]"
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
                  Full Name *
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className={fieldCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
                  Phone / WhatsApp *
                </label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+231 77 ..."
                  className={fieldCls}
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className={fieldCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
              Password *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={fieldCls}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#052659] py-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50"
          >
            {mode === "signin" ? (
              <>
                <LogIn className="h-4 w-4" />
                {loading ? "Signing In..." : "Sign In"}
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                {loading ? "Creating Account..." : "Create Free Account"}
              </>
            )}
          </button>
        </form>
      </div>

      {mode === "signin" && (
        <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-5 shadow-sm space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#5483B3]">
            Quick Demo Accounts (Tap to Fill)
          </div>
          <div className="grid gap-1.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.pass);
                }}
                className="flex items-center justify-between rounded-2xl bg-[#F2F5F9] px-3.5 py-2.5 text-left text-xs hover:bg-[#C1E8FF]/60"
              >
                <span className="font-semibold text-[#021024]">{acc.role}</span>
                <span className="font-mono text-[11px] text-[#5483B3]">{acc.email}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
