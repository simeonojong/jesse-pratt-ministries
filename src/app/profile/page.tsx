"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, CheckCircle2, Eye, EyeOff, KeyRound, Save, Trash2, User } from "lucide-react";

interface ProfileData {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  role: string;
  createdAt: string;
}

async function compressSquareAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image format. Please use JPG or PNG."));
      img.onload = () => {
        const size = 320;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not process image"));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(false);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/profile")
      .then(async (res) => {
        if (res.status === 401) {
          setAuthError(true);
          return null;
        }
        return res.json();
      })
      .then((d) => {
        if (d?.profile) {
          setProfile(d.profile);
          setFullName(d.profile.fullName || "");
          setPhone(d.profile.phone || "");
          setAvatarUrl(d.profile.avatarUrl || null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setNotice(null);
    try {
      const dataUrl = await compressSquareAvatar(file);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Could not load photo",
      });
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setNotice(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          avatarUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update profile");
      setProfile(data.profile);
      setNotice({ type: "ok", text: "Profile photo and details updated!" });
      window.dispatchEvent(new CustomEvent("jpm-profile-updated"));
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Update failed",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (newPassword !== confirmPassword) {
      setNotice({ type: "err", text: "New passwords do not match." });
      return;
    }
    setSavingPass(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not change password");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice({ type: "ok", text: "Your password has been changed successfully." });
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Password update failed",
      });
    } finally {
      setSavingPass(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-sm text-[#5483B3]">
        Loading your profile...
      </div>
    );
  }

  if (authError || !profile) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <p className="text-sm text-[#021024]">Please sign in to manage your profile.</p>
        <Link
          href="/login"
          className="inline-block rounded-full bg-[#052659] px-6 py-2.5 text-xs font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const fieldCls =
    "w-full rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-4 py-3 text-base sm:text-sm text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none";

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 space-y-6">
      <div className="rounded-3xl bg-[#021024] p-6 text-white">
        <h1 className="font-display text-2xl sm:text-3xl font-bold">My Profile & Security</h1>
        <p className="mt-1 text-xs sm:text-sm text-[#C1E8FF]/80">
          Update your profile photo, display name, phone number, or password.
        </p>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* Profile Photo & Name Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-3xl border border-[#7DA0CA]/25 bg-white p-6 shadow-sm space-y-5"
      >
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <div className="relative h-24 w-24 shrink-0">
            {avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={avatarUrl}
                alt={fullName}
                className="h-24 w-24 rounded-full object-cover border-2 border-[#052659]"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#052659] text-white">
                <User className="h-10 w-10" />
              </div>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-[#C1E8FF] text-[#021024] shadow-md hover:bg-white border border-[#021024]/15"
              title="Upload profile picture"
            >
              <Camera className="h-4 w-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              className="hidden"
            />
          </div>

          <div className="text-center sm:text-left space-y-2">
            <div className="font-display text-lg font-bold text-[#021024]">{profile.fullName}</div>
            <div className="text-xs text-[#5483B3]">
              {profile.email} ·{" "}
              <span className="uppercase font-semibold">{profile.role.replace("_", " ")}</span>
            </div>
            <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F2F5F9] px-3 py-1.5 text-xs font-semibold text-[#052659] hover:bg-[#C1E8FF]/50"
              >
                <Camera className="h-3.5 w-3.5" />
                Upload Photo
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl(null)}
                  className="inline-flex items-center gap-1 rounded-xl bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 pt-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#052659]">Full Name *</label>
            <input
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={fieldCls}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
              Phone / WhatsApp
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+231 77 000 0000"
              className={fieldCls}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#021024] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#052659] disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {savingProfile ? "Saving..." : "Save Profile"}
        </button>
      </form>

      {/* Change Password Form */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-3xl border border-[#7DA0CA]/25 bg-white p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#052659]" />
            <h2 className="font-display text-lg font-bold text-[#021024]">Change Password</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#F2F5F9] px-2.5 py-1 text-xs font-semibold text-[#5483B3] hover:text-[#021024]"
          >
            {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showPasswords ? "Hide" : "Show"}
          </button>
        </div>

        <div className="grid gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
              Current Password *
            </label>
            <input
              type={showPasswords ? "text" : "password"}
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter your current password"
              className={fieldCls}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                New Password *
              </label>
              <input
                type={showPasswords ? "text" : "password"}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className={fieldCls}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                Confirm New Password *
              </label>
              <input
                type={showPasswords ? "text" : "password"}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className={fieldCls}
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPass}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#052659] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50"
        >
          <KeyRound className="h-4 w-4" />
          {savingPass ? "Updating Password..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}
