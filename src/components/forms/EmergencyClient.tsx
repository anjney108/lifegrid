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
  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EmergencySuccessResponse | null>(null);

  useEffect(() => {
    void requestLocation();
  }, [requestLocation]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const lat = coords ? coords.lat : Number(manualLat);
    const lng = coords ? coords.lng : Number(manualLng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setError(
        "Location is required to match the nearest hospital. Click Detect My Location or enter coordinates."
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
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Top Emergency Header */}
      <div className="rounded-2xl border border-red-200 bg-gradient-to-br from-red-50 via-white to-white p-6 text-center shadow-sm sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#DC2626]">
          <AlertCircle className="h-4 w-4" />
          24/7 Emergency Bed Assistance
        </span>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl">
          Need an Emergency Hospital Bed Now?
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-[#64748B] sm:text-base">
          Reach our live emergency desk immediately by phone or WhatsApp, or
          auto-route your request to the nearest verified hospital online.
        </p>

        {/* Two Big Primary Actions */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {telHref ? (
            <a
              href={telHref}
              className="flex items-center justify-center gap-3 rounded-2xl bg-[#DC2626] px-6 py-5 text-lg font-bold text-white shadow-md transition hover:bg-red-700"
            >
              <Phone className="h-6 w-6" />
              <span>Call Now{phoneRaw ? ` (${phoneRaw})` : ""}</span>
            </a>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-6 py-5 text-center">
              <span className="flex items-center gap-2 text-base font-bold text-[#DC2626]">
                <Phone className="h-5 w-5" />
                Call Now
              </span>
              <span className="mt-1 text-xs text-[#64748B]">
                Set NEXT_PUBLIC_EMERGENCY_PHONE in .env
              </span>
            </div>
          )}

          {whatsappHref ? (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-3 rounded-2xl bg-[#25D366] px-6 py-5 text-lg font-bold text-white shadow-md transition hover:brightness-95"
            >
              <MessageCircle className="h-6 w-6" />
              <span>WhatsApp Us</span>
            </a>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-green-200 bg-green-50 px-6 py-5 text-center">
              <span className="flex items-center gap-2 text-base font-bold text-[#16A34A]">
                <MessageCircle className="h-5 w-5" />
                WhatsApp Us
              </span>
              <span className="mt-1 text-xs text-[#64748B]">
                Set NEXT_PUBLIC_WHATSAPP_NUMBER in .env
              </span>
            </div>
          )}
        </div>

        {/* Call 108 Ambulance Link */}
        <div className="mt-5 flex justify-center">
          <a
            href="tel:108"
            className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-5 py-2.5 text-sm font-bold text-[#DC2626] shadow-xs transition hover:bg-red-50"
          >
            <Ambulance className="h-4 w-4" />
            Call 108 (Ambulance)
          </a>
        </div>
      </div>

      {/* Online Auto-Route Form */}
      <section className="mt-8 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-bold text-[#0F172A]">
          Or request the nearest bed online
        </h2>
        <p className="mt-1 text-sm text-[#64748B]">
          No login required. Emergency requests skip online payment and notify
          the nearest verified hospital immediately.
        </p>

        {result ? (
          <div className="mt-6 rounded-2xl border border-green-200 bg-green-50 p-6">
            <div className="flex items-center gap-2 text-lg font-bold text-[#16A34A]">
              <CheckCircle2 className="h-6 w-6" />
              Emergency Request Dispatched!
            </div>
            <p className="mt-2 text-sm text-[#0F172A]">
              Your{" "}
              <span className="font-semibold">{result.booking.bedTypeName}</span>{" "}
              bed request has been sent to{" "}
              <span className="font-bold">{result.hospital.name}</span> (
              {result.hospital.distanceKm} km away).
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              {result.hospital.address}, {result.hospital.city} • Request ID:{" "}
              {result.booking.id}
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={`tel:${result.hospital.phone.replace(/\s+/g, "")}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#DC2626] px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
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
                className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
              >
                Open Directions
                <ExternalLink className="h-4 w-4" />
              </a>
              <Link
                href={`/hospitals/${result.hospital.id}`}
                className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                View Hospital Status
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]"
              >
                {error}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="emg-name"
                  className="mb-1.5 block text-sm font-medium text-[#0F172A]"
                >
                  Patient Name
                </label>
                <input
                  id="emg-name"
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="emg-phone"
                  className="mb-1.5 block text-sm font-medium text-[#0F172A]"
                >
                  Phone Number
                </label>
                <input
                  id="emg-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="emg-bed-type"
                  className="mb-1.5 block text-sm font-medium text-[#0F172A]"
                >
                  Bed Type Needed
                </label>
                <select
                  id="emg-bed-type"
                  required
                  value={bedTypeId}
                  onChange={(e) => setBedTypeId(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
                >
                  {bedTypes.map((bt) => (
                    <option key={bt.id} value={bt.id}>
                      {bt.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-medium text-[#0F172A]">
                  Your Location
                </span>
                <button
                  type="button"
                  onClick={() => void requestLocation()}
                  disabled={geoLoading}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition ${
                    coords
                      ? "border-green-200 bg-green-50 text-[#16A34A]"
                      : "border-[#E2E8F0] bg-slate-50 text-[#0F172A] hover:bg-slate-100"
                  }`}
                >
                  {geoLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LocateFixed className="h-4 w-4" />
                  )}
                  {coords
                    ? `Detected (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`
                    : geoLoading
                      ? "Detecting GPS..."
                      : "Detect My Location"}
                </button>
              </div>
            </div>

            {!coords ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                <p className="text-xs font-medium text-amber-900">
                  {geoError ||
                    "Allow location access above or enter coordinates manually:"}
                </p>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    step="any"
                    value={manualLat}
                    onChange={(e) => setManualLat(e.target.value)}
                    placeholder="Latitude (e.g. 26.2183)"
                    className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    step="any"
                    value={manualLng}
                    onChange={(e) => setManualLng(e.target.value)}
                    placeholder="Longitude (e.g. 78.1828)"
                    className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="emg-notes"
                className="mb-1.5 block text-sm font-medium text-[#0F172A]"
              >
                Emergency Notes <span className="text-[#64748B]">(optional)</span>
              </label>
              <input
                id="emg-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Brief condition or ambulance ETA..."
                className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-6 py-4 text-base font-bold text-white shadow-sm transition hover:bg-red-700 disabled:opacity-60"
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
