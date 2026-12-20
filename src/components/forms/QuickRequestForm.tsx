"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MapPin,
  Phone,
  User,
} from "lucide-react";
import { useGeolocation } from "@/hooks/useGeolocation";
import type { PublicHospitalDTO } from "@/lib/hospitalQueries";

interface QuickRequestFormProps {
  bedTypes: Array<{ id: number; slug: string; name: string }>;
  hospitals: PublicHospitalDTO[];
  isPatientSignedIn?: boolean;
}

export function QuickRequestForm({
  bedTypes,
  hospitals,
  isPatientSignedIn = false,
}: QuickRequestFormProps) {
  const router = useRouter();
  const { coords, requestLocation } = useGeolocation();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientArea, setPatientArea] = useState("");
  const [bedTypeId, setBedTypeId] = useState<string>(
    bedTypes[0] ? String(bedTypes[0].id) : ""
  );
  const [hospitalId, setHospitalId] = useState<string>(hospitals[0]?.id ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedBed = bedTypes.find((b) => String(b.id) === bedTypeId);
  const selectedHospital = hospitals.find((h) => h.id === hospitalId);

  function goToStep2() {
    if (patientName.trim().length < 2) {
      setError("Please enter the patient's full name.");
      return;
    }
    if (
      !/^(?:\+[1-9]\d{0,2}[\s-]?)?\d{5}[\s-]?\d{5}$/.test(patientPhone.trim())
    ) {
      setError(
        "Enter a valid 10-digit phone number (optional country code, e.g. +91 98765 43210)."
      );
      return;
    }
    setError(null);
    setStep(2);
  }

  function goToStep3() {
    if (!bedTypeId || !hospitalId) {
      setError("Please choose both a bed type and a hospital.");
      return;
    }
    setError(null);
    setStep(3);
  }

  async function handleConfirm() {
    if (!selectedHospital) {
      router.push("/hospitals");
      return;
    }

    if (!isPatientSignedIn) {
      const qs = new URLSearchParams({
        bedTypeId,
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim(),
        ...(patientArea.trim() ? { patientArea: patientArea.trim() } : {}),
      });
      router.push(`/hospitals/${selectedHospital.id}?${qs.toString()}#request-bed`);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hospitalId: selectedHospital.id,
          bedTypeId: Number(bedTypeId),
          patientName: patientName.trim(),
          patientPhone: patientPhone.trim(),
          patientArea: patientArea.trim() || undefined,
          ...(coords ? { patientLat: coords.lat, patientLng: coords.lng } : {}),
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        booking?: { id: string };
        requiresPayment?: boolean;
      };
      if (!res.ok) {
        setError(data.error ?? "Unable to submit bed request.");
        return;
      }

      const dest =
        data.requiresPayment && data.booking?.id
          ? `/my-bookings?pay=${data.booking.id}`
          : "/my-bookings";
      router.push(dest);
      router.refresh();
    } catch {
      setError("Network error while submitting bed request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
        <div>
          <span className="inline-block rounded-full bg-[#F5F3FF] dark:bg-purple-950/40 px-3 py-1 text-xs font-semibold text-[#7C3AED] dark:text-purple-400">
            3-Step Quick Bed Request
          </span>
          <h2 className="mt-2 text-xl font-bold text-[#0F172A] dark:text-slate-100">
            Reserve a Verified Hospital Bed
          </h2>
        </div>

        <Link
          href="/emergency"
          className="inline-flex items-center gap-2 rounded-xl bg-red-50 px-4 py-2 text-sm font-semibold text-[#E04F5F] ring-1 ring-red-200 transition hover:bg-red-100"
        >
          <AlertCircle className="h-4 w-4" />
          Need an emergency bed? Click here
        </Link>
      </div>

      {/* Stepper */}
      <div className="mt-5 grid grid-cols-3 gap-2 text-xs font-semibold">
        {[
          { n: 1, label: "1. Contact" },
          { n: 2, label: "2. Bed & Hospital" },
          { n: 3, label: "3. Confirm" },
        ].map((item) => (
          <div
            key={item.n}
            className={`rounded-xl px-3 py-2 text-center transition ${
              step === item.n
                ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20"
                : step > item.n
                  ? "bg-[#F5F3FF] dark:bg-purple-950/40 text-[#7C3AED] dark:text-purple-400"
                  : "bg-slate-100 dark:bg-slate-800 text-[#64748B] dark:text-slate-400"
            }`}
          >
            {item.label}
          </div>
        ))}
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#E04F5F]"
        >
          {error}
        </div>
      ) : null}

      {step === 1 ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="quick-name"
              className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
            >
              Patient Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-slate-400" />
              <input
                id="quick-name"
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Enter patient name"
                className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 py-2.5 pl-10 pr-3 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-phone"
              className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
            >
              Contact Phone
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-slate-400" />
              <input
                id="quick-phone"
                type="tel"
                maxLength={16}
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value.replace(/[^\d+\s-]/g, ""))}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 py-2.5 pl-10 pr-3 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-2 flex justify-end">
            <button
              type="button"
              onClick={goToStep2}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98]"
            >
              Next: Choose Bed & Hospital
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="quick-bed-type"
              className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
            >
              Bed Type Needed
            </label>
            <select
              id="quick-bed-type"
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
            <label
              htmlFor="quick-hospital"
              className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
            >
              Select Hospital
            </label>
            <select
              id="quick-hospital"
              value={hospitalId}
              onChange={(e) => setHospitalId(e.target.value)}
              className="w-full rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900 dark:text-slate-100 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none"
            >
              {hospitals.length === 0 ? (
                <option value="" className="dark:bg-slate-900 dark:text-slate-100">No verified hospitals available</option>
              ) : (
                hospitals.map((h) => (
                  <option key={h.id} value={h.id} className="dark:bg-slate-900 dark:text-slate-100">
                    {h.name} ({h.city} • {h.totalAvailableCount} open)
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="sm:col-span-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/10 px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <button
              type="button"
              onClick={goToStep3}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98]"
            >
              Review Details
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-[#F5F3FF] dark:bg-purple-950/40 p-4 text-sm">
            <div className="flex items-center gap-2 font-semibold text-[#7C3AED] dark:text-purple-400">
              <CheckCircle2 className="h-4 w-4" />
              Ready to continue with your bed request
            </div>
            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[#64748B] dark:text-slate-400">Patient</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100">
                  {patientName} ({patientPhone})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B] dark:text-slate-400">Bed Type</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100">
                  {selectedBed?.name ?? "Selected bed"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#64748B] dark:text-slate-400">Hospital</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100">
                  {selectedHospital
                    ? `${selectedHospital.name} — ${selectedHospital.address}, ${selectedHospital.city}`
                    : "Browse hospitals"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-slate-400" />
              <input
                type="text"
                value={patientArea}
                onChange={(e) => setPatientArea(e.target.value)}
                placeholder="Your current area (optional, for ETA)"
                className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 py-2 pl-9 pr-3 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => void requestLocation()}
              className="rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2 text-xs font-semibold text-[#7C3AED] dark:text-purple-400 hover:bg-[#F5F3FF] dark:hover:bg-slate-700"
            >
              {coords ? "GPS Attached" : "Attach GPS"}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/10 px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirm()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : isPatientSignedIn ? (
                <>
                  Submit Bed Request
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                <>
                  Continue to Hospital Booking
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
