"use client";

import { Printer } from "lucide-react";

export function PrintTicketButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-full border border-[#7DA0CA]/30 bg-white px-6 py-2.5 text-xs font-semibold text-[#052659] hover:bg-[#C1E8FF]/40 shadow-xs transition"
    >
      <Printer className="h-4 w-4" />
      Print / Save Ticket Pass
    </button>
  );
}
