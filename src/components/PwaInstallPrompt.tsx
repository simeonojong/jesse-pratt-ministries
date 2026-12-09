"use client";

import { useEffect, useState } from "react";
import { Download, Share, PlusSquare, X, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "jpm_pwa_prompt_dismissed_until";

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isIosNonSafari, setIsIosNonSafari] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice =
      /iphone|ipad|ipod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const nonSafariIos = iosDevice && /crios|fxios|fban|fbav|instagram|whatsapp/.test(ua);

    setIsIos(iosDevice);
    setIsIosNonSafari(nonSafariIos);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!standalone) {
        try {
          const until = Number(localStorage.getItem(DISMISS_KEY) || "0");
          if (until <= Date.now()) setVisible(true);
        } catch {
          setVisible(true);
        }
      }
    };

    const handleManualOpen = () => {
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("jpm-open-pwa-install", handleManualOpen);

    let timer: ReturnType<typeof setTimeout> | null = null;
    if (!standalone) {
      let dismissed = false;
      try {
        const until = Number(localStorage.getItem(DISMISS_KEY) || "0");
        dismissed = until > Date.now();
      } catch {
        dismissed = false;
      }

      if (!dismissed && iosDevice) {
        timer = setTimeout(() => {
          setVisible(true);
        }, 1800);
      }
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("jpm-open-pwa-install", handleManualOpen);
      if (timer) clearTimeout(timer);
    };
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + 3 * 24 * 60 * 60 * 1000));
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

  if (!visible || isStandalone) return null;

  return (
    <div
      className="no-print fixed left-3 right-3 z-50 md:bottom-5 md:left-auto md:right-5 md:w-[380px]"
      style={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom))" }}
    >
      <div className="rounded-2xl border border-[#7DA0CA]/35 bg-[#021024] p-4 text-white shadow-2xl shadow-[#021024]/50 flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/icon-192.png"
          alt="Jesse Pratt App Icon"
          className="h-12 w-12 rounded-xl shrink-0 border border-white/15"
        />

        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-display text-sm font-bold text-white leading-tight">
                Install Jesse Pratt App
              </div>
              <p className="text-[11px] text-[#C1E8FF]/85 mt-0.5 leading-snug">
                {isIos
                  ? "Add JPM to your iPhone Home Screen for full-screen tickets, live chat, and music."
                  : "Install the JPM app for fast access to Concert 2026 tickets, live chat, and music."}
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
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C1E8FF] py-2.5 text-xs font-bold text-[#021024] hover:bg-white"
            >
              <Download className="h-3.5 w-3.5" />
              Install App Now
            </button>
          ) : isIos ? (
            <div className="rounded-xl bg-[#052659] p-3 text-[11px] text-[#C1E8FF] space-y-1.5">
              {isIosNonSafari && (
                <div className="rounded-lg bg-amber-400/15 border border-amber-300/30 px-2.5 py-1.5 text-amber-200 font-medium">
                  First tap <strong>Open in Safari</strong> (bottom-right compass icon) if you opened
                  this from WhatsApp or Chrome.
                </div>
              )}
              <div className="flex items-center gap-2">
                <Share className="h-3.5 w-3.5 shrink-0 text-white" />
                <span>
                  1. Tap the <strong>Share</strong> button at the bottom of Safari
                </span>
              </div>
              <div className="flex items-center gap-2">
                <PlusSquare className="h-3.5 w-3.5 shrink-0 text-white" />
                <span>
                  2. Scroll down & tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl bg-[#052659] px-3 py-2 text-[11px] text-[#C1E8FF]">
              <Smartphone className="h-3.5 w-3.5 shrink-0 text-white" />
              <span>
                Open your browser menu (⋮) and tap <strong>Add to Home Screen</strong> or{" "}
                <strong>Install App</strong>.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
