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
import { useLiveBeds } from "@/hooks/useLiveBeds";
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
  defaultPatientName?: string;
  defaultPatientPhone?: string;
}

export function HospitalDetailClient({
  initialHospital,
  isPatientSignedIn,
  defaultPatientName = "",
  defaultPatientPhone = "",
}: HospitalDetailClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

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
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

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
          notes,
        }),
      });

      if (res.status === 404) {
        setSubmitError(
          "Online patient booking checkout is being enabled in the next phase. For urgent admission, please use the Emergency page."
        );
        return;
      }

      const data = (await res.json()) as { error?: string; booking?: { id: string } };
      if (!res.ok) {
        setSubmitError(data.error ?? "Could not submit bed request.");
        return;
      }

      setSubmitSuccess(
        "Bed request submitted! Redirecting you to My Bookings..."
      );
      router.push("/my-bookings");
      router.refresh();
    } catch {
      setSubmitError("Network error while submitting bed request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav className="mb-5 text-xs font-medium text-[#64748B]">
        <Link href="/hospitals" className="hover:text-[#0F766E]">
          Find Hospitals
        </Link>
        <span className="mx-2">/</span>
        <span className="text-[#0F172A]">{hospital.name}</span>
      </nav>

      {/* Header Card */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
        <div className="grid lg:grid-cols-[320px_1fr]">
          <div className="h-56 bg-gradient-to-br from-[#F0FDFA] via-teal-50 to-sky-50 lg:h-full">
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
                  <ShieldCheck className="mx-auto h-12 w-12 text-[#0F766E]" />
                  <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                    Verified LifeGrid Facility
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDFA] px-3 py-1 text-xs font-semibold text-[#0F766E] ring-1 ring-teal-200">
                <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                Verified {hospital.type === "government" ? "Government" : "Private"} Hospital
              </span>
              <LiveDot connected={connected} />
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-[#0F172A]">
                {hospital.type === "government" || hospital.bookingFee === 0
                  ? "Free Booking"
                  : `Booking Fee: ₹${hospital.bookingFee}`}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold text-[#0F172A] sm:text-3xl">
              {hospital.name}
            </h1>

            <p className="mt-2 flex items-start gap-2 text-sm text-[#64748B]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
              <span>
                {hospital.address}, {hospital.city}, {hospital.state}
                {hospital.pincode ? ` - ${hospital.pincode}` : ""}
              </span>
            </p>

            {hospital.description ? (
              <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
                {hospital.description}
              </p>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center gap-4 text-sm">
              <span className="inline-flex items-center gap-1 font-semibold text-[#0F172A]">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {hospital.rating.toFixed(1)}
                <span className="font-normal text-[#64748B]">
                  ({hospital.totalReviews} reviews)
                </span>
              </span>
              <span className="font-semibold text-[#16A34A]">
                {totalOpenBeds} beds open right now
              </span>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={`tel:${hospital.phone.replace(/\s+/g, "")}`}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition hover:bg-slate-50"
              >
                <Phone className="h-4 w-4 text-[#0F766E]" />
                {hospital.phone}
              </a>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F766E] transition hover:bg-[#F0FDFA]"
              >
                Get Directions
                <ExternalLink className="h-4 w-4" />
              </a>
              <Link
                href="/emergency"
                className="inline-flex items-center gap-2 rounded-xl bg-[#DC2626] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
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
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Live Bed Availability
                </h2>
                <p className="text-xs text-[#64748B]">
                  Updated directly by hospital admission desk
                </p>
              </div>
              <LiveDot connected={connected} />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs uppercase tracking-wider text-[#64748B]">
                    <th className="py-3 pr-4 font-semibold">Bed Category</th>
                    <th className="px-4 py-3 font-semibold">Available</th>
                    <th className="px-4 py-3 font-semibold">Total</th>
                    <th className="py-3 pl-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hospital.beds.map((bed) => {
                    const available = bed.availableBeds > 0;
                    return (
                      <tr key={bed.bedTypeId}>
                        <td className="py-3.5 pr-4 font-semibold text-[#0F172A]">
                          {bed.name}
                        </td>
                        <td className="px-4 py-3.5 font-bold tabular-nums text-[#0F172A]">
                          {bed.availableBeds}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums text-[#64748B]">
                          {bed.totalBeds}
                        </td>
                        <td className="py-3.5 pl-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              available
                                ? "bg-green-50 text-[#16A34A]"
                                : "bg-slate-100 text-[#64748B]"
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
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
            <h2 className="text-lg font-bold text-[#0F172A]">
              Patient Reviews ({hospital.totalReviews})
            </h2>

            {hospital.reviews.length === 0 ? (
              <p className="mt-3 text-sm text-[#64748B]">
                No reviews posted for this hospital yet.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {hospital.reviews.map((review) => (
                  <div
                    key={review.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#0F172A]">
                        {review.authorName}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F172A]">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {review.rating}/5
                      </span>
                    </div>
                    {review.comment ? (
                      <p className="mt-1.5 text-sm text-[#64748B]">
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
          className="h-fit rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm"
        >
          <h2 className="text-xl font-bold text-[#0F172A]">Request a Bed</h2>
          <p className="mt-1 text-sm text-[#64748B]">
            {hospital.type === "government" || hospital.bookingFee === 0
              ? "Government hospital bookings are completely free."
              : `Private hospital booking fee: ₹${hospital.bookingFee} via Razorpay.`}
          </p>

          {submitError ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]"
            >
              {submitError}
            </div>
          ) : null}

          {submitSuccess ? (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-[#16A34A]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {submitSuccess}
            </div>
          ) : null}

          <form onSubmit={handleRequestSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="req-bed-type"
                className="mb-1.5 block text-sm font-medium text-[#0F172A]"
              >
                Bed Type
              </label>
              <select
                id="req-bed-type"
                value={bedTypeId}
                onChange={(e) => setBedTypeId(e.target.value)}
                required
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              >
                {hospital.beds.map((bed) => (
                  <option
                    key={bed.bedTypeId}
                    value={bed.bedTypeId}
                    disabled={bed.availableBeds <= 0}
                  >
                    {bed.name} ({bed.availableBeds} available)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="req-patient-name"
                className="mb-1.5 block text-sm font-medium text-[#0F172A]"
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
                className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="req-patient-phone"
                className="mb-1.5 block text-sm font-medium text-[#0F172A]"
              >
                Contact Phone
              </label>
              <input
                id="req-patient-phone"
                type="tel"
                required
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="req-notes"
                className="mb-1.5 block text-sm font-medium text-[#0F172A]"
              >
                Medical Notes <span className="text-[#64748B]">(optional)</span>
              </label>
              <textarea
                id="req-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Symptoms, oxygen requirement, or arrival time..."
                className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            {isPatientSignedIn ? (
              <button
                type="submit"
                disabled={submitting || totalOpenBeds <= 0}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-60"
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
                className="block w-full rounded-xl bg-[#0F766E] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#115E59]"
              >
                Sign in as Patient to Request Bed
              </Link>
            )}
          </form>

          <div className="mt-4 border-t border-slate-100 pt-4 text-center">
            <Link
              href="/emergency"
              className="text-xs font-semibold text-[#DC2626] hover:underline"
            >
              Critical emergency? Request nearest bed without logging in →
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
