"use client";

interface BedBadgeProps {
  name: string;
  availableBeds: number;
  totalBeds?: number;
  bookingFee?: number;
  liveConnected?: boolean;
  compact?: boolean;
}

export function BedBadge({
  name,
  availableBeds,
  totalBeds,
  bookingFee,
  liveConnected = false,
  compact = false,
}: BedBadgeProps) {
  const hasBeds = availableBeds > 0;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border font-medium ${
        compact ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-xs"
      } ${
        hasBeds
          ? "border-purple-300 bg-[#F5F3FF] text-[#7C3AED] dark:border-purple-700 dark:bg-purple-950/50 dark:text-purple-300"
          : "border-[#E2E8F0] bg-slate-50 text-[#64748B] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
      }`}
    >
      {liveConnected && hasBeds ? (
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#7C3AED] dark:bg-purple-400" />
      ) : null}
      <span className="font-bold tabular-nums">{availableBeds}</span>
      <span>{name}</span>
      {typeof totalBeds === "number" ? (
        <span className="text-[#64748B] dark:text-slate-400">/ {totalBeds}</span>
      ) : null}
      {typeof bookingFee === "number" ? (
        <span className="rounded border border-slate-200/80 bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-[#0F172A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
          {bookingFee > 0 ? `₹${bookingFee}` : "Free"}
        </span>
      ) : null}
    </span>
  );
}
