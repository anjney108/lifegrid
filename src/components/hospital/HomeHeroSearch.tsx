"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LocateFixed, MapPin, Search } from "lucide-react";
import { useGeolocation } from "@/hooks/useGeolocation";

interface HomeHeroSearchProps {
  cities: string[];
  bedTypes: Array<{ id: number; slug: string; name: string }>;
}

export function HomeHeroSearch({ cities, bedTypes }: HomeHeroSearchProps) {
  const router = useRouter();
  const { coords, loading: geoLoading, error: geoError, requestLocation, clearLocation } =
    useGeolocation();

  const [city, setCity] = useState("");
  const [bedType, setBedType] = useState("");

  async function handleUseLocation() {
    const loc = await requestLocation();
    if (loc) {
      setCity("");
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

  return (
    <div className="w-full max-w-4xl">
      <form
        onSubmit={handleSearch}
        className="rounded-2xl border border-[#E2E8F0] bg-white p-2.5 shadow-md"
      >
        <div className="grid gap-2 md:grid-cols-[1.2fr_auto_1fr_auto]">
          {/* City input / select */}
          <div className="relative flex items-center">
            <MapPin className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#0F766E]" />
            <input
              type="text"
              list="lifegrid-cities"
              value={coords ? "Using your current location" : city}
              onChange={(e) => {
                if (coords) clearLocation();
                setCity(e.target.value);
              }}
              placeholder="Enter city (e.g. Gwalior)"
              aria-label="City"
              className="w-full rounded-xl border border-transparent bg-slate-50 py-3 pl-10 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
            <datalist id="lifegrid-cities">
              {cities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          {/* Use my location button */}
          <button
            type="button"
            onClick={handleUseLocation}
            disabled={geoLoading}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-3 text-sm font-medium transition ${
              coords
                ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]"
                : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
            }`}
          >
            {geoLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#0F766E]" />
            ) : (
              <LocateFixed className="h-4 w-4 text-[#0F766E]" />
            )}
            <span>{coords ? "Location Set" : "Use my location"}</span>
          </button>

          {/* Bed type select */}
          <div>
            <select
              value={bedType}
              onChange={(e) => setBedType(e.target.value)}
              aria-label="Bed type"
              className="h-full w-full rounded-xl border border-transparent bg-slate-50 px-3.5 py-3 text-sm text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
            >
              <option value="">All Bed Types</option>
              {bedTypes.map((bt) => (
                <option key={bt.id} value={bt.slug}>
                  {bt.name} Beds
                </option>
              ))}
            </select>
          </div>

          {/* Search submit */}
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#115E59]"
          >
            <Search className="h-4 w-4" />
            Search
          </button>
        </div>
      </form>

      {geoError ? (
        <p className="mt-2 text-xs text-[#DC2626]">{geoError}</p>
      ) : null}
    </div>
  );
}
