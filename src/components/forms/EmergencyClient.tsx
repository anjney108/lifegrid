"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Ambulance,
  CheckCircle2,
  ExternalLink,
  Loader2,
  LocateFixed,
  MessageCircle,
  Phone,
} from "lucide-react";
import { useGeolocation } from "@/hooks/useGeolocation";
import { BackButton } from "@/components/layout/BackButton";
import { MapPinPicker } from "@/components/hospital/MapPinPicker";
import { getEmergencyContactConfig } from "@/lib/emergencyConfig";
import { buildGoogleMapsDirectionsUrl } from "@/lib/geo";

interface EmergencyClientProps {
  bedTypes: Array<{ id: number; slug: string; name: string }>;
}

interface EmergencySuccessResponse {
  booking: {
    id: string;
    status: string;
    isEmergency: boolean;
    bedTypeName: string;
    admissionCode?: string | null;
    createdAt: string;
  };
  hospital: {
    id: string;
    name: string;
    type: string;
    phone: string;
    address: string;
    city: string;
    latitude: number;
    longitude: number;
    distanceKm: number;
  };
}

export function EmergencyClient({ bedTypes }: EmergencyClientProps) {
  const { telHref, whatsappHref, phoneRaw } = getEmergencyContactConfig();
  const {
    coords,
    loading: geoLoading,
    error: geoError,
    requestLocation,
  } = useGeolocation();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [bedTypeId, setBedTypeId] = useState(
    bedTypes[0] ? String(bedTypes[0].id) : ""
  );
  const [notes, setNotes] = useState("");
  const [pickedLocation, setPickedLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [detectedArea, setDetectedArea] = useState<string | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EmergencySuccessResponse | null>(null);

  const cleanPhone = phoneRaw.replace(/^\((.*)\)$/, "$1").trim();

  async function reverseGeocodeArea(lat: number, lng: number) {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
        { headers: { Accept: "application/json" } }
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        display_name?: string;
        address?: {
          suburb?: string;
          neighbourhood?: string;
          road?: string;
          city?: string;
          town?: string;
        };
      };
      const parts = [
        data.address?.road,
        data.address?.neighbourhood || data.address?.suburb,
        data.address?.city || data.address?.town,
      ].filter(Boolean);
      setDetectedArea(
        parts.length > 0 ? parts.join(", ") : data.display_name ?? null
      );
    } catch {
      // ignore geocode failures
    }
  }

  useEffect(() => {
    void requestLocation().then((loc) => {
      if (loc) void reverseGeocodeArea(loc.lat, loc.lng);
    });
  }, [requestLocation]);

  const effectiveCoords = pickedLocation ?? coords;

  async function handleDetectClick() {
    setShowMapPicker(true);
    const detected = await requestLocation();
    if (detected) {
      setPickedLocation({ lat: detected.lat, lng: detected.lng });
      void reverseGeocodeArea(detected.lat, detected.lng);
    } else if (!pickedLocation) {
      setPickedLocation({ lat: 26.2183, lng: 78.1828 });
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!effectiveCoords) {
      setShowMapPicker(true);
      setPickedLocation({ lat: 26.2183, lng: 78.1828 });
      setError(
        "Please confirm your location pin on the map below before submitting."
      );
      return;
    }

    const { lat, lng } = effectiveCoords;
if (
      !/^(?:\+[1-9]\d{0,2}[\s-]?)?\d{5}[\s-]?\d{5}$/.test(phone.trim())
    ) {
      setError(
        "Enter a valid 10-digit phone number (optional country code, e.g. +91 98765 43210)."
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/emergency", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          bedTypeId: Number(bedTypeId),
          lat,
          lng,
          notes,
        }),
      });

      const data = (await res.json()) as EmergencySuccessResponse & {
        error?: string;
      };
      if (!res.ok) {
        setError(
          data.error ?? "Unable to dispatch emergency request. Please call 108."
        );
        return;
      }

      setResult(data);
    } catch {
      setError("Network error. Please call our emergency desk or 108 now.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-4">
        <BackButton fallbackHref="/" />
      </div>
      {/* Top Emergency Header */}
      <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50 via-white to-white dark:border-rose-500/20 dark:from-rose-950/30 dark:via-slate-900 dark:to-slate-900 p-6 text-center shadow-sm sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
          <AlertCircle className="h-4 w-4" />
          24/7 Emergency Bed Assistance
        </span>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0F172A] dark:text-slate-100 sm:text-4xl">
          Need an Emergency Hospital Bed Now?
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-[#64748B] dark:text-slate-400 sm:text-base">
          Reach our live emergency desk immediately by phone or WhatsApp, or
          auto-route your request to the nearest verified hospital online.
        </p>

        {/* Two Big Primary Actions */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {telHref ? (
            <a
              href={telHref}
              className="flex items-center justify-center gap-3 rounded-2xl bg-rose-500/85 px-6 py-5 text-lg font-bold text-white shadow-md transition hover:bg-rose-600/85 dark:bg-rose-500/75 dark:hover:bg-rose-500/90"
            >
              <Phone className="h-6 w-6" />
              <span>Call Now{cleanPhone ? ` (${cleanPhone})` : ""}</span>
            </a>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 px-6 py-5 text-center dark:border-rose-500/30 dark:bg-rose-950/30">
              <span className="flex items-center gap-2 text-base font-bold text-rose-600 dark:text-rose-300">
                <Phone className="h-5 w-5" />
                Call Now
              </span>
              <span className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                Set NEXT_PUBLIC_EMERGENCY_PHONE in .env
              </span>
            </div>
          )}

          {whatsappHref ? (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-3 rounded-2xl bg-emerald-600/80 px-6 py-5 text-lg font-bold text-white shadow-md transition hover:bg-emerald-600/95 dark:bg-emerald-600/70 dark:hover:bg-emerald-600/90"
            >
              <MessageCircle className="h-6 w-6" />
              <span>WhatsApp Us</span>
            </a>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-purple-200 bg-purple-50 px-6 py-5 text-center">
              <span className="flex items-center gap-2 text-base font-bold text-[#7C3AED] dark:text-purple-400">
                <MessageCircle className="h-5 w-5" />
                WhatsApp Us
              </span>
              <span className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                Set NEXT_PUBLIC_WHATSAPP_NUMBER in .env
              </span>
            </div>
          )}
        </div>

        {/* Call 108 Ambulance Link */}
        <div className="mt-5 flex justify-center">
          <a
            href="tel:108"
            className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white dark:bg-slate-900/75 dark:backdrop-blur-xl px-5 py-2.5 text-sm font-bold text-[#E04F5F] shadow-xs transition hover:bg-red-50"
          >
            <Ambulance className="h-4 w-4" />
            Call 108 (Ambulance)
          </a>
        </div>
      </div>

      {/* Online Auto-Route Form */}
      <section className="mt-8 rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-bold text-[#0F172A] dark:text-slate-100">
          Or request the nearest bed online
        </h2>
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
          No login required. Emergency requests skip online payment and notify
          the nearest verified hospital immediately.
        </p>

        {result ? (
          <div className="mt-6 rounded-2xl border border-purple-200 bg-purple-50 p-6">
            <div className="flex items-center gap-2 text-lg font-bold text-[#7C3AED] dark:text-purple-400">
              <CheckCircle2 className="h-6 w-6" />
              Emergency Request Dispatched!
            </div>
            <p className="mt-2 text-sm text-[#0F172A] dark:text-slate-100">
              Your{" "}
              <span className="font-semibold">{result.booking.bedTypeName}</span>{" "}
              bed request has been sent to{" "}
              <span className="font-bold">{result.hospital.name}</span> (
              {result.hospital.distanceKm} km away).
            </p>
            <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              {result.hospital.address}, {result.hospital.city} • Request ID:{" "}
              {result.booking.id}
            </p>
            {result.booking.admissionCode ? (
              <p className="mt-2 inline-block rounded-lg bg-white dark:bg-slate-900/75 dark:backdrop-blur-xl px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-slate-100 ring-1 ring-purple-200">
                Admission Code:{" "}
                <span className="font-mono font-bold text-[#7C3AED] dark:text-purple-400">
                  {result.booking.admissionCode}
                </span>{" "}
                (share at hospital check-in)
              </p>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={`tel:${result.hospital.phone.replace(/\s+/g, "")}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#E04F5F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C83E4D]"
              >
                <Phone className="h-4 w-4" />
                Call Hospital ({result.hospital.phone})
              </a>
              <a
                href={buildGoogleMapsDirectionsUrl(
                  result.hospital.latitude,
                  result.hospital.longitude
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl px-4 py-2.5 text-sm font-semibold text-[#7C3AED] dark:text-purple-400 hover:bg-[#F5F3FF] dark:hover:bg-slate-700"
              >
                Open Directions
                <ExternalLink className="h-4 w-4" />
              </a>
              <Link
                href={`/hospitals/${result.hospital.id}`}
                className="inline-flex items-center rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl px-4 py-2.5 text-sm font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                View Hospital Status
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} autoComplete="off" className="mt-6 space-y-4">
            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#E04F5F]"
              >
                {error}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="emg-name"
                  className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
                >
                  Patient Name
                </label>
                <input
                  id="emg-name"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="emg-phone"
                  className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
                >
                  Phone Number
                </label>
                <input
                  id="emg-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  name="emergency_contact_phone"
                  required
                  maxLength={16}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="emg-bed-type"
                  className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
                >
                  Bed Type Needed
                </label>
                <select
                  id="emg-bed-type"
                  required
                  value={bedTypeId}
                  onChange={(e) => setBedTypeId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900 dark:text-slate-100 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none"
                >
                  {bedTypes.map((bt) => (
                    <option key={bt.id} value={bt.id} className="dark:bg-slate-900 dark:text-slate-100">
                      {bt.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100">
                  Your Location
                </span>
                <button
                  type="button"
                  onClick={() => void handleDetectClick()}
                  disabled={geoLoading}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition ${
                    effectiveCoords
                      ? "border-purple-300 bg-purple-50 text-[#7C3AED] dark:border-purple-700 dark:bg-purple-950/50 dark:text-purple-300"
                      : "border-[#E2E8F0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700"
                  }`}
                >
                  {geoLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LocateFixed className="h-4 w-4" />
                  )}
                  {effectiveCoords
                    ? "Location Pinned (Adjust on Map)"
                    : geoLoading
                      ? "Detecting GPS..."
                      : "Detect My Location"}
                </button>
              </div>
            </div>

            {showMapPicker || Boolean(geoError) || !effectiveCoords ? (
              <div className="space-y-2 rounded-xl border border-purple-200 bg-[#F5F3FF]/60 p-3 dark:border-purple-800 dark:bg-purple-950/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#0F172A] dark:text-slate-200">
                    {geoError
                      ? "GPS unavailable — pin your pickup location on the map:"
                      : "Confirm or drag the pin to your exact pickup spot:"}
                  </p>
                  {showMapPicker && effectiveCoords ? (
                    <button
                      type="button"
                      onClick={() => setShowMapPicker(false)}
                      className="text-xs font-semibold text-[#7C3AED] hover:underline dark:text-purple-400"
                    >
                      Hide Map
                    </button>
                  ) : null}
                </div>
                <MapPinPicker
                  lat={effectiveCoords?.lat ?? 26.2183}
                  lng={effectiveCoords?.lng ?? 78.1828}
                  zoom={15}
                  heightClass="h-60"
                  onChange={(lat, lng) => {
                    setPickedLocation({ lat, lng });
                    void reverseGeocodeArea(lat, lng);
                  }}
                />
                {detectedArea ? (
                  <p className="text-xs font-medium text-violet-700 dark:text-violet-300">
                    Area: {detectedArea}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div>
              <label
                htmlFor="emg-notes"
                className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
              >
                Emergency Notes <span className="text-[#64748B] dark:text-slate-400">(optional)</span>
              </label>
              <input
                id="emg-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Brief condition or ambulance ETA..."
                className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500/85 px-6 py-4 text-base font-bold text-white shadow-sm transition hover:bg-rose-600/85 disabled:opacity-60 dark:bg-rose-500/75 dark:hover:bg-rose-500/90"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Finding Nearest Available Bed...
                </>
              ) : (
                "Request Nearest Available Bed Now"
              )}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
