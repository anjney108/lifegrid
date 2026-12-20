"use client";

import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
} from "lucide-react";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useLiveBeds } from "@/hooks/useLiveBeds";
import { BackButton } from "@/components/layout/BackButton";
import { buildGoogleMapsDirectionsUrl } from "@/lib/geo";
import type { BedInventoryDTO } from "@/lib/hospitalQueries";
import { LiveDot } from "./LiveDot";

interface HospitalDetailData {
  id: string;
  name: string;
  type: "government" | "private";
  registrationNumber: string | null;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string | null;
  latitude: number;
  longitude: number;
  bookingFee: number;
  rating: number;
  totalReviews: number;
  imageUrl: string | null;
  description: string | null;
  beds: BedInventoryDTO[];
  reviews: Array<{
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
    authorName: string;
  }>;
}

interface HospitalDetailClientProps {
  initialHospital: HospitalDetailData;
  isPatientSignedIn: boolean;
  isOwnHospital?: boolean;
  defaultPatientName?: string;
  defaultPatientPhone?: string;
}

export function HospitalDetailClient({
  initialHospital,
  isPatientSignedIn,
  isOwnHospital = false,
  defaultPatientName = "",
  defaultPatientPhone = "",
}: HospitalDetailClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { coords, requestLocation } = useGeolocation();

  const [hospital, setHospital] = useState<HospitalDetailData>(initialHospital);
  const [imgError, setImgError] = useState(false);

  const initialBedParam = searchParams.get("bedTypeId");
  const defaultBed =
    hospital.beds.find((b) => String(b.bedTypeId) === initialBedParam) ??
    hospital.beds.find((b) => b.availableBeds > 0) ??
    hospital.beds[0];

  const [bedTypeId, setBedTypeId] = useState<string>(
    defaultBed ? String(defaultBed.bedTypeId) : ""
  );
  const [patientName, setPatientName] = useState(
    searchParams.get("patientName") ?? defaultPatientName
  );
  const [patientPhone, setPatientPhone] = useState(
    searchParams.get("patientPhone") ?? defaultPatientPhone
  );
  const [patientArea, setPatientArea] = useState(
    searchParams.get("patientArea") ?? ""
  );
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const selectedBed = hospital.beds.find((b) => String(b.bedTypeId) === bedTypeId);

  const refreshHospital = useCallback(async () => {
    try {
      const res = await fetch(`/api/hospitals/${hospital.id}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { hospital: HospitalDetailData };
      setHospital(data.hospital);
    } catch {
      // Retry on next poll tick
    }
  }, [hospital.id]);

  const { connected } = useLiveBeds({
    channelName: `hospital-${hospital.id}`,
    onBedUpdate: (event) => {
      if (event.hospitalId !== hospital.id) return;
      const updatedMap = new Map(event.beds.map((b) => [b.bedTypeId, b]));
      setHospital((prev) => ({
        ...prev,
        beds: prev.beds.map((b) => {
          const match = updatedMap.get(b.bedTypeId);
          return match
            ? {
                ...b,
                totalBeds: match.totalBeds,
                availableBeds: match.availableBeds,
                updatedAt: event.updatedAt,
              }
            : b;
        }),
      }));
    },
    onPoll: refreshHospital,
  });

  const mapsUrl = buildGoogleMapsDirectionsUrl(
    hospital.latitude,
    hospital.longitude
  );

  const totalOpenBeds = hospital.beds.reduce(
    (sum, b) => sum + b.availableBeds,
    0
  );

  async function handleRequestSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!isPatientSignedIn) {
      router.push(`/login?next=/hospitals/${hospital.id}`);
      return;
    }
if (
      !/^(?:\+[1-9]\d{0,2}[\s-]?)?\d{5}[\s-]?\d{5}$/.test(patientPhone.trim())
    ) {
      setSubmitError(
        "Enter a valid 10-digit phone number (optional country code, e.g. +91 98765 43210)."
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hospitalId: hospital.id,
          bedTypeId: Number(bedTypeId),
          patientName,
          patientPhone,
          patientArea: patientArea.trim() || undefined,
          ...(coords ? { patientLat: coords.lat, patientLng: coords.lng } : {}),
          notes,
        }),
      });

      if (res.status === 404) {
        setSubmitError(
          "Online patient booking checkout is being enabled in the next phase. For urgent admission, please use the Emergency page."
        );
        return;
      }

      const data = (await res.json()) as {
        error?: string;
        booking?: { id: string };
        requiresPayment?: boolean;
      };
      if (!res.ok) {
        setSubmitError(data.error ?? "Could not submit bed request.");
        return;
      }

      if (data.requiresPayment && data.booking?.id) {
        setSubmitSuccess("Request saved! Redirecting to Pay Advance...");
        router.push(`/my-bookings?pay=${data.booking.id}`);
      } else {
        setSubmitSuccess(
          "Bed request submitted! Redirecting you to My Bookings..."
        );
        router.push("/my-bookings");
      }
      router.refresh();
    } catch {
      setSubmitError("Network error while submitting bed request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Back + Breadcrumb */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <BackButton fallbackHref="/hospitals" />
        <nav className="text-xs font-medium text-[#64748B] dark:text-slate-400">
          <Link href="/hospitals" className="hover:text-[#7C3AED] dark:text-purple-400">
            Find Hospitals
          </Link>
          <span className="mx-2">/</span>
          <span className="text-[#0F172A] dark:text-slate-100">{hospital.name}</span>
        </nav>
      </div>

      {/* Header Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl shadow-xs">
        <div className="grid lg:grid-cols-[320px_1fr]">
          <div className="h-56 bg-gradient-to-br from-[#F5F3FF] via-purple-50 to-sky-50 lg:h-full">
            {hospital.imageUrl && !imgError ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={hospital.imageUrl}
                alt={hospital.name}
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center p-6 text-center">
                <div>
                  <ShieldCheck className="mx-auto h-12 w-12 text-[#7C3AED] dark:text-purple-400" />
                  <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-[#7C3AED] dark:text-purple-400">
                    Verified LifeGrid Facility
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F3FF] dark:bg-purple-950/40 px-3 py-1 text-xs font-semibold text-[#7C3AED] dark:text-purple-400 ring-1 ring-purple-200">
                <ShieldCheck className="h-3.5 w-3.5 text-[#7C3AED] dark:text-purple-400" />
                Verified {hospital.type === "government" ? "Government" : "Private"} Hospital
              </span>
              <LiveDot connected={connected} />
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                {(() => {
                  if (hospital.type === "government") return "Free Booking";
                  const fees = hospital.beds
                    .map((b) => b.bookingFee)
                    .filter((f) => f > 0);
                  if (fees.length === 0) return "Free";
                  const minFee = Math.min(...fees);
                  const maxFee = Math.max(...fees);
                  return minFee === maxFee
                    ? `Booking Fee: ₹${minFee}`
                    : `Booking Fee: From ₹${minFee}`;
                })()}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold text-[#0F172A] dark:text-slate-100 sm:text-3xl">
              {hospital.name}
            </h1>

            <p className="mt-2 flex items-start gap-2 text-sm text-[#64748B] dark:text-slate-400">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED] dark:text-purple-400" />
              <span>
                {hospital.address}, {hospital.city}, {hospital.state}
                {hospital.pincode ? ` - ${hospital.pincode}` : ""}
              </span>
            </p>

            {hospital.description ? (
              <p className="mt-3 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
                {hospital.description}
              </p>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center gap-4 text-sm">
              {hospital.totalReviews > 0 ? (
                <span className="inline-flex items-center gap-1 font-semibold text-[#0F172A] dark:text-slate-100">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {hospital.rating.toFixed(1)}
                  <span className="font-normal text-[#64748B] dark:text-slate-400">
                    ({hospital.totalReviews} reviews)
                  </span>
                </span>
              ) : (
                <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                  No reviews yet
                </span>
              )}
              <span className="font-semibold text-[#7C3AED] dark:text-purple-400">
                {totalOpenBeds} beds open right now
              </span>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={`tel:${hospital.phone.replace(/\s+/g, "")}`}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl px-4 py-2.5 text-sm font-semibold text-[#0F172A] dark:text-slate-100 transition hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Phone className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
                {hospital.phone}
              </a>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl px-4 py-2.5 text-sm font-semibold text-[#7C3AED] dark:text-purple-400 transition hover:bg-[#F5F3FF] dark:hover:bg-slate-700"
              >
                Get Directions
                <ExternalLink className="h-4 w-4" />
              </a>
              <Link
                href="/emergency"
                className="inline-flex items-center gap-2 rounded-xl bg-[#E04F5F] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#C83E4D]"
              >
                <AlertCircle className="h-4 w-4" />
                Emergency Desk
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Body Grid: Live Beds Table + Request Bed Card */}
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-8">
          {/* Live Bed Table */}
          <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
                  Live Bed Availability
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Updated directly by hospital admission desk
                </p>
              </div>
              <LiveDot connected={connected} />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-white/10 text-xs uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                    <th className="py-3 pr-4 font-semibold">Bed Category</th>
                    <th className="px-4 py-3 font-semibold">Available</th>
                    <th className="px-4 py-3 font-semibold">Total</th>
                    <th className="px-4 py-3 font-semibold">Booking Fee</th>
                    <th className="py-3 pl-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hospital.beds.map((bed) => {
                    const available = bed.availableBeds > 0;
                    return (
                      <tr key={bed.bedTypeId}>
                        <td className="py-3.5 pr-4 font-semibold text-[#0F172A] dark:text-slate-100">
                          {bed.name}
                        </td>
                        <td className="px-4 py-3.5 font-bold tabular-nums text-[#0F172A] dark:text-slate-100">
                          {bed.availableBeds}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums text-[#64748B] dark:text-slate-400">
                          {bed.totalBeds}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-[#7C3AED] dark:text-purple-400">
                          {bed.bookingFee > 0 ? `₹${bed.bookingFee}` : "Free"}
                        </td>
                        <td className="py-3.5 pl-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              available
                                ? "bg-purple-50 text-[#7C3AED] dark:text-purple-400"
                                : "bg-slate-100 dark:bg-slate-800 text-[#64748B] dark:text-slate-400"
                            }`}
                          >
                            {available ? "Available" : "Full"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Reviews */}
          <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xs">
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Patient Reviews ({hospital.totalReviews})
            </h2>

            {hospital.reviews.length === 0 ? (
              <p className="mt-3 text-sm text-[#64748B] dark:text-slate-400">
                No reviews posted for this hospital yet.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {hospital.reviews.map((review) => (
                  <div
                    key={review.id}
                    className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                        {review.authorName}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {review.rating}/5
                      </span>
                    </div>
                    {review.comment ? (
                      <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400">
                        {review.comment}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Request Bed Form */}
        <aside
          id="request-bed"
          className="h-fit rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-sm"
        >
          <h2 className="text-xl font-bold text-[#0F172A] dark:text-slate-100">Request a Bed</h2>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            {selectedBed && selectedBed.bookingFee > 0
              ? `Booking advance for ${selectedBed.name}: ₹${selectedBed.bookingFee} (UPI / Razorpay).`
              : hospital.type === "government"
                ? "Government hospital bookings are completely free."
                : "Free booking for this bed category — no advance fee required."}
          </p>

          {submitError ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#E04F5F]"
            >
              {submitError}
            </div>
          ) : null}

          {submitSuccess ? (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-purple-200 bg-purple-50 px-4 py-3 text-sm text-[#7C3AED] dark:text-purple-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {submitSuccess}
            </div>
          ) : null}

          <form onSubmit={handleRequestSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="req-bed-type"
                className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
              >
                Bed Type
              </label>
              <select
                id="req-bed-type"
                value={bedTypeId}
                onChange={(e) => setBedTypeId(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900 dark:text-slate-100 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none"
              >
                {hospital.beds.map((bed) => (
                  <option
                    key={bed.bedTypeId}
                    value={bed.bedTypeId}
                    disabled={bed.availableBeds <= 0}
                    className="dark:bg-slate-900 dark:text-slate-100"
                  >
                    {bed.name} ({bed.availableBeds} available —{" "}
                    {bed.bookingFee > 0 ? `₹${bed.bookingFee}` : "Free"})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="req-patient-name"
                className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
              >
                Patient Name
              </label>
              <input
                id="req-patient-name"
                type="text"
                required
                minLength={2}
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Full name of patient"
                className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="req-patient-phone"
                className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
              >
                Contact Phone
              </label>
              <input
                id="req-patient-phone"
                type="tel"
                required
                maxLength={16}
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="req-patient-area"
                className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
              >
                Your Area <span className="text-[#64748B] dark:text-slate-400">(optional, for ETA)</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="req-patient-area"
                  type="text"
                  value={patientArea}
                  onChange={(e) => setPatientArea(e.target.value)}
                  placeholder="e.g. City Centre, Lashkar"
                  className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void requestLocation()}
                  className="shrink-0 rounded-xl border border-slate-200/80 dark:border-white/10 px-3 py-2 text-xs font-semibold text-[#7C3AED] dark:text-purple-400 hover:bg-[#F5F3FF] dark:hover:bg-slate-700"
                >
                  {coords ? "GPS Set" : "GPS"}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="req-notes"
                className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
              >
                Medical Notes <span className="text-[#64748B] dark:text-slate-400">(optional)</span>
              </label>
              <textarea
                id="req-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Symptoms, oxygen requirement, or arrival time..."
                className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>

            {isOwnHospital ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                You are signed in as this hospital&apos;s operator. You cannot
                book a bed at your own hospital, but you can book at any other
                hospital.
              </div>
            ) : isPatientSignedIn ? (
              <button
                type="submit"
                disabled={submitting || totalOpenBeds <= 0}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting Request...
                  </>
                ) : totalOpenBeds <= 0 ? (
                  "No Beds Currently Available"
                ) : (
                  "Submit Bed Request"
                )}
              </button>
            ) : (
              <Link
                href={`/login?next=/hospitals/${hospital.id}`}
                className="block w-full rounded-xl bg-[#7C3AED] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#6D28D9]"
              >
                Sign in to Request Bed
              </Link>
            )}
          </form>

          <div className="mt-4 border-t border-slate-100 dark:border-slate-800 pt-4 text-center">
            <Link
              href="/emergency"
              className="text-xs font-semibold text-[#E04F5F] hover:underline"
            >
              Critical emergency? Request nearest bed without logging in →
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
