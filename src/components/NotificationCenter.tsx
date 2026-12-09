"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AtSign, Bell, BellRing, MessageCircle, Newspaper, X } from "lucide-react";

interface AppNotificationItem {
  id: string;
  type: "post" | "mention" | "message";
  title: string;
  body: string;
  href: string;
  createdAt: string;
}

const LAST_READ_KEY = "jpm_notifications_last_read_ms";

async function dispatchSystemNotification(item: AppNotificationItem) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(item.title, {
        body: item.body,
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag: item.id,
        data: { url: item.href },
      });
      return;
    }
  } catch {
    // fallback below
  }

  try {
    new Notification(item.title, {
      body: item.body,
      icon: "/icons/icon-192.png",
      tag: item.id,
    });
  } catch {
    // ignore if browser blocks direct Notification constructor
  }
}

export function NotificationCenter() {
  const [items, setItems] = useState<AppNotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [lastReadMs, setLastReadMs] = useState<number>(0);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    "default"
  );
  const [liveToast, setLiveToast] = useState<AppNotificationItem | null>(null);

  const knownIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(LAST_READ_KEY) || "0");
      setLastReadMs(saved);
    } catch {
      setLastReadMs(0);
    }
    if (typeof window !== "undefined" && "Notification" in window) {
      setPermission(Notification.permission);
    } else {
      setPermission("unsupported");
    }
  }, []);

  const pollNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/feed", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.authenticated) return;

      const incoming: AppNotificationItem[] = data.notifications ?? [];
      setItems(incoming);

      if (!initializedRef.current) {
        incoming.forEach((n) => knownIdsRef.current.add(n.id));
        initializedRef.current = true;
        return;
      }

      // Detect newly arrived posts, messages, or @mentions since last poll
      const brandNew = incoming.filter((n) => !knownIdsRef.current.has(n.id));
      if (brandNew.length > 0) {
        brandNew.forEach((n) => knownIdsRef.current.add(n.id));
        const top =
          brandNew.find((n) => n.type === "mention") ||
          brandNew.find((n) => n.type === "post") ||
          brandNew[0];
        setLiveToast(top);
        dispatchSystemNotification(top);
        setTimeout(() => {
          setLiveToast((curr) => (curr?.id === top.id ? null : curr));
        }, 7000);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    pollNotifications();
    const id = setInterval(pollNotifications, 12_000);
    return () => clearInterval(id);
  }, [pollNotifications]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  function markAllRead() {
    const now = Date.now();
    setLastReadMs(now);
    try {
      localStorage.setItem(LAST_READ_KEY, String(now));
    } catch {
      // ignore
    }
  }

  async function enableDeviceAlerts() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
    } catch {
      // ignore
    }
  }

  const unreadCount = items.filter(
    (n) => new Date(n.createdAt).getTime() > lastReadMs
  ).length;

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) markAllRead();
        }}
        aria-label="Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#021024]/15 text-[#021024] hover:bg-[#F2F5F9] transition"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {open && (
        <div className="fixed left-3 right-3 top-[68px] z-50 sm:absolute sm:left-auto sm:right-0 sm:top-11 sm:w-96 rounded-2xl border border-[#7DA0CA]/30 bg-white shadow-2xl shadow-[#021024]/20 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#7DA0CA]/20 bg-[#F2F5F9] px-4 py-3">
            <span className="font-display text-sm font-bold text-[#021024]">
              Notifications
            </span>
            <div className="flex items-center gap-2">
              {permission === "default" && (
                <button
                  type="button"
                  onClick={enableDeviceAlerts}
                  className="inline-flex items-center gap-1 rounded-full bg-[#052659] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#021024]"
                >
                  <BellRing className="h-3 w-3" />
                  Enable Alerts
                </button>
              )}
              <button
                type="button"
                onClick={markAllRead}
                className="text-[11px] font-semibold text-[#5483B3] hover:text-[#021024]"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="max-h-[65dvh] overflow-y-auto divide-y divide-[#7DA0CA]/15">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#5483B3]">
                No recent posts, messages, or mentions yet.
              </div>
            ) : (
              items.map((n) => (
                <Link
                  key={n.id}
                  href={n.href}
                  onClick={() => setOpen(false)}
                  className="flex items-start gap-3 px-4 py-3 hover:bg-[#F2F5F9] transition"
                >
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      n.type === "mention"
                        ? "bg-amber-100 text-amber-800"
                        : n.type === "post"
                          ? "bg-[#C1E8FF] text-[#052659]"
                          : "bg-[#F2F5F9] text-[#5483B3]"
                    }`}
                  >
                    {n.type === "mention" ? (
                      <AtSign className="h-4 w-4" />
                    ) : n.type === "post" ? (
                      <Newspaper className="h-4 w-4" />
                    ) : (
                      <MessageCircle className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#021024] line-clamp-1">
                      {n.title}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#5483B3] line-clamp-2">
                      {n.body}
                    </p>
                    <div className="mt-1 text-[10px] text-[#7DA0CA]">
                      {new Date(n.createdAt).toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      )}

      {/* Live Floating In-App Alert Banner when a new Post, Message, or @Mention arrives */}
      {liveToast && (
        <div className="no-print fixed left-3 right-3 top-[70px] z-50 md:left-auto md:right-4 md:w-96">
          <div className="flex items-start gap-3 rounded-2xl border border-[#C1E8FF]/40 bg-[#021024] p-3.5 text-white shadow-2xl">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#C1E8FF] text-[#021024]">
              {liveToast.type === "mention" ? (
                <AtSign className="h-4 w-4" />
              ) : liveToast.type === "post" ? (
                <Newspaper className="h-4 w-4" />
              ) : (
                <MessageCircle className="h-4 w-4" />
              )}
            </div>
            <Link
              href={liveToast.href}
              onClick={() => setLiveToast(null)}
              className="min-w-0 flex-1"
            >
              <div className="text-xs font-bold text-white line-clamp-1">
                {liveToast.title}
              </div>
              <p className="mt-0.5 text-[11px] text-[#C1E8FF]/85 line-clamp-2">
                {liveToast.body}
              </p>
            </Link>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="p-1 text-[#7DA0CA] hover:text-white"
              aria-label="Close alert"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
