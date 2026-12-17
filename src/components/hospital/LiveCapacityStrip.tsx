"use client";

import { useCallback, useState } from "react";
import { Activity, HeartPulse, Siren, Wind } from "lucide-react";
import { useLiveBeds } from "@/hooks/useLiveBeds";
import type { LiveNetworkStatsDTO } from "@/lib/hospitalQueries";
import { LiveDot } from "./LiveDot";

const FEATURED_SLUGS = ["emergency", "icu", "ventilator"] as const;

function getCardMeta(slug: string) {
  switch (slug) {
    case "emergency":
      return {
        label: "Emergency Beds",
        icon: Siren,
        accent:
          "bg-rose-50 text-[#E04F5F] ring-1 ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30",
        ringColor: "bg-[#E04F5F]",
      };
    case "icu":
      return {
        label: "ICU Beds",
        icon: HeartPulse,
        accent:
          "bg-violet-50 text-violet-700 ring-1 ring-violet-200/80 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30",
        ringColor: "bg-violet-600 dark:bg-violet-400",
      };
    case "oxygen":
      return {
        label: "Oxygen Beds",
        icon: Wind,
        accent:
          "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30",
        ringColor: "bg-sky-500",
      };
    case "ventilator":
    default:
      return {
        label: "Ventilator Beds",
        icon: Activity,
        accent:
          "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30",
        ringColor: "bg-indigo-600 dark:bg-indigo-400",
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
    <section
      aria-label="Live network capacity"
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
            Live Network Capacity
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time bed counts across{" "}
            <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
              {stats.hospitalCount}
            </span>{" "}
            verified hospitals
          </p>
        </div>
        <LiveDot connected={connected} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {cards.map((card) => {
          const meta = getCardMeta(card.slug);
          const Icon = meta.icon;
          return (
            <div
              key={card.slug}
              className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-300/80 hover:shadow-lg hover:shadow-violet-500/10 dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${meta.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                {connected ? (
                  <span className="relative flex h-3 w-3" title="Live sync active">
                    <span
                      className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${meta.ringColor}`}
                    />
                    <span
                      className={`relative inline-flex h-3 w-3 rounded-full ${meta.ringColor}`}
                    />
                  </span>
                ) : null}
              </div>
              <p className="mt-4 text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
                {card.availableBeds}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
                {meta.label}
              </p>
              <p className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                of {card.totalBeds} total capacity
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
