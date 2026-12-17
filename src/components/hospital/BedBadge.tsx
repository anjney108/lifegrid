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
      className={`inline-flex items-center gap-1.5 rounded-lg border font-medium transition ${
        compact ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-xs"
      } ${
        hasBeds
          ? "border-violet-200/90 bg-violet-50/90 text-violet-700 dark:border-violet-500/30 dark:bg-violet-950/45 dark:text-violet-300"
          : "border-slate-200/80 bg-slate-50 text-slate-500 dark:border-white/10 dark:bg-slate-800/80 dark:text-slate-300"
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
        <span className="rounded border border-slate-200/80 bg-white/95 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-900 dark:border-white/10 dark:bg-slate-800 dark:text-slate-100">
          {bookingFee > 0 ? `₹${bookingFee}` : "Free"}
        </span>
      ) : null}
    </span>
  );
}
