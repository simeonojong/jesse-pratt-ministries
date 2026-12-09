"use client";

import { useEffect, useState } from "react";

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  started: boolean;
}

function computeTimeLeft(targetIso: string): TimeLeft {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, started: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, started: false };
}

export function ConcertCountdown({ targetIso }: { targetIso: string }) {
  const [time, setTime] = useState<TimeLeft>(() => computeTimeLeft(targetIso));

  useEffect(() => {
    setTime(computeTimeLeft(targetIso));
    const id = setInterval(() => {
      setTime(computeTimeLeft(targetIso));
    }, 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  if (time.started) {
    return (
      <div className="rounded-xl border border-[#C1E8FF]/30 bg-[#052659]/70 px-5 py-4 text-center">
        <span className="font-display text-lg font-bold text-[#C1E8FF]">
          Jesse Pratt Concert 2026 Is Live Now — ELBC Theatre, Paynesville
        </span>
      </div>
    );
  }

  const units = [
    { label: "Days", value: String(time.days).padStart(2, "0") },
    { label: "Hours", value: String(time.hours).padStart(2, "0") },
    { label: "Minutes", value: String(time.minutes).padStart(2, "0") },
    { label: "Seconds", value: String(time.seconds).padStart(2, "0") },
  ];

  return (
    <div className="rounded-xl border border-white/15 bg-[#052659]/55 p-3 sm:p-5">
      <div className="grid grid-cols-4 divide-x divide-white/15 text-center">
        {units.map((u) => (
          <div key={u.label} className="px-1 sm:px-2">
            <div className="font-display text-2xl sm:text-4xl font-bold tabular-nums tracking-tight text-white">
              {u.value}
            </div>
            <div className="mt-1 text-[9px] sm:text-[11px] font-medium uppercase tracking-[0.06em] sm:tracking-[0.14em] text-[#C1E8FF]/80">
              {u.label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
