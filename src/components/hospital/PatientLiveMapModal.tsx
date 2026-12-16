"use client";

import { useEffect, useRef, useState } from "react";
import { Clock, MapPin, Navigation, X } from "lucide-react";
import "leaflet/dist/leaflet.css";

interface PatientLiveMapModalProps {
  hospital: {
    name: string;
    latitude: number;
    longitude: number;
  };
  booking: {
    id: string;
    patientName: string;
    patientPhone: string;
    patientArea: string | null;
    etaMinutes: number | null;
    remainingEtaMinutes: number | null;
    arriveBy: string | null;
    lastLat: number | null;
    lastLng: number | null;
    lastLocationAt: string | null;
  };
  onClose: () => void;
}

function formatCountdown(arriveByIso: string | null, nowMs: number): string {
  if (!arriveByIso) return "—";
  const diffSec = Math.floor((new Date(arriveByIso).getTime() - nowMs) / 1000);
  if (diffSec <= 0) return "Expired";
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

export function PatientLiveMapModal({
  hospital,
  booking,
  onClose,
}: PatientLiveMapModalProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const patientMarkerRef = useRef<import("leaflet").Marker | null>(null);
  const lineRef = useRef<import("leaflet").Polyline | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      if (!mapContainerRef.current) return;
      const L = (await import("leaflet")).default;
      if (cancelled || !mapContainerRef.current) return;

      if (!mapRef.current) {
        const map = L.map(mapContainerRef.current, {
          center: [hospital.latitude, hospital.longitude],
          zoom: 13,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
        }).addTo(map);

        const hospitalIcon = L.divIcon({
          className: "",
          html: `<div style="background:#7C3AED;color:#fff;padding:4px 8px;border-radius:9999px;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);white-space:nowrap;">Hospital</div>`,
          iconSize: [70, 26],
          iconAnchor: [35, 13],
        });

        L.marker([hospital.latitude, hospital.longitude], { icon: hospitalIcon })
          .addTo(map)
          .bindPopup(hospital.name);

        mapRef.current = map;
      }

      const map = mapRef.current;
      if (!map) return;

      if (
        typeof booking.lastLat === "number" &&
        typeof booking.lastLng === "number"
      ) {
        const patientPos: [number, number] = [booking.lastLat, booking.lastLng];
        const hospitalPos: [number, number] = [
          hospital.latitude,
          hospital.longitude,
        ];

        const patientIcon = L.divIcon({
          className: "",
          html: `<div style="background:#E04F5F;color:#fff;padding:4px 8px;border-radius:9999px;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);white-space:nowrap;">Patient</div>`,
          iconSize: [64, 26],
          iconAnchor: [32, 13],
        });

        if (patientMarkerRef.current) {
          patientMarkerRef.current.setLatLng(patientPos);
        } else {
          patientMarkerRef.current = L.marker(patientPos, { icon: patientIcon })
            .addTo(map)
            .bindPopup(`${booking.patientName} (Live)`);
        }

        if (lineRef.current) {
          lineRef.current.setLatLngs([patientPos, hospitalPos]);
        } else {
          lineRef.current = L.polyline([patientPos, hospitalPos], {
            color: "#7C3AED",
            weight: 3,
            dashArray: "6 6",
          }).addTo(map);
        }

        const bounds = L.latLngBounds([patientPos, hospitalPos]);
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
      } else {
        map.setView([hospital.latitude, hospital.longitude], 13);
      }
    }

    void initMap();
    return () => {
      cancelled = true;
    };
  }, [
    hospital.latitude,
    hospital.longitude,
    hospital.name,
    booking.lastLat,
    booking.lastLng,
    booking.patientName,
  ]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        patientMarkerRef.current = null;
        lineRef.current = null;
      }
    };
  }, []);

  const etaShown = booking.remainingEtaMinutes ?? booking.etaMinutes;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white dark:bg-slate-900 shadow-xl">
        <div className="flex items-start justify-between border-b border-[#E2E8F0] dark:border-slate-800 px-5 py-4">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F3FF] dark:bg-purple-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-[#7C3AED] dark:text-purple-400">
              <Navigation className="h-3 w-3" />
              Live Patient Tracking
            </span>
            <h2 className="mt-1 text-lg font-bold text-[#0F172A] dark:text-slate-100">
              {booking.patientName} ({booking.patientPhone})
            </h2>
            {booking.patientArea ? (
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Area: {booking.patientArea}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close live map"
            className="rounded-lg p-1.5 text-[#64748B] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 border-b border-[#E2E8F0] dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-5 py-3 text-xs">
          <div>
            <span className="text-[#64748B] dark:text-slate-400">Remaining ETA</span>
            <p className="text-sm font-bold text-[#7C3AED] dark:text-purple-400">
              {etaShown !== null ? `~${etaShown} mins` : "Estimating..."}
            </p>
          </div>
          <div>
            <span className="text-[#64748B] dark:text-slate-400">Arrive-By Countdown</span>
            <p className="inline-flex items-center gap-1 text-sm font-bold text-[#E04F5F]">
              <Clock className="h-3.5 w-3.5" />
              {formatCountdown(booking.arriveBy, nowMs)}
            </p>
          </div>
          <div>
            <span className="text-[#64748B] dark:text-slate-400">Last GPS Ping</span>
            <p className="font-semibold text-[#0F172A] dark:text-slate-100">
              {booking.lastLocationAt
                ? new Date(booking.lastLocationAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })
                : "Waiting for GPS"}
            </p>
          </div>
        </div>

        <div className="relative h-80 w-full bg-slate-100 dark:bg-slate-800">
          <div ref={mapContainerRef} className="h-full w-full" />
          {booking.lastLat === null || booking.lastLng === null ? (
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-white/95 px-3.5 py-2 text-xs text-amber-900 shadow-sm">
              <MapPin className="h-4 w-4 shrink-0 text-amber-600" />
              Patient has not shared live GPS coordinates yet. Marker will
              appear automatically once shared.
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
