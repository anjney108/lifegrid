"use client";

import { useCallback, useState } from "react";

export interface GeolocationCoords {
  lat: number;
  lng: number;
}

function getPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export function useGeolocation() {
  const [coords, setCoords] = useState<GeolocationCoords | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestLocation = useCallback(async (): Promise<GeolocationCoords | null> => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setError("Location access is not supported in this browser.");
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      let pos: GeolocationPosition;
      try {
        // Fast attempt with high accuracy (best for phones with GPS)
        pos = await getPosition({
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 60000,
        });
      } catch (firstErr) {
        const geoErr = firstErr as GeolocationPositionError;
        if (geoErr?.code === geoErr?.PERMISSION_DENIED) {
          throw firstErr;
        }
        // Fallback for laptops/desktops where GPS hardware is unavailable
        pos = await getPosition({
          enableHighAccuracy: false,
          timeout: 12000,
          maximumAge: 300000,
        });
      }

      const nextCoords = {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      };
      setCoords(nextCoords);
      return nextCoords;
    } catch (err) {
      const geoErr = err as GeolocationPositionError;
      const message =
        geoErr?.code === 1
          ? "Location permission blocked. Address bar ke lock/site icon se Location Allow karo."
          : geoErr?.code === 2
            ? "Location unavailable. Windows Settings -> Privacy & security -> Location ON karo."
            : "Location timeout hua. Dobara try karo ya city se search karo.";
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearLocation = useCallback(() => {
    setCoords(null);
    setError(null);
  }, []);

  return { coords, loading, error, requestLocation, clearLocation };
}