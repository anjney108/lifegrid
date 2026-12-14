"use client";

import { useCallback, useState } from "react";

export interface GeolocationCoords {
  lat: number;
  lng: number;
}

export function useGeolocation() {
  const [coords, setCoords] = useState<GeolocationCoords | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestLocation = useCallback((): Promise<GeolocationCoords | null> => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setError("Location access is not supported in this browser.");
      return Promise.resolve(null);
    }

    setLoading(true);
    setError(null);

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const nextCoords = {
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          };
          setCoords(nextCoords);
          setLoading(false);
          resolve(nextCoords);
        },
        (err) => {
          const message =
            err.code === err.PERMISSION_DENIED
              ? "Location permission was denied. You can search by city instead."
              : "Unable to detect your location right now.";
          setError(message);
          setLoading(false);
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000,
        }
      );
    });
  }, []);

  const clearLocation = useCallback(() => {
    setCoords(null);
    setError(null);
  }, []);

  return { coords, loading, error, requestLocation, clearLocation };
}
