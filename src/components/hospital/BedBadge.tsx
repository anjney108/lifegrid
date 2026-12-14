"use client";

interface BedBadgeProps {
  name: string;
  availableBeds: number;
  totalBeds?: number;
  liveConnected?: boolean;
  compact?: boolean;
}

export function BedBadge({
  name,
  availableBeds,
  totalBeds,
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
          ? "border-teal-200 bg-[#F0FDFA] text-[#0F766E]"
          : "border-[#E2E8F0] bg-slate-50 text-[#64748B]"
      }`}
    >
      {liveConnected && hasBeds ? (
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#16A34A]" />
      ) : null}
      <span className="font-bold tabular-nums">{availableBeds}</span>
      <span>{name}</span>
      {typeof totalBeds === "number" ? (
        <span className="text-[#64748B]">/ {totalBeds}</span>
      ) : null}
    </span>
  );
}
