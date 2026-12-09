"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "jpm_pwa_prompt_dismissed_until";

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Register service worker so browsers recognize the PWA as installable
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    // Already running as an installed app — never prompt
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    if (isStandalone) return;

    // Respect recent dismissal
    try {
      const until = Number(localStorage.getItem(DISMISS_KEY) || "0");
      if (until > Date.now()) return;
    } catch {
      // ignore storage errors
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua) && !/crios|fxios/.test(ua);
    setIsIos(iosDevice);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    // On iOS Safari (which doesn't fire beforeinstallprompt) or desktop browsers, show clean install prompt after 2s
    const timer = setTimeout(() => {
      if (iosDevice) {
        setVisible(true);
      }
    }, 2000);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      clearTimeout(timer);
    };
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      // Hide for 7 days
      localStorage.setItem(DISMISS_KEY, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
    } catch {
      // ignore
    }
  }

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setVisible(false);
    }
    setDeferredPrompt(null);
  }

  if (!visible) return null;

  return (
    <div className="no-print fixed bottom-20 left-3 right-3 z-50 md:bottom-5 md:left-auto md:right-5 md:w-[360px]">
      <div className="rounded-2xl border border-[#7DA0CA]/35 bg-[#021024] p-4 text-white shadow-2xl shadow-[#021024]/40 flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/icon-192.png"
          alt="Jesse Pratt App Icon"
          className="h-11 w-11 rounded-xl shrink-0 border border-white/15"
        />

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-display text-sm font-bold text-white leading-tight">
                Install Jesse Pratt App
              </div>
              <p className="text-[11px] text-[#C1E8FF]/80 mt-0.5 leading-snug">
                {isIos
                  ? "Add to your Home Screen for quick tickets, live chat, and worship streams."
                  : "Get instant access to Concert 2026 tickets, live chat, and music streams."}
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss install prompt"
              className="p-1 rounded-lg text-[#7DA0CA] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {deferredPrompt ? (
            <button
              type="button"
              onClick={handleInstall}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#C1E8FF] py-2 text-xs font-bold text-[#021024] hover:bg-white"
            >
              <Download className="h-3.5 w-3.5" />
              Install App
            </button>
          ) : isIos ? (
            <div className="flex items-center gap-1.5 rounded-lg bg-[#052659] px-3 py-2 text-[11px] text-[#C1E8FF]">
              <Share className="h-3.5 w-3.5 shrink-0" />
              <span>
                Tap <strong>Share</strong> then <strong>Add to Home Screen</strong>
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
