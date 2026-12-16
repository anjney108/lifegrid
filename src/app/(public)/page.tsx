import Link from "next/link";
import {
  Activity,
  BedDouble,
  CheckCircle2,
  HeartPulse,
  Search,
  ShieldCheck,
  Siren,
  Star,
  Wind,
} from "lucide-react";
import { QuickRequestForm } from "@/components/forms/QuickRequestForm";
import { HomeHeroSearch } from "@/components/hospital/HomeHeroSearch";
import { HomeNearbyGrid } from "@/components/hospital/HomeNearbyGrid";
import { LiveCapacityStrip } from "@/components/hospital/LiveCapacityStrip";
import {
  getAvailableCities,
  getBedTypes,
  getLiveNetworkStats,
  getRecentPublicReviews,
  queryPublicHospitals,
} from "@/lib/hospitalQueries";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [stats, bedTypes, cities, initialList, reviews, sessionUser] = await Promise.all([
    getLiveNetworkStats(),
    getBedTypes(),
    getAvailableCities(),
    queryPublicHospitals({ limit: 6, sort: "rating" }),
    getRecentPublicReviews(6),
    getSessionUser(),
  ]);

  return (
    <div>
      {/* 1. Hero */}
      <section className="relative overflow-hidden border-b border-[#E2E8F0] bg-gradient-to-b from-[#F5F3FF] via-white to-white dark:border-slate-800 dark:from-purple-950/30 dark:via-[#0B0F19] dark:to-[#0B0F19]">
        {/* Background Live Hospital Radar + ECG Pulse + Floating Bed Icons */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 select-none overflow-hidden opacity-15 dark:opacity-20"
        >
          {/* Live Radar Rings */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className="relative flex h-[480px] w-[480px] items-center justify-center rounded-full border border-purple-400/50">
              <div className="h-[340px] w-[340px] rounded-full border border-purple-400/60" />
              <div className="absolute h-[200px] w-[200px] animate-ping rounded-full border border-purple-500/40 [animation-duration:3.6s]" />
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background:
                    "conic-gradient(from 0deg, rgba(124,58,237,0.22) 0deg, transparent 70deg)",
                  animation: "radarSweep 9s linear infinite",
                }}
              />
            </div>
          </div>

          {/* Subtle ECG Pulse Wave */}
          <svg
            viewBox="0 0 1200 160"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-1/2 h-32 w-full -translate-y-1/2 text-purple-600 dark:text-purple-400"
            fill="none"
          >
            <path
              d="M0 90 H220 L250 90 L270 40 L295 130 L320 20 L345 110 L365 90 H620 L650 90 L670 45 L695 125 L720 25 L745 110 L765 90 H1200"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="600"
              style={{ animation: "ecgFlow 6s linear infinite" }}
            />
          </svg>

          {/* Floating Facility Bed Cards */}
          <div
            className="absolute left-[6%] top-12 hidden items-center gap-2 rounded-2xl border border-purple-300 bg-white/80 px-3 py-2 text-xs font-bold text-purple-700 shadow-xs sm:flex dark:border-purple-700 dark:bg-slate-900/80 dark:text-purple-300"
            style={{ animation: "heroFloat 5.5s ease-in-out infinite" }}
          >
            <HeartPulse className="h-4 w-4" />
            ICU Live
          </div>
          <div
            className="absolute right-[7%] top-14 hidden items-center gap-2 rounded-2xl border border-purple-300 bg-white/80 px-3 py-2 text-xs font-bold text-purple-700 shadow-xs sm:flex dark:border-purple-700 dark:bg-slate-900/80 dark:text-purple-300"
            style={{ animation: "heroFloat 6.2s ease-in-out infinite 0.8s" }}
          >
            <Activity className="h-4 w-4" />
            Ventilator
          </div>
          <div
            className="absolute bottom-14 left-[10%] hidden items-center gap-2 rounded-2xl border border-purple-300 bg-white/80 px-3 py-2 text-xs font-bold text-purple-700 shadow-xs md:flex dark:border-purple-700 dark:bg-slate-900/80 dark:text-purple-300"
            style={{ animation: "heroFloat 5.8s ease-in-out infinite 1.4s" }}
          >
            <Wind className="h-4 w-4" />
            Oxygen Bed
          </div>
          <div
            className="absolute bottom-14 right-[10%] hidden items-center gap-2 rounded-2xl border border-rose-300 bg-white/80 px-3 py-2 text-xs font-bold text-[#E04F5F] shadow-xs md:flex dark:border-rose-700 dark:bg-slate-900/80 dark:text-rose-300"
            style={{ animation: "heroFloat 6.5s ease-in-out infinite 0.4s" }}
          >
            <Siren className="h-4 w-4" />
            <BedDouble className="h-4 w-4" />
            Emergency
          </div>
        </div>

        <div className="relative z-10 mx-auto flex max-w-7xl flex-col items-center px-4 py-14 text-center sm:px-6 sm:py-20 lg:px-8">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-purple-200 bg-white dark:bg-slate-900 px-4 py-1.5 text-xs font-semibold text-[#7C3AED] dark:text-purple-400 shadow-xs">
            <span className="h-2 w-2 rounded-full bg-[#7C3AED]" />
            <span>
              {stats.totalAvailableBeds} verified hospital beds available right
              now
            </span>
          </div>

          <h1 className="max-w-3xl text-3xl font-extrabold tracking-tight text-[#0F172A] dark:text-slate-100 sm:text-5xl">
            Real-Time Hospital Bed Availability When Every Second Counts
          </h1>
          <p className="mt-4 max-w-2xl text-base text-[#64748B] dark:text-slate-400 sm:text-lg">
            Compare live ICU, Oxygen, Ventilator, and Emergency beds across
            verified hospitals and raise a bed request in seconds.
          </p>

          <div className="mt-8 flex w-full justify-center">
            <HomeHeroSearch cities={cities} bedTypes={bedTypes} />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-[#64748B] dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
              Admin-verified hospitals
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
              Free government bed booking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Search className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
              Instant emergency routing
            </span>
          </div>
        </div>
      </section>

      {/* 2. Quick Bed-Request Card */}
      <section className="mx-auto -mt-6 max-w-5xl px-4 sm:px-6 lg:px-8">
        <QuickRequestForm
          bedTypes={bedTypes}
          hospitals={initialList.hospitals}
          isPatientSignedIn={Boolean(sessionUser)}
        />
      </section>

      {/* 3. Live Capacity Strip */}
      <LiveCapacityStrip initialStats={stats} />

      {/* 4. Hospitals Near You */}
      <HomeNearbyGrid initialHospitals={initialList.hospitals} />

      {/* 5. Patient Reviews */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-[#0F172A] dark:text-slate-100">
            Trusted by Patients & Families
          </h2>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Verified reviews from patients with accepted or completed bookings
          </p>
        </div>

        {reviews.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
            Patient reviews will appear here as verified admissions are
            completed.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs"
              >
                <div>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`h-4 w-4 ${
                          idx < review.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-200"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#0F172A] dark:text-slate-100">
                    {review.comment || "Smooth and timely hospital admission."}
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
                  <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                    {review.authorName}
                  </p>
                  <Link
                    href={`/hospitals/${review.hospitalId}`}
                    className="text-[#7C3AED] dark:text-purple-400 hover:underline"
                  >
                    {review.hospitalName} • {review.hospitalCity}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
