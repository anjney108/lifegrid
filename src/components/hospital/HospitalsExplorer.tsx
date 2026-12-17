"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  LocateFixed,
  MapPin,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useLiveBeds } from "@/hooks/useLiveBeds";
import type { PublicHospitalDTO } from "@/lib/hospitalQueries";
import { HospitalCard } from "./HospitalCard";
import { HospitalsIntroOverlay } from "./HospitalsIntroOverlay";
import { LiveDot } from "./LiveDot";

interface HospitalsExplorerProps {
  userId?: string | null;
  cities: string[];
  bedTypes: Array<{ id: number; slug: string; name: string }>;
  initialData: {
    hospitals: PublicHospitalDTO[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  initialFilters: {
    city: string;
    q: string;
    bedType: string;
    type: "" | "government" | "private";
    availableOnly: boolean;
    sort: "distance" | "rating";
    lat: number | null;
    lng: number | null;
  };
}

export function HospitalsExplorer({
  userId = null,
  cities,
  bedTypes,
  initialData,
  initialFilters,
}: HospitalsExplorerProps) {
  const { coords, loading: geoLoading, error: geoError, requestLocation, clearLocation } =
    useGeolocation();

  const [showIntro, setShowIntro] = useState(false);

  useEffect(() => {
    if (!userId) return;
    try {
      const key = `lifegrid_hospitals_intro_seen_${userId}`;
      if (!localStorage.getItem(key)) {
        setShowIntro(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [userId]);

  const dismissIntro = useCallback(() => {
    setShowIntro(false);
    if (!userId) return;
    try {
      localStorage.setItem(`lifegrid_hospitals_intro_seen_${userId}`, "1");
    } catch {
      // ignore storage errors
    }
  }, [userId]);

  const [hospitals, setHospitals] = useState<PublicHospitalDTO[]>(
    initialData.hospitals
  );
  const [total, setTotal] = useState(initialData.total);
  const [page, setPage] = useState(initialData.page);
  const [totalPages, setTotalPages] = useState(initialData.totalPages);
  const [loading, setLoading] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [q, setQ] = useState(initialFilters.q);
  const [city, setCity] = useState(initialFilters.city);
  const [bedType, setBedType] = useState(initialFilters.bedType);
  const [type, setType] = useState<"" | "government" | "private">(
    initialFilters.type
  );
  const [availableOnly, setAvailableOnly] = useState(
    initialFilters.availableOnly
  );
  const [sort, setSort] = useState<"distance" | "rating">(initialFilters.sort);
  const [radius, setRadius] = useState(50);
  const [activeLat, setActiveLat] = useState<number | null>(initialFilters.lat);
  const [activeLng, setActiveLng] = useState<number | null>(initialFilters.lng);

  const fetchResults = useCallback(
    async (targetPage = page, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (activeLat !== null && activeLng !== null) {
          params.set("lat", String(activeLat));
          params.set("lng", String(activeLng));
          params.set("radius", String(radius));
        } else if (city) {
          params.set("city", city);
        }
        if (bedType) params.set("bedType", bedType);
        if (type) params.set("type", type);
        if (availableOnly) params.set("availableOnly", "true");
        params.set("sort", sort);
        params.set("page", String(targetPage));
        params.set("limit", "10");

        const res = await fetch(`/api/hospitals?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          hospitals: PublicHospitalDTO[];
          total: number;
          page: number;
          totalPages: number;
        };
        setHospitals(data.hospitals);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [activeLat, activeLng, availableOnly, bedType, city, page, q, radius, sort, type]
  );

  useEffect(() => {
    if (coords) {
      setActiveLat(coords.lat);
      setActiveLng(coords.lng);
      setCity("");
      setSort("distance");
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
    onPoll: () => fetchResults(page, true),
  });

  // Refetch whenever sidebar filters or page change
  useEffect(() => {
    void fetchResults(page);
  }, [activeLat, activeLng, availableOnly, bedType, city, page, radius, sort, type, fetchResults]);

  function handleSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPage(1);
    void fetchResults(1);
  }

  async function handleUseMyLocation() {
    const loc = await requestLocation();
    if (loc) {
      setActiveLat(loc.lat);
      setActiveLng(loc.lng);
      setCity("");
      setSort("distance");
      setPage(1);
    }
  }

  function handleResetAll() {
    clearLocation();
    setQ("");
    setCity("");
    setBedType("");
    setType("");
    setAvailableOnly(false);
    setSort("rating");
    setActiveLat(null);
    setActiveLng(null);
    setRadius(50);
    setPage(1);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {showIntro ? <HospitalsIntroOverlay onDismiss={dismissIntro} /> : null}
      {/* Top summary caption */}
      <p className="mb-4 text-sm text-[#64748B] dark:text-slate-400">
        Showing <span className="font-semibold text-[#0F172A] dark:text-slate-100">{total}</span>{" "}
        verified hospitals with live bed counts, fee details & quick request
        access.
      </p>

      {/* Top Search Bar (matching reference screenshot) */}
      <form
        onSubmit={handleSearchSubmit}
        className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-2.5 shadow-xs"
      >
        <div className="grid gap-2 md:grid-cols-[1fr_240px_auto]">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search hospitals by name, address or city..."
              aria-label="Search hospitals"
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 py-3 pl-10 pr-3 text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-[#64748B] dark:text-slate-400 focus:bg-white dark:bg-slate-900/75 dark:backdrop-blur-xl focus:outline-none"
            />
          </div>

          <div className="relative flex items-center">
            <MapPin className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
            <select
              value={activeLat !== null ? "__gps__" : city}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "__gps__") {
                  void handleUseMyLocation();
                } else {
                  clearLocation();
                  setActiveLat(null);
                  setActiveLng(null);
                  setCity(val);
                  setPage(1);
                }
              }}
              aria-label="Select location"
              className="w-full rounded-xl bg-slate-50 py-3 pl-10 pr-3 text-sm text-[#0F172A] focus:bg-white focus:outline-none dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-900"
            >
              <option value="" className="dark:bg-slate-900 dark:text-slate-100">All Locations</option>
              <option value="__gps__" className="dark:bg-slate-900 dark:text-slate-100">
                {geoLoading ? "Detecting location..." : "Use My Current Location"}
              </option>
              {cities.map((c) => (
                <option key={c} value={c} className="dark:bg-slate-900 dark:text-slate-100">
                  {c}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98]"
          >
            Search
          </button>
        </div>
      </form>

      {geoError ? (
        <p className="mt-2 text-xs text-[#E04F5F]">{geoError}</p>
      ) : null}

      {/* Guidance / Emergency Banner */}
      <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 p-6 text-white shadow-sm dark:border dark:border-violet-500/25 dark:from-violet-950/75 dark:to-slate-900/90 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold">
            Not sure which hospital to choose?
          </h2>
          <p className="mt-1 text-sm text-violet-50 dark:text-slate-300">
            Use our 24/7 Emergency Desk to call, WhatsApp, or automatically route
            to the nearest hospital with open beds.
          </p>
        </div>
        <Link
          href="/emergency"
          className="shrink-0 rounded-xl bg-rose-500/85 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-600/85 dark:bg-rose-500/75 dark:hover:bg-rose-500/90"
        >
          Emergency Bed Finder
        </Link>
      </div>

      {/* Main 2-column layout */}
      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        {/* Mobile Filter Toggle */}
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="inline-flex w-full items-center justify-between rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl px-4 py-3 text-sm font-semibold text-[#0F172A] dark:text-slate-100"
          >
            <span className="inline-flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
              Filters
            </span>
            <span className="text-xs text-[#7C3AED] dark:text-purple-400">
              {mobileFiltersOpen ? "Hide" : "Show"}
            </span>
          </button>
        </div>

        {/* Filter Sidebar */}
        <aside
          className={`${
            mobileFiltersOpen ? "block" : "hidden"
          } lg:block h-fit rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-5 shadow-xs`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-slate-100">
              Filters
            </h2>
            <button
              type="button"
              onClick={handleResetAll}
              className="text-xs font-semibold text-[#7C3AED] dark:text-purple-400 hover:text-[#6D28D9]"
            >
              Reset All
            </button>
          </div>

          <div className="mt-5 space-y-6">
            {/* Location */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Location
              </h3>
              <select
                value={city}
                onChange={(e) => {
                  clearLocation();
                  setActiveLat(null);
                  setActiveLng(null);
                  setCity(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by city"
                className="mt-2 w-full rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900 dark:text-slate-100 px-3 py-2 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none"
              >
                <option value="" className="dark:bg-slate-900 dark:text-slate-100">All Cities</option>
                {cities.map((c) => (
                  <option key={c} value={c} className="dark:bg-slate-900 dark:text-slate-100">
                    {c}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={geoLoading}
                className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  activeLat !== null
                    ? "border-[#7C3AED] bg-[#F5F3FF] dark:bg-purple-950/40 text-[#7C3AED] dark:text-purple-400"
                    : "border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-slate-950 text-[#0F172A] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {geoLoading
                  ? "Detecting..."
                  : activeLat !== null
                    ? "GPS Active"
                    : "Use My Location"}
              </button>

              <div className="mt-2.5">
                <label
                  htmlFor="radius-select"
                  className="block text-xs font-medium text-[#64748B] dark:text-slate-400"
                >
                  Distance Filter {activeLat !== null ? `(Within ${radius} km)` : "(Uses GPS)"}
                </label>
                <select
                  id="radius-select"
                  value={radius}
                  onChange={(e) => {
                    const nextRadius = Number(e.target.value);
                    setRadius(nextRadius);
                    setPage(1);
                    if (activeLat === null) {
                      void handleUseMyLocation();
                    }
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 text-xs text-[#0F172A] dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value={5} className="dark:bg-slate-900 dark:text-slate-100">Within 5 km</option>
                  <option value={10} className="dark:bg-slate-900 dark:text-slate-100">Within 10 km</option>
                  <option value={25} className="dark:bg-slate-900 dark:text-slate-100">Within 25 km</option>
                  <option value={50} className="dark:bg-slate-900 dark:text-slate-100">Within 50 km</option>
                </select>
              </div>
            </div>

            {/* Hospital Type */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Hospital Type
              </h3>
              <div className="mt-2.5 space-y-2 text-sm">
                {[
                  { value: "", label: "All Hospitals" },
                  { value: "government", label: "Government (Free)" },
                  { value: "private", label: "Private" },
                ].map((opt) => (
                  <label
                    key={opt.value || "all"}
                    className="flex cursor-pointer items-center gap-2.5 text-[#0F172A] dark:text-slate-100"
                  >
                    <input
                      type="radio"
                      name="hospital-type"
                      checked={type === opt.value}
                      onChange={() => {
                        setType(opt.value as "" | "government" | "private");
                        setPage(1);
                      }}
                      className="h-4 w-4 accent-[#7C3AED]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Bed Types */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Bed Type
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBedType("");
                    setPage(1);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    bedType === ""
                      ? "border-[#7C3AED] bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20"
                      : "border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  All
                </button>
                {bedTypes.map((bt) => (
                  <button
                    key={bt.id}
                    type="button"
                    onClick={() => {
                      setBedType(bt.slug === bedType ? "" : bt.slug);
                      setPage(1);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      bedType === bt.slug
                        ? "border-[#7C3AED] bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20"
                        : "border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {bt.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Availability Only */}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#0F172A] dark:text-slate-100">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => {
                    setAvailableOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="h-4 w-4 rounded accent-[#7C3AED]"
                />
                <span>Available beds only</span>
              </label>
            </div>
          </div>
        </aside>

        {/* Right List Area */}
        <section aria-label="Hospital results">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Showing {hospitals.length} of {total} Verified Hospitals
              </p>
              <LiveDot connected={connected} />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="sort-select"
                className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400"
              >
                Sort:
              </label>
              <select
                id="sort-select"
                value={sort}
                onChange={(e) => {
                  const val = e.target.value as "distance" | "rating";
                  if (val === "distance" && activeLat === null) {
                    void handleUseMyLocation();
                  } else {
                    setSort(val);
                  }
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900 dark:text-slate-100 px-3 py-1.5 text-sm font-medium text-[#0F172A] focus:border-[#7C3AED] focus:outline-none"
              >
                <option value="rating" className="dark:bg-slate-900 dark:text-slate-100">Highest Rated</option>
                <option value="distance" className="dark:bg-slate-900 dark:text-slate-100">Nearest Distance</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-44 animate-pulse rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-100 dark:bg-slate-800"
                />
              ))}
            </div>
          ) : hospitals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-slate-950 p-12 text-center">
              <p className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
                No hospitals match your selected filters
              </p>
              <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
                Try clearing filters, expanding your search radius, or checking
                other bed types.
              </p>
              <button
                type="button"
                onClick={handleResetAll}
                className="mt-4 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98]"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {hospitals.map((hospital) => (
                <HospitalCard
                  key={hospital.id}
                  hospital={hospital}
                  variant="list"
                  liveConnected={connected}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 ? (
            <div className="mt-8 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl px-3.5 py-2 text-sm font-medium text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <span className="px-3 text-sm font-medium text-[#64748B] dark:text-slate-400">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl px-3.5 py-2 text-sm font-medium text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
