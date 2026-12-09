"use client";

import { ArrowUpRight } from "lucide-react";
import { formatMoney } from "@/lib/format";

export interface AccountabilityData {
  agentName?: string;
  allocatedQty: number;
  soldQty: number;
  remainingQty: number;
  allocatedValueCents: number;
  soldValueCents: number;
  unsoldValueCents: number;
  verifiedRemittanceCents: number;
  pendingRemittanceCents: number;
  outstandingBalanceCents: number;
}

export function AgentAccountabilityCard({
  data,
  subtitle = "Agent financial accountability",
}: {
  data: AccountabilityData;
  subtitle?: string;
}) {
  const total = Math.max(1, data.allocatedValueCents);
  const receivedPct = Math.min(100, (data.verifiedRemittanceCents / total) * 100);
  const outstandingPct = Math.min(
    100 - receivedPct,
    (data.outstandingBalanceCents / total) * 100
  );
  const unsoldPct = Math.max(0, 100 - receivedPct - outstandingPct);

  return (
    <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm shadow-[#052659]/5 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#5483B3]">{subtitle}</p>
          {data.agentName && (
            <h3 className="mt-0.5 text-lg font-bold text-[#021024]">{data.agentName}</h3>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#C1E8FF]/60 px-3 py-1 text-xs font-semibold text-[#052659]">
            {data.soldQty} / {data.allocatedQty} sold
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F5F9] text-[#052659]">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </div>
      </div>

      {/* Featured Deep Royal Blue Card Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl bg-[#F2F5F9] p-4">
          <div className="text-[11px] font-medium text-[#5483B3]">Allocated value</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#021024]">
            {formatMoney(data.allocatedValueCents)}
          </div>
        </div>
        <div className="rounded-2xl bg-[#F2F5F9] p-4">
          <div className="text-[11px] font-medium text-[#5483B3]">Tickets sold</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#021024]">
            {formatMoney(data.soldValueCents)}
          </div>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-[#052659] to-[#021024] p-4 text-white">
          <div className="text-[11px] font-medium text-[#C1E8FF]">Verified remittance</div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {formatMoney(data.verifiedRemittanceCents)}
          </div>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
          <div className="text-[11px] font-medium text-rose-600">Outstanding balance</div>
          <div className="mt-1 font-display text-2xl font-bold text-rose-700">
            {formatMoney(data.outstandingBalanceCents)}
          </div>
        </div>
      </div>

      {/* Distribution of allocated value */}
      <div className="border-t border-[#7DA0CA]/20 pt-4 space-y-3">
        <div className="flex items-center justify-between text-xs text-[#5483B3]">
          <span className="font-medium">Distribution of allocated value</span>
          {data.pendingRemittanceCents > 0 && (
            <span className="rounded-full bg-[#C1E8FF]/60 px-2.5 py-0.5 text-[11px] font-semibold text-[#052659]">
              {formatMoney(data.pendingRemittanceCents)} pending verification
            </span>
          )}
        </div>

        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#F2F5F9]">
          <div
            style={{ width: `${receivedPct}%` }}
            className="bg-[#052659] transition-all"
            title={`Money received: ${formatMoney(data.verifiedRemittanceCents)}`}
          />
          <div
            style={{ width: `${outstandingPct}%` }}
            className="bg-[#5483B3] transition-all"
            title={`Outstanding sales: ${formatMoney(data.outstandingBalanceCents)}`}
          />
          <div
            style={{ width: `${unsoldPct}%` }}
            className="bg-[#C1E8FF] transition-all"
            title={`Unsold ticket value: ${formatMoney(data.unsoldValueCents)}`}
          />
        </div>

        <div className="grid gap-2 sm:grid-cols-3 text-xs pt-1">
          <div className="flex items-center justify-between sm:justify-start sm:gap-2">
            <span className="flex items-center gap-1.5 text-[#5483B3]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#052659]" />
              Money received
            </span>
            <span className="font-bold text-[#021024]">
              {formatMoney(data.verifiedRemittanceCents)}
            </span>
          </div>
          <div className="flex items-center justify-between sm:justify-start sm:gap-2">
            <span className="flex items-center gap-1.5 text-[#5483B3]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#5483B3]" />
              Outstanding sales
            </span>
            <span className="font-bold text-[#021024]">
              {formatMoney(data.outstandingBalanceCents)}
            </span>
          </div>
          <div className="flex items-center justify-between sm:justify-start sm:gap-2">
            <span className="flex items-center gap-1.5 text-[#5483B3]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#C1E8FF] border border-[#7DA0CA]" />
              Unsold value
            </span>
            <span className="font-bold text-[#021024]">
              {formatMoney(data.unsoldValueCents)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
