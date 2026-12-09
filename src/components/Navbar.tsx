"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, LogOut } from "lucide-react";
import { JpmLogo } from "./JpmLogo";
import { NotificationCenter } from "./NotificationCenter";

interface NavUser {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  role: string;
}

const ROLE_PORTALS: Record<string, { label: string; href: string }> = {
  super_admin: { label: "Admin", href: "/admin" },
  event_admin: { label: "Admin", href: "/admin" },
  agent: { label: "Agent Portal", href: "/agent" },
  finance_officer: { label: "Finance", href: "/finance" },
  gate_officer: { label: "Gate", href: "/gate" },
  attendee: { label: "Ministry Hub", href: "/community" },
};

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<NavUser | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isPortal =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/agent") ||
    pathname.startsWith("/finance") ||
    pathname.startsWith("/gate") ||
    pathname.startsWith("/community") ||
    pathname.startsWith("/library") ||
    pathname.startsWith("/blog");

  useEffect(() => {
    const fetchMe = () =>
      fetch("/api/auth/me")
        .then((r) => r.json())
        .then((d) => setUser(d.user ?? null))
        .catch(() => setUser(null));
    fetchMe();
    window.addEventListener("jpm-profile-updated", fetchMe);
    return () => window.removeEventListener("jpm-profile-updated", fetchMe);
  }, [pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/");
    router.refresh();
  }

  const portal = user ? ROLE_PORTALS[user.role] : null;

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#021024]/10 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="shrink-0" aria-label="Jesse Pratt Ministries">
          <JpmLogo variant="dark" size="sm" />
        </Link>

        <nav className="hidden items-center gap-7 text-xs font-medium text-[#021024]/75 md:flex">
          {isPortal && user ? (
            <>
              {(user.role === "super_admin" || user.role === "event_admin") && (
                <>
                  <Link
                    href="/admin"
                    className={`py-1 transition ${
                      pathname === "/admin"
                        ? "font-semibold text-[#021024] border-b-2 border-[#052659]"
                        : "hover:text-[#021024]"
                    }`}
                  >
                    Dashboard
                  </Link>
                  <Link
                    href="/finance"
                    className={`py-1 transition ${
                      pathname === "/finance"
                        ? "font-semibold text-[#021024] border-b-2 border-[#052659]"
                        : "hover:text-[#021024]"
                    }`}
                  >
                    Finance
                  </Link>
                  <Link
                    href="/gate"
                    className={`py-1 transition ${
                      pathname === "/gate"
                        ? "font-semibold text-[#021024] border-b-2 border-[#052659]"
                        : "hover:text-[#021024]"
                    }`}
                  >
                    Gate Check-In
                  </Link>
                  <Link
                    href="/community"
                    className={`py-1 transition ${
                      pathname === "/community"
                        ? "font-semibold text-[#021024] border-b-2 border-[#052659]"
                        : "hover:text-[#021024]"
                    }`}
                  >
                    Community
                  </Link>
                </>
              )}
              {user.role === "agent" && (
                <Link href="/agent" className="font-semibold text-[#021024]">
                  Agent Workspace
                </Link>
              )}
              {user.role === "finance_officer" && (
                <Link href="/finance" className="font-semibold text-[#021024]">
                  Finance Reconciliation
                </Link>
              )}
              {user.role === "gate_officer" && (
                <Link href="/gate" className="font-semibold text-[#021024]">
                  Gate Scanner
                </Link>
              )}
              {user.role === "attendee" && (
                <Link href="/community" className="font-semibold text-[#021024]">
                  Ministry Hub
                </Link>
              )}
              <Link
                href="/library"
                className={`py-1 transition ${
                  pathname === "/library"
                    ? "font-semibold text-[#021024] border-b-2 border-[#052659]"
                    : "hover:text-[#021024]"
                }`}
              >
                Library
              </Link>
              <Link
                href="/blog"
                className={`py-1 transition ${
                  pathname === "/blog"
                    ? "font-semibold text-[#021024] border-b-2 border-[#052659]"
                    : "hover:text-[#021024]"
                }`}
              >
                JPM Blog
              </Link>
              <Link href="/" className="hover:text-[#021024] transition">
                Public Site
              </Link>
            </>
          ) : (
            <>
              <Link href="/#concert" className="hover:text-[#021024] transition">
                Concert 2026
              </Link>
              <Link href="/#gallery" className="hover:text-[#021024] transition">
                Gallery
              </Link>
              <Link href="/#about" className="hover:text-[#021024] transition">
                About
              </Link>
              <Link href="/#music" className="hover:text-[#021024] transition">
                Music
              </Link>
              <Link href="/library" className="hover:text-[#021024] transition">
                Library
              </Link>
              <Link href="/blog" className="hover:text-[#021024] transition">
                JPM Blog
              </Link>
              <Link href="/#bookings" className="hover:text-[#021024] transition">
                Bookings
              </Link>
              <Link
                href="/claim-ticket"
                className={`font-semibold transition ${
                  pathname === "/claim-ticket" ? "text-[#052659]" : "text-[#052659] hover:text-[#021024]"
                }`}
              >
                Register Ticket
              </Link>
              <Link
                href="/tickets"
                className={`font-semibold transition ${
                  pathname === "/tickets" ? "text-[#052659]" : "text-[#052659] hover:text-[#021024]"
                }`}
              >
                Find Ticket
              </Link>
            </>
          )}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {user && portal ? (
            <>
              <NotificationCenter />
              <Link
                href="/profile"
                title="My Profile & Password"
                className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-[#021024]/15 bg-[#F2F5F9] text-xs font-bold text-[#052659] hover:border-[#052659] transition"
              >
                {user.avatarUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  user.fullName.charAt(0).toUpperCase()
                )}
              </Link>
              <Link
                href={portal.href}
                className="rounded-lg bg-[#052659] px-4 py-2 text-xs font-semibold text-white hover:bg-[#021024] transition"
              >
                {user.fullName.split(" ")[0]} · {portal.label}
              </Link>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#021024]/15 text-[#021024] hover:bg-[#F2F5F9] transition"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-[#021024] px-4 py-2 text-xs font-semibold text-white hover:bg-[#052659] transition"
            >
              Sign In
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          {user && <NotificationCenter />}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#021024]/15 text-[#021024]"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#021024]/10 bg-white px-4 py-4 pb-safe md:hidden space-y-1.5 text-sm font-medium text-[#021024] shadow-lg max-h-[calc(100dvh-4rem)] overflow-y-auto">
          {user ? (
            <>
              <div className="px-3 py-2 mb-2 rounded-xl bg-[#F2F5F9] flex items-center justify-between">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#021024] truncate">{user.fullName}</div>
                  <div className="text-[11px] text-[#5483B3] uppercase">{user.role.replace("_", " ")}</div>
                </div>
                <button
                  onClick={handleLogout}
                  className="rounded-lg bg-white border border-[#021024]/15 px-3 py-1.5 text-xs font-semibold text-[#021024]"
                >
                  Sign Out
                </button>
              </div>

              {(user.role === "super_admin" || user.role === "event_admin") && (
                <>
                  <Link href="/admin" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9] font-semibold">
                    Admin Dashboard
                  </Link>
                  <Link href="/finance" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9]">
                    Finance Portal
                  </Link>
                  <Link href="/gate" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9]">
                    Gate Check-In
                  </Link>
                  <Link href="/community" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9]">
                    Community Hub
                  </Link>
                </>
              )}
              {user.role === "agent" && (
                <Link href="/agent" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 bg-[#F2F5F9] font-semibold">
                  Agent Workspace
                </Link>
              )}
              {user.role === "finance_officer" && (
                <Link href="/finance" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 bg-[#F2F5F9] font-semibold">
                  Finance Reconciliation
                </Link>
              )}
              {user.role === "gate_officer" && (
                <Link href="/gate" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 bg-[#F2F5F9] font-semibold">
                  Gate Check-In Scanner
                </Link>
              )}
              {user.role === "attendee" && (
                <Link href="/community" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 bg-[#F2F5F9] font-semibold">
                  Ministry Hub
                </Link>
              )}

              <Link href="/profile" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 font-semibold text-[#052659] hover:bg-[#F2F5F9]">
                My Profile, Photo & Password
              </Link>
              <Link href="/library" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9]">
                Ministry Library (Songs, Videos, Books)
              </Link>
              <Link href="/blog" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9]">
                JPM Blog & Testimonials
              </Link>
              <Link href="/claim-ticket" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9]">
                Register Physical Ticket
              </Link>
              <Link href="/tickets" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9]">
                Find / Verify Ticket
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  window.dispatchEvent(new CustomEvent("jpm-open-pwa-install"));
                }}
                className="block w-full text-left rounded-xl px-3 py-2.5 text-xs font-semibold text-[#5483B3] hover:bg-[#F2F5F9]"
              >
                Install JPM App on Phone (iPhone / Android)
              </button>
              <Link href="/" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 text-[#5483B3] hover:bg-[#F2F5F9]">
                Public Website
              </Link>
            </>
          ) : (
            <>
              <Link href="/#concert" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9]">
                Concert 2026
              </Link>
              <Link href="/#gallery" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9]">
                Gallery
              </Link>
              <Link href="/profile" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 font-semibold text-[#052659] hover:bg-[#F2F5F9]">
                My Profile, Photo & Password
              </Link>
              <Link href="/library" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9]">
                Ministry Library
              </Link>
              <Link href="/blog" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9]">
                JPM Blog
              </Link>
              <Link href="/#bookings" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-[#F2F5F9]">
                Bookings
              </Link>
              <Link href="/claim-ticket" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 font-semibold text-[#052659] bg-[#C1E8FF]/25 hover:bg-[#C1E8FF]/40">
                Already Bought a Ticket? Register Here
              </Link>
              <Link href="/tickets" onClick={() => setMobileOpen(false)} className="block rounded-xl px-3 py-2.5 font-semibold text-[#052659] hover:bg-[#F2F5F9]">
                Find My Ticket
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  window.dispatchEvent(new CustomEvent("jpm-open-pwa-install"));
                }}
                className="block w-full text-left rounded-xl px-3 py-2.5 text-xs font-semibold text-[#5483B3] hover:bg-[#F2F5F9]"
              >
                Install JPM App on Phone (iPhone / Android)
              </button>
              <div className="pt-3 border-t border-[#021024]/10">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="block w-full text-center rounded-xl bg-[#021024] px-4 py-3 text-xs font-semibold text-white"
                >
                  Sign In / Create Account
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </header>
  );
}
