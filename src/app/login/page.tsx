"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Mail,
  MessageCircle,
  UserPlus,
} from "lucide-react";
import { JpmLogo } from "@/components/JpmLogo";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "register" | "recover">("signin");

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Recovery flow state
  const [recoverStep, setRecoverStep] = useState<"request" | "verify">("request");
  const [recoverIdentifier, setRecoverIdentifier] = useState("");
  const [recoverChannel, setRecoverChannel] = useState<"whatsapp" | "email">("whatsapp");
  const [recoverCode, setRecoverCode] = useState("");
  const [recoverNewPassword, setRecoverNewPassword] = useState("");
  const [showRecoverPassword, setShowRecoverPassword] = useState(false);
  const [recoverNotice, setRecoverNotice] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "register") {
      setMode("register");
    } else if (params.get("mode") === "recover") {
      setMode("recover");
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const endpoint = mode === "signin" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "signin"
          ? { email, password, rememberMe }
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

  async function handleRequestRecovery(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setRecoverNotice(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: recoverIdentifier,
          channel: recoverChannel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send recovery code");
      setRecoverNotice(data.message);
      setRecoverStep("verify");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmRecovery(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: recoverIdentifier,
          code: recoverCode,
          newPassword: recoverNewPassword,
          rememberMe,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Password reset failed");
      router.push(data.redirectTo || "/community");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const fieldCls =
    "w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-3 text-base sm:text-sm text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none";

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:px-6 space-y-6">
      <div className="rounded-[28px] border border-[#7DA0CA]/25 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <JpmLogo variant="dark" size="md" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#021024]">
            {mode === "signin"
              ? "Welcome Back"
              : mode === "register"
                ? "Join JPM Family"
                : "Recover Your Password"}
          </h1>
          <p className="text-xs text-[#5483B3]">
            {mode === "signin"
              ? "Sign in to access the Ministry Hub, Tickets, or Staff Portals"
              : mode === "register"
                ? "Create your free supporter account for Ministry Feed, Projects, Chat & Tickets"
                : "Receive a 6-digit verification code via WhatsApp or Email"}
          </p>
        </div>

        {/* Mode Switcher (Sign In / Create Account) */}
        {mode !== "recover" ? (
          <div className="grid grid-cols-2 gap-1 rounded-full bg-[#F2F5F9] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`rounded-full py-2.5 text-xs font-bold transition ${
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
              className={`rounded-full py-2.5 text-xs font-bold transition ${
                mode === "register"
                  ? "bg-[#052659] text-white shadow-xs"
                  : "text-[#5483B3] hover:text-[#021024]"
              }`}
            >
              Create Account
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setRecoverStep("request");
              setError(null);
              setRecoverNotice(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5483B3] hover:text-[#021024]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </button>
        )}

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        {recoverNotice && mode === "recover" && (
          <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <span>{recoverNotice}</span>
          </div>
        )}

        {/* SIGN IN / CREATE ACCOUNT FORM */}
        {mode !== "recover" && (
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
                    Phone / WhatsApp Number *
                  </label>
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+231 77 000 0000"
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
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[#5483B3]">Password *</label>
                {mode === "signin" && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode("recover");
                      setRecoverStep("request");
                      setRecoverIdentifier(email);
                      setError(null);
                      setRecoverNotice(null);
                    }}
                    className="text-xs font-semibold text-[#052659] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`${fieldCls} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#5483B3] hover:text-[#021024]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === "signin" && (
              <label className="flex items-center gap-2.5 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-[#7DA0CA] accent-[#052659]"
                />
                <span className="text-xs font-medium text-[#052659]">
                  Keep me signed in on this device
                </span>
              </label>
            )}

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
        )}

        {/* PASSWORD RECOVERY — STEP 1: REQUEST CODE */}
        {mode === "recover" && recoverStep === "request" && (
          <form onSubmit={handleRequestRecovery} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
                Your Email or Phone / WhatsApp Number *
              </label>
              <input
                type="text"
                required
                value={recoverIdentifier}
                onChange={(e) => setRecoverIdentifier(e.target.value)}
                placeholder="name@example.com or +231 77 000 0000"
                className={fieldCls}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#5483B3]">
                Where should we send your recovery code?
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRecoverChannel("whatsapp")}
                  className={`flex items-center justify-center gap-2 rounded-2xl border py-3 text-xs font-bold transition ${
                    recoverChannel === "whatsapp"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                      : "border-[#7DA0CA]/30 bg-[#F2F5F9] text-[#5483B3]"
                  }`}
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => setRecoverChannel("email")}
                  className={`flex items-center justify-center gap-2 rounded-2xl border py-3 text-xs font-bold transition ${
                    recoverChannel === "email"
                      ? "border-[#052659] bg-[#C1E8FF]/40 text-[#021024]"
                      : "border-[#7DA0CA]/30 bg-[#F2F5F9] text-[#5483B3]"
                  }`}
                >
                  <Mail className="h-4 w-4" />
                  Email
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#052659] py-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              {loading ? "Sending Code..." : "Send 6-Digit Recovery Code"}
            </button>
          </form>
        )}

        {/* PASSWORD RECOVERY — STEP 2: VERIFY CODE & SET NEW PASSWORD */}
        {mode === "recover" && recoverStep === "verify" && (
          <form onSubmit={handleConfirmRecovery} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
                6-Digit Recovery Code *
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={recoverCode}
                onChange={(e) => setRecoverCode(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className={`${fieldCls} text-center font-mono text-lg tracking-[0.35em]`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
                New Password *
              </label>
              <div className="relative">
                <input
                  type={showRecoverPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={recoverNewPassword}
                  onChange={(e) => setRecoverNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className={`${fieldCls} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowRecoverPassword((v) => !v)}
                  aria-label={showRecoverPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#5483B3] hover:text-[#021024]"
                >
                  {showRecoverPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#052659] py-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              {loading ? "Resetting Password..." : "Reset Password & Sign In"}
            </button>

            <button
              type="button"
              onClick={() => {
                setRecoverStep("request");
                setError(null);
              }}
              className="w-full text-center text-xs font-semibold text-[#5483B3] hover:text-[#021024]"
            >
              Didn&apos;t receive a code? Resend via WhatsApp or Email
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
