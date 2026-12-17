"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, LocateFixed } from "lucide-react";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useLiveBeds } from "@/hooks/useLiveBeds";
import type { PublicHospitalDTO } from "@/lib/hospitalQueries";
import { HospitalCard } from "./HospitalCard";
import { LiveDot } from "./LiveDot";

export function HomeNearbyGrid({
  initialHospitals,
}: {
  initialHospitals: PublicHospitalDTO[];
}) {
  const [hospitals, setHospitals] =
    useState<PublicHospitalDTO[]>(initialHospitals);
  const { coords, loading: geoLoading, requestLocation } = useGeolocation();
  const trackRef = useRef<HTMLDivElement | null>(null);

  const fetchHospitals = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: "8" });
      if (coords) {
        params.set("lat", String(coords.lat));
        params.set("lng", String(coords.lng));
        params.set("sort", "distance");
      }
      const res = await fetch(`/api/hospitals?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { hospitals: PublicHospitalDTO[] };
      setHospitals(data.hospitals);
    } catch {
      // Retry on next poll tick
    }
  }, [coords]);

  const { connected } = useLiveBeds({
    channelName: "beds",
    onBedUpdate: (event) => {
      setHospitals((prev) =>
        prev.map((h) => {
          if (h.id !== event.hospitalId) return h;
          const updatedMap = new Map(event.beds.map((b) => [b.bedTypeId, b]));
          const nextBeds = h.beds.map((b) => {
            const match = updatedMap.get(b.bedTypeId);
            return match
              ? {
                  ...b,
                  totalBeds: match.totalBeds,
                  availableBeds: match.availableBeds,
                  updatedAt: event.updatedAt,
                }
              : b;
          });
          return {
            ...h,
            beds: nextBeds,
            totalBedsCount: nextBeds.reduce((acc, b) => acc + b.totalBeds, 0),
            totalAvailableCount: nextBeds.reduce(
              (acc, b) => acc + b.availableBeds,
              0
            ),
          };
        })
      );
    },
    onPoll: fetchHospitals,
  });

  async function handleSortNearMe() {
    const loc = await requestLocation();
    if (!loc) return;
    const params = new URLSearchParams({
      lat: String(loc.lat),
      lng: String(loc.lng),
      sort: "distance",
      limit: "8",
    });
    const res = await fetch(`/api/hospitals?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { hospitals: PublicHospitalDTO[] };
      setHospitals(data.hospitals);
    }
  }

  function slideBy(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(300, Math.floor(el.clientWidth * 0.85));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl font-bold text-[#0F172A] dark:text-slate-100">
              Hospitals Near You
            </h2>
            <LiveDot connected={connected} />
          </div>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Verified government and private facilities with real-time bed counts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSortNearMe}
            disabled={geoLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 shadow-xs transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <LocateFixed className="h-3.5 w-3.5 text-[#7C3AED] dark:text-purple-400" />
            {geoLoading ? "Locating..." : coords ? "Sorted by Distance" : "Sort by My Location"}
          </button>

          {hospitals.length > 0 ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => slideBy(-1)}
                aria-label="Previous hospitals"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-900 shadow-xs transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => slideBy(1)}
                aria-label="Next hospitals"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-900 shadow-xs transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}

          <Link
            href="/hospitals"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#7C3AED] hover:text-[#6D28D9] dark:text-purple-400 dark:hover:text-purple-300"
          >
            View all hospitals
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {hospitals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200/80 bg-white p-10 text-center dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl">
          <p className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
            No verified hospitals found yet
          </p>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Once hospitals are onboarded and verified, their live bed counts
            will appear here.
          </p>
        </div>
      ) : (
        <div
          ref={trackRef}
          className="-my-4 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-1 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {hospitals.map((hospital) => (
            <div
              key={hospital.id}
              className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-0.625rem)] lg:w-[calc(33.333%-0.834rem)]"
            >
              <HospitalCard
                hospital={hospital}
                variant="grid"
                liveConnected={connected}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
