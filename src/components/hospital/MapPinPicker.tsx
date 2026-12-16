"use client";

import { useEffect, useRef } from "react";
import { MapPin } from "lucide-react";
import "leaflet/dist/leaflet.css";

interface MapPinPickerProps {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
  heightClass?: string;
  markerLabel?: string;
}

export function MapPinPicker({
  lat,
  lng,
  onChange,
  heightClass = "h-56",
  markerLabel = "Pin",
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

    async function init() {
      if (!containerRef.current) return;
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      if (!mapRef.current) {
        const map = L.map(containerRef.current, {
          center: [lat, lng],
          zoom: 13,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
        }).addTo(map);

        const pinIcon = L.divIcon({
          className: "",
          html: `<div style="display:flex;align-items:center;gap:4px;background:#7C3AED;color:#fff;padding:4px 9px;border-radius:9999px;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.3);white-space:nowrap;"><span>●</span><span>${markerLabel}</span></div>`,
          iconSize: [84, 28],
          iconAnchor: [42, 14],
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
      } else if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
        mapRef.current.setView([lat, lng]);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [lat, lng, markerLabel]);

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
    <div className="overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-slate-700">
      <div
        ref={containerRef}
        className={`w-full bg-slate-100 dark:bg-slate-800 ${heightClass}`}
      />
      <div className="flex items-center gap-1.5 border-t border-[#E2E8F0] bg-slate-50 px-3 py-1.5 text-[11px] text-[#64748B] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#7C3AED] dark:text-purple-400" />
        <span>Click anywhere on the map or drag the pin to set exact location.</span>
      </div>
    </div>
  );
}
