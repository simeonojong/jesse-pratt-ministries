"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import jsQR from "jsqr";
import {
  QrCode,
  Camera,
  CameraOff,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  AlertCircle,
} from "lucide-react";
import { TicketClaimsReviewPanel } from "@/components/TicketClaimsReviewPanel";

interface GateState {
  events: Array<{ id: string; name: string; venue: string; status: string }>;
  activeEvent: { id: string; name: string; venue: string } | null;
  stats: { totalConfirmed: number; totalCheckedIn: number };
  matches: Array<{
    id: string;
    ticketNumber: string;
    physicalSerial: string | null;
    attendeeName: string;
    attendeePhone: string;
    categoryName: string;
    status: string;
    checkedInAt: string | null;
    checkedInGate: string | null;
  }>;
  recentLogs: Array<{
    id: string;
    ticketNumberScanned: string;
    gateLocation: string;
    result: string;
    notes: string | null;
    scannedAt: string;
  }>;
}

interface ScanOutcome {
  admitted: boolean;
  result: string;
  message: string;
  ticket?: {
    ticketNumber: string;
    physicalSerial: string | null;
    attendeeName: string;
    categoryName: string;
    status: string;
    checkedInGate: string | null;
  };
}

export default function GateCheckInPage() {
  const [data, setData] = useState<GateState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gateLocation, setGateLocation] = useState("Main Gate");
  const [codeInput, setCodeInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [scanning, setScanning] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [view, setView] = useState<"scanner" | "claims">("scanner");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastCodeRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const loadGate = useCallback(async (eventId?: string, q?: string) => {
    try {
      const params = new URLSearchParams();
      if (eventId) params.set("eventId", eventId);
      if (q) params.set("q", q);
      const res = await fetch(`/api/gate/search?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Sign in as Gate Officer or Admin");
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load gate portal");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGate();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [loadGate]);

  const performCheckIn = useCallback(
    async (code: string) => {
      if (!data?.activeEvent || !code.trim()) return;
      setScanning(true);
      try {
        const res = await fetch("/api/gate/checkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId: data.activeEvent.id,
            code: code.trim(),
            gateLocation,
          }),
        });
        const json = await res.json();
        setOutcome(json);
        setCodeInput("");
        await loadGate(data.activeEvent.id, searchQuery);
      } finally {
        setScanning(false);
      }
    },
    [data?.activeEvent, gateLocation, loadGate, searchQuery]
  );

  function stopCamera() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  }

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          const tick = () => {
            const video = videoRef.current;
            const canvas = canvasRef.current;
            if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext("2d");
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const qr = jsQR(img.data, img.width, img.height);
                if (qr?.data) {
                  const now = Date.now();
                  if (
                    qr.data !== lastCodeRef.current.code ||
                    now - lastCodeRef.current.at > 4000
                  ) {
                    lastCodeRef.current = { code: qr.data, at: now };
                    performCheckIn(qr.data);
                  }
                }
              }
            }
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      }, 100);
    } catch {
      alert("Unable to access camera. Enter ticket numbers or serials manually.");
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-[#5483B3]">Loading Gate Check-In...</div>;
  }
  if (error || !data) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <AlertCircle className="h-10 w-10 text-[#052659] mx-auto" />
        <p className="text-sm text-[#021024]">{error || "Access denied"}</p>
        <Link href="/login" className="inline-block rounded-full bg-[#052659] px-6 py-2.5 text-xs font-semibold text-white">
          Sign In as Gate Officer
        </Link>
      </div>
    );
  }

  const pct =
    data.stats.totalConfirmed > 0
      ? Math.round((data.stats.totalCheckedIn / data.stats.totalConfirmed) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#021024]">
            Gate <span className="font-normal text-[#7DA0CA]">Check-In</span>
          </h1>
          <p className="text-xs text-[#5483B3] mt-0.5">{data.activeEvent?.name}</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={gateLocation}
            onChange={(e) => setGateLocation(e.target.value)}
            className="rounded-full border border-[#7DA0CA]/25 bg-white px-4 py-2 text-xs font-semibold text-[#021024]"
          >
            <option value="Main Gate">Main Gate</option>
            <option value="VIP Gate">VIP Gate</option>
            <option value="VVIP Entrance">VVIP Entrance</option>
          </select>
          <div className="rounded-full bg-[#052659] px-4 py-2 text-xs font-semibold text-white">
            {data.stats.totalCheckedIn} / {data.stats.totalConfirmed} ({pct}%)
          </div>
        </div>
      </div>

      <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 rounded-2xl sm:rounded-full bg-white p-1.5 border border-[#7DA0CA]/20 shadow-xs w-fit max-w-full">
        <button
          type="button"
          onClick={() => setView("scanner")}
          className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
            view === "scanner" ? "bg-[#052659] text-white" : "text-[#5483B3] hover:bg-[#F2F5F9]"
          }`}
        >
          QR & Gate Scanner
        </button>
        <button
          type="button"
          onClick={() => setView("claims")}
          className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
            view === "claims" ? "bg-[#052659] text-white" : "text-[#5483B3] hover:bg-[#F2F5F9]"
          }`}
        >
          Signups & Ticket Claims
        </button>
      </div>

      {view === "claims" ? (
        <TicketClaimsReviewPanel />
      ) : (
        <>
      {outcome && (
        <div
          className={`rounded-[24px] border p-5 flex items-start gap-3 ${
            outcome.admitted
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : outcome.result === "duplicate_blocked"
              ? "border-rose-300 bg-rose-50 text-rose-950"
              : "border-[#5483B3] bg-[#C1E8FF]/50 text-[#021024]"
          }`}
        >
          {outcome.admitted ? (
            <CheckCircle2 className="h-7 w-7 text-emerald-600 shrink-0" />
          ) : outcome.result === "duplicate_blocked" ? (
            <XCircle className="h-7 w-7 text-rose-600 shrink-0" />
          ) : (
            <AlertTriangle className="h-7 w-7 text-[#052659] shrink-0" />
          )}
          <div className="space-y-1">
            <div className="font-display text-lg font-bold">{outcome.message}</div>
            {outcome.ticket && (
              <div className="text-xs opacity-80">
                {outcome.ticket.attendeeName} · <strong>{outcome.ticket.categoryName}</strong> ·{" "}
                <span className="font-mono">{outcome.ticket.ticketNumber}</span>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#021024] flex items-center gap-2">
            <QrCode className="h-4 w-4 text-[#052659]" />
            Scan QR Code or Enter Ticket / Serial
          </h2>
          <button
            type="button"
            onClick={cameraActive ? stopCamera : startCamera}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#C1E8FF]/70 px-4 py-2 text-xs font-semibold text-[#052659] hover:bg-[#C1E8FF]"
          >
            {cameraActive ? (
              <>
                <CameraOff className="h-4 w-4" /> Stop Camera
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" /> Open QR Camera
              </>
            )}
          </button>
        </div>

        {cameraActive && (
          <div className="overflow-hidden rounded-2xl border border-[#7DA0CA]/30 bg-[#021024]">
            <video ref={videoRef} className="w-full max-h-72 object-cover" playsInline muted />
            <canvas ref={canvasRef} className="hidden" />
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            performCheckIn(codeInput);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="Scan QR or enter Ticket # / Physical Serial (PHY-C-1001)"
            className="flex-1 rounded-full border border-[#7DA0CA]/30 bg-[#F2F5F9] px-5 py-3 text-sm font-mono text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={scanning || !codeInput.trim()}
            className="rounded-full bg-[#052659] px-7 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50"
          >
            {scanning ? "Verifying..." : "Verify & Admit"}
          </button>
        </form>
      </div>

      <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-[#021024] flex items-center gap-2">
          <Search className="h-4 w-4 text-[#052659]" />
          Search Attendees
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadGate(data.activeEvent?.id, searchQuery);
          }}
          className="flex gap-2"
        >
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, phone, ticket #, or serial..."
            className="flex-1 rounded-full border border-[#7DA0CA]/30 bg-[#F2F5F9] px-5 py-2.5 text-sm text-[#021024]"
          />
          <button
            type="submit"
            className="rounded-full bg-[#021024] px-6 py-2.5 text-xs font-semibold text-white"
          >
            Search
          </button>
        </form>

        {data.matches.length > 0 && (
          <div className="space-y-2">
            {data.matches.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F2F5F9] p-4 text-xs"
              >
                <div>
                  <div className="font-bold text-[#021024]">{m.attendeeName}</div>
                  <div className="text-[#5483B3]">
                    {m.attendeePhone} · {m.categoryName} ·{" "}
                    <span className="font-mono text-[#052659]">{m.ticketNumber}</span>
                  </div>
                </div>
                {m.status === "confirmed" ? (
                  <button
                    type="button"
                    onClick={() => performCheckIn(m.ticketNumber)}
                    className="rounded-full bg-[#052659] px-4 py-2 text-xs font-semibold text-white hover:bg-[#021024]"
                  >
                    Check In
                  </button>
                ) : (
                  <span className="rounded-full bg-[#C1E8FF] px-3 py-1 text-[10px] font-bold uppercase text-[#052659]">
                    {m.status.replace("_", " ")}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-[#7DA0CA]/20 px-6 py-4 text-sm font-bold text-[#021024]">
          Recent Gate Log
        </div>
        <div className="divide-y divide-[#7DA0CA]/15 text-xs">
          {data.recentLogs.map((l) => (
            <div key={l.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
              <div>
                <span className="font-mono font-semibold text-[#021024]">{l.ticketNumberScanned}</span>
                <span className="text-[#5483B3]"> · {l.gateLocation}</span>
              </div>
              <span
                className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                  l.result === "admitted"
                    ? "bg-[#052659] text-white"
                    : "bg-rose-100 text-rose-700"
                }`}
              >
                {l.result.replace("_", " ")}
              </span>
            </div>
          ))}
        </div>
      </div>
        </>
      )}
    </div>
  );
}
