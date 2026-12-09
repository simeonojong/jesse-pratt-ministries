"use client";

import { useEffect, useState } from "react";
import { KeyRound, Trash2, X, CheckCircle2, ShieldAlert, User } from "lucide-react";

interface InspectedUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export function AdminUserAccountModal({
  userId,
  onClose,
  onChanged,
}: {
  userId: string;
  onClose: () => void;
  onChanged: (msg: string) => void;
}) {
  const [user, setUser] = useState<InspectedUser | null>(null);
  const [stats, setStats] = useState({ tickets: 0, messages: 0, donations: 0, claims: 0 });
  const [loading, setLoading] = useState(true);
  const [customPassword, setCustomPassword] = useState("");
  const [notifyUser, setNotifyUser] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedPass, setGeneratedPass] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/users/${userId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.user) setUser(d.user);
        if (d.stats) setStats(d.stats);
        if (d.error) setError(d.error);
      })
      .catch(() => setError("Could not load user account"))
      .finally(() => setLoading(false));
  }, [userId]);

  async function handleResetPassword(mode: "auto" | "custom") {
    if (mode === "custom" && customPassword.trim().length < 6) {
      setError("Custom password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    setGeneratedPass(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "auto"
            ? { generateTempPassword: true, notifyUser }
            : { newPassword: customPassword.trim(), notifyUser }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Password reset failed");
      setGeneratedPass(data.resetPassword || null);
      setCustomPassword("");
      onChanged(data.message || "Password reset successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive() {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      setUser((prev) => (prev ? { ...prev, isActive: !prev.isActive } : prev));
      onChanged(
        `${user.fullName} is now ${!user.isActive ? "Active" : "Suspended"}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!user) return;
    const confirmed = window.confirm(
      `Permanently delete ${user.fullName} (${user.email})? This cannot be undone.`
    );
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not delete user");
      onChanged(data.message || "User deleted.");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#7DA0CA]/20 pb-3">
          <h3 className="font-display text-lg font-bold text-[#021024]">
            Manage User Account
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#F2F5F9] p-1.5 text-[#021024]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-[#5483B3]">Loading account details...</div>
        ) : !user ? (
          <div className="py-8 text-center text-xs text-red-600">{error || "User not found"}</div>
        ) : (
          <>
            {/* User Header */}
            <div className="flex items-center gap-3.5">
              {user.avatarUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="h-14 w-14 rounded-full object-cover border border-[#052659]"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#052659] text-white">
                  <User className="h-6 w-6" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="font-display text-base font-bold text-[#021024] truncate">
                  {user.fullName}
                </div>
                <div className="text-xs text-[#5483B3] truncate">{user.email}</div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="rounded-full bg-[#C1E8FF]/70 px-2.5 py-0.5 font-bold uppercase text-[#052659]">
                    {user.role.replace("_", " ")}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold uppercase ${
                      user.isActive
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {user.isActive ? "Active" : "Suspended"}
                  </span>
                  {user.phone && <span className="text-[#5483B3]">{user.phone}</span>}
                </div>
              </div>
            </div>

            {/* Activity Summary */}
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { label: "Tickets", val: stats.tickets },
                { label: "Claims", val: stats.claims },
                { label: "Messages", val: stats.messages },
                { label: "Gifts", val: stats.donations },
              ].map((s) => (
                <div key={s.label} className="rounded-xl bg-[#F2F5F9] p-2.5">
                  <div className="font-display text-lg font-bold text-[#021024]">{s.val}</div>
                  <div className="text-[10px] font-semibold text-[#5483B3]">{s.label}</div>
                </div>
              ))}
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {generatedPass && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 space-y-1 text-xs text-emerald-900">
                <div className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  New Password Set!
                </div>
                <div>
                  Email: <strong className="font-mono">{user.email}</strong>
                </div>
                <div>
                  Password: <strong className="font-mono text-sm">{generatedPass}</strong>
                </div>
                {notifyUser && (
                  <div className="text-[11px] text-emerald-700">
                    Automatic WhatsApp & Email sent with these new credentials.
                  </div>
                )}
              </div>
            )}

            {/* Password Reset Controls */}
            <div className="rounded-2xl border border-[#7DA0CA]/25 bg-[#F2F5F9]/70 p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#021024]">
                <KeyRound className="h-4 w-4 text-[#052659]" />
                Help User Reset Password
              </div>

              <label className="flex items-center gap-2 text-xs text-[#052659] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyUser}
                  onChange={(e) => setNotifyUser(e.target.checked)}
                />
                Automatically send new password to user via WhatsApp & Email
              </label>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={customPassword}
                  onChange={(e) => setCustomPassword(e.target.value)}
                  placeholder="Enter custom new password (min 6 chars)"
                  className="flex-1 rounded-xl border border-[#7DA0CA]/35 bg-white px-3 py-2 text-base sm:text-xs text-[#021024]"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleResetPassword("custom")}
                  className="rounded-xl bg-[#052659] px-4 py-2 text-xs font-bold text-white hover:bg-[#021024] disabled:opacity-50"
                >
                  Set Password
                </button>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleResetPassword("auto")}
                className="w-full rounded-xl border border-[#052659]/25 bg-white py-2 text-xs font-bold text-[#052659] hover:bg-[#C1E8FF]/40 disabled:opacity-50"
              >
                Or Generate Random Temp Password (e.g. JPM-XXXXXX)
              </button>
            </div>

            {/* Account Status & Delete */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#7DA0CA]/20 pt-4">
              <button
                type="button"
                disabled={busy}
                onClick={handleToggleActive}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-3.5 py-2 text-xs font-semibold text-[#021024] hover:bg-white"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                {user.isActive ? "Suspend Account" : "Re-Activate Account"}
              </button>

              {user.role !== "super_admin" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete User
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
