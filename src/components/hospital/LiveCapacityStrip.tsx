"use client";

import { useCallback, useState } from "react";
import { Activity, HeartPulse, Siren, Wind } from "lucide-react";
import { useLiveBeds } from "@/hooks/useLiveBeds";
import type { LiveNetworkStatsDTO } from "@/lib/hospitalQueries";
import { LiveDot } from "./LiveDot";

const FEATURED_SLUGS = ["emergency", "icu", "oxygen", "ventilator"] as const;

function getCardMeta(slug: string) {
  switch (slug) {
    case "emergency":
      return {
        label: "Emergency Beds",
        icon: Siren,
        accent: "bg-red-50 text-[#E04F5F]",
      };
    case "icu":
      return {
        label: "ICU Beds",
        icon: HeartPulse,
        accent: "bg-[#F5F3FF] dark:bg-purple-950/40 text-[#7C3AED] dark:text-purple-400",
      };
    case "oxygen":
      return {
        label: "Oxygen Beds",
        icon: Wind,
        accent: "bg-sky-50 text-sky-700",
      };
    case "ventilator":
    default:
      return {
        label: "Ventilator Beds",
        icon: Activity,
        accent: "bg-purple-50 text-[#7C3AED] dark:text-purple-400",
      };
  }
}

export function LiveCapacityStrip({
  initialStats,
}: {
  initialStats: LiveNetworkStatsDTO;
}) {
  const [stats, setStats] = useState<LiveNetworkStatsDTO>(initialStats);

  const refreshStats = useCallback(async () => {
    try {
      const res = await fetch("/api/stats/live", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as LiveNetworkStatsDTO;
      setStats(data);
    } catch {
      // Silent retry on next poll tick
    }
  }, []);

  const { connected } = useLiveBeds({
    channelName: "beds",
    onBedUpdate: () => {
      void refreshStats();
    },
    onPoll: refreshStats,
  });

  const cards = FEATURED_SLUGS.map((slug) => {
    const found = stats.byBedType.find((b) => b.slug === slug);
    return {
      slug,
      availableBeds: found?.availableBeds ?? 0,
      totalBeds: found?.totalBeds ?? 0,
    };
  });

  return (
    <section aria-label="Live network capacity" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A] dark:text-slate-100 sm:text-2xl">
            Live Network Capacity
          </h2>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Real-time bed counts across {stats.hospitalCount} verified hospitals
          </p>
        </div>
        <LiveDot connected={connected} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((card) => {
          const meta = getCardMeta(card.slug);
          const Icon = meta.icon;
          return (
            <div
              key={card.slug}
              className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs transition hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${meta.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                {connected ? (
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#7C3AED]" />
                ) : null}
              </div>
              <p className="mt-4 text-3xl font-bold tabular-nums text-[#0F172A] dark:text-slate-100">
                {card.availableBeds}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                {meta.label}
              </p>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                of {card.totalBeds} total capacity
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
