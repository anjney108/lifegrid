"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Loader2, LocateFixed, MapPin, Search } from "lucide-react";
import { useGeolocation } from "@/hooks/useGeolocation";

interface HomeHeroSearchProps {
  cities: string[];
  bedTypes: Array<{ id: number; slug: string; name: string }>;
}

export function HomeHeroSearch({ cities, bedTypes }: HomeHeroSearchProps) {
  const router = useRouter();
  const {
    coords,
    loading: geoLoading,
    error: geoError,
    requestLocation,
    clearLocation,
  } = useGeolocation();

  const [city, setCity] = useState("");
  const [bedType, setBedType] = useState("");
  const [detectingCity, setDetectingCity] = useState(false);

  const cityOptions =
    city && !cities.some((c) => c.toLowerCase() === city.toLowerCase())
      ? [city, ...cities]
      : cities;

  async function handleUseLocation() {
    setDetectingCity(true);
    try {
      const loc = await requestLocation();
      if (!loc) return;

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${loc.lat}&lon=${loc.lng}`,
          { headers: { Accept: "application/json" } }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            address?: {
              city?: string;
              town?: string;
              village?: string;
              state_district?: string;
              county?: string;
            };
          };
          const detected =
            data.address?.city ||
            data.address?.town ||
            data.address?.village ||
            data.address?.state_district?.replace(/\s+district$/i, "") ||
            data.address?.county ||
            "";
          if (detected.trim()) {
            const matched = cities.find(
              (c) => c.toLowerCase() === detected.trim().toLowerCase()
            );
            setCity(matched ?? detected.trim());
          }
        }
      } catch {
        // Coordinates are still attached even if reverse-geocode fails
      }
    } finally {
      setDetectingCity(false);
    }
  }

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (coords) {
      params.set("lat", String(coords.lat));
      params.set("lng", String(coords.lng));
      params.set("sort", "distance");
    } else if (city.trim()) {
      params.set("city", city.trim());
    }
    if (bedType) {
      params.set("bedType", bedType);
      params.set("availableOnly", "true");
    }
    const qs = params.toString();
    router.push(qs ? `/hospitals?${qs}` : "/hospitals");
  }

  const busyLoc = geoLoading || detectingCity;

  return (
    <div className="w-full max-w-4xl">
      <form
        onSubmit={handleSearch}
        className="rounded-2xl border border-slate-200/80 bg-white/95 p-2 shadow-lg shadow-violet-500/5 ring-1 ring-slate-900/5 backdrop-blur-md transition-all duration-200 focus-within:ring-2 focus-within:ring-violet-500/35 md:rounded-full dark:border-white/10 dark:bg-slate-900/75 dark:ring-white/10 dark:backdrop-blur-xl"
      >
        <div className="grid gap-2 md:grid-cols-[1.2fr_auto_1fr_auto]">
          {/* City dropdown */}
          <div className="relative flex items-center">
            <MapPin className="pointer-events-none absolute left-4 h-4 w-4 text-violet-600 dark:text-violet-400" />
            <select
              value={city}
              onChange={(e) => {
                if (coords) clearLocation();
                setCity(e.target.value);
              }}
              aria-label="City"
              className="h-full w-full appearance-none rounded-xl border border-transparent bg-slate-50/90 py-3 pl-10 pr-10 text-sm text-slate-900 transition-all duration-200 focus:border-violet-400 focus:bg-white focus:outline-none md:rounded-full dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-900"
            >
              <option value="" className="dark:bg-slate-900 dark:text-slate-100">All Cities</option>
              {cityOptions.map((c) => (
                <option key={c} value={c} className="dark:bg-slate-900 dark:text-slate-100">
                  {c}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3.5 h-4 w-4 text-slate-400" />
          </div>

          {/* Use my location button */}
          <button
            type="button"
            onClick={() => void handleUseLocation()}
            disabled={busyLoc}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-3 text-sm font-medium transition-all duration-200 active:scale-[0.98] md:rounded-full ${
              coords
                ? "border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-500/40 dark:bg-violet-950/60 dark:text-violet-300"
                : "border-slate-200/80 bg-white text-slate-900 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:bg-slate-700"
            }`}
          >
            {busyLoc ? (
              <Loader2 className="h-4 w-4 animate-spin text-violet-600 dark:text-violet-400" />
            ) : (
              <LocateFixed className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            )}
            <span>
              {busyLoc
                ? "Locating..."
                : coords
                  ? city
                    ? `GPS: ${city}`
                    : "Location Set"
                  : "Use my location"}
            </span>
          </button>

          {/* Bed type select */}
          <div className="relative flex items-center">
            <select
              value={bedType}
              onChange={(e) => setBedType(e.target.value)}
              aria-label="Bed type"
              className="h-full w-full appearance-none rounded-xl border border-transparent bg-slate-50/90 py-3 pl-4 pr-10 text-sm text-slate-900 transition-all duration-200 focus:border-violet-400 focus:bg-white focus:outline-none md:rounded-full dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-900"
            >
              <option value="" className="dark:bg-slate-900 dark:text-slate-100">All Bed Types</option>
              {bedTypes.map((bt) => (
                <option key={bt.id} value={bt.slug} className="dark:bg-slate-900 dark:text-slate-100">
                  {bt.name} Beds
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3.5 h-4 w-4 text-slate-400" />
          </div>

          {/* Search submit */}
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-7 py-3 text-sm font-semibold text-white shadow-md shadow-violet-500/25 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] md:rounded-full"
          >
            <Search className="h-4 w-4" />
            Search
          </button>
        </div>
      </form>

      {geoError ? (
        <p className="mt-2 text-xs text-rose-500">{geoError}</p>
      ) : null}
    </div>
  );
}
