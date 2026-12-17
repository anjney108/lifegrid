"use client";

import { useEffect, useRef } from "react";
import { MapPin } from "lucide-react";
import "leaflet/dist/leaflet.css";

interface MapPinPickerProps {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
  heightClass?: string;
  zoom?: number;
}

export function MapPinPicker({
  lat,
  lng,
  onChange,
  heightClass = "h-56",
  zoom = 15,
}: MapPinPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let cancelled = false;
    let invalidateTimer: number | undefined;
    let observer: ResizeObserver | undefined;

    async function init() {
      if (!containerRef.current) return;
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      if (!mapRef.current) {
        const map = L.map(containerRef.current, {
          center: [lat, lng],
          zoom,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
        }).addTo(map);

        const pinIcon = L.divIcon({
          className: "",
          html: `<div style="position:relative;width:22px;height:22px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:#7C3AED;border:2.5px solid #ffffff;box-shadow:0 3px 8px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;"><span style="width:6px;height:6px;border-radius:9999px;background:#ffffff;transform:rotate(45deg);"></span></div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 22],
        });

        const marker = L.marker([lat, lng], {
          icon: pinIcon,
          draggable: true,
        }).addTo(map);

        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          onChangeRef.current(
            Number(pos.lat.toFixed(6)),
            Number(pos.lng.toFixed(6))
          );
        });

        map.on("click", (e: import("leaflet").LeafletMouseEvent) => {
          const nextLat = Number(e.latlng.lat.toFixed(6));
          const nextLng = Number(e.latlng.lng.toFixed(6));
          marker.setLatLng([nextLat, nextLng]);
          onChangeRef.current(nextLat, nextLng);
        });

        mapRef.current = map;
        markerRef.current = marker;

        invalidateTimer = window.setTimeout(() => {
          if (!cancelled) {
            map.invalidateSize();
            map.setView([lat, lng], zoom);
          }
        }, 150);

        if (typeof ResizeObserver !== "undefined" && containerRef.current) {
          observer = new ResizeObserver(() => {
            map.invalidateSize();
          });
          observer.observe(containerRef.current);
        }
      } else if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
        mapRef.current.setView([lat, lng], zoom);
        mapRef.current.invalidateSize();
      }
    }

    void init();
    return () => {
      cancelled = true;
      if (invalidateTimer !== undefined) window.clearTimeout(invalidateTimer);
      observer?.disconnect();
    };
  }, [lat, lng, zoom]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/10">
      <div
        ref={containerRef}
        className={`w-full bg-slate-100 dark:bg-slate-800 ${heightClass}`}
      />
      <div className="flex items-center gap-1.5 border-t border-slate-200/80 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600 dark:border-white/10 dark:bg-slate-800/80 dark:text-slate-300">
        <MapPin className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
        <span>Click anywhere on the map or drag the pin to set exact location.</span>
      </div>
    </div>
  );
}
