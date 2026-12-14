"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowRight, LocateFixed } from "lucide-react";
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

  const fetchHospitals = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: "6" });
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
      limit: "6",
    });
    const res = await fetch(`/api/hospitals?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { hospitals: PublicHospitalDTO[] };
      setHospitals(data.hospitals);
    }
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl font-bold text-[#0F172A]">
              Hospitals Near You
            </h2>
            <LiveDot connected={connected} />
          </div>
          <p className="mt-1 text-sm text-[#64748B]">
            Verified government and private facilities with real-time bed counts
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSortNearMe}
            disabled={geoLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50"
          >
            <LocateFixed className="h-3.5 w-3.5 text-[#0F766E]" />
            {geoLoading ? "Locating..." : coords ? "Sorted by Distance" : "Sort by My Location"}
          </button>

          <Link
            href="/hospitals"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F766E] hover:text-[#115E59]"
          >
            View all hospitals
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {hospitals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E2E8F0] bg-slate-50 p-10 text-center">
          <p className="text-base font-semibold text-[#0F172A]">
            No verified hospitals found yet
          </p>
          <p className="mt-1 text-sm text-[#64748B]">
            Once hospitals are onboarded and verified, their live bed counts
            will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {hospitals.map((hospital) => (
            <HospitalCard
              key={hospital.id}
              hospital={hospital}
              variant="grid"
              liveConnected={connected}
            />
          ))}
        </div>
      )}
    </section>
  );
}
