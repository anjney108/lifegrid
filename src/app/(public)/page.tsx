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
  queryPublicHospitals,
} from "@/lib/hospitalQueries";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const PLATFORM_TESTIMONIALS = [
  {
    id: "lg-service-1",
    rating: 5,
    quote:
      "We located an available ICU bed within 4 minutes at midnight without calling ten reception desks. Live counts and admission ID made check-in effortless.",
    author: "Rohan Verma",
    context: "Family Caregiver • Emergency ICU Coordination",
  },
  {
    id: "lg-service-2",
    rating: 5,
    quote:
      "Transparent per-bed booking fees and instant GPS ETA sharing helped our ambulance team reach the hospital reception already prepared for admission.",
    author: "Dr. Ananya Tiwari",
    context: "Emergency Responder • Patient Transfer Network",
  },
  {
    id: "lg-service-3",
    rating: 5,
    quote:
      "Discharge summary PDFs, advance adjustment, and verified bed counts all in one place. LifeGrid saved critical time for our family.",
    author: "Priya Kulkarni",
    context: "Verified LifeGrid User",
  },
] as const;

export default async function HomePage() {
  const [stats, bedTypes, cities, initialList, sessionUser] = await Promise.all([
    getLiveNetworkStats(),
    getBedTypes(),
    getAvailableCities(),
    queryPublicHospitals({ limit: 6, sort: "rating" }),
    getSessionUser(),
  ]);

  return (
    <div>
      {/* 1. Hero + Seamless Fade Behind Quick Request */}
      <section className="relative overflow-hidden bg-gradient-to-br from-violet-50 via-indigo-50/70 to-slate-50 pb-28 dark:from-[#090D16] dark:via-slate-950 dark:to-[#090D16]">
        {/* Modern Hospital Room Background Image with CSS gradient fallback */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('/hero-bg.png'), linear-gradient(150deg, #f5f3ff 0%, #eef2ff 50%, #f8fafc 100%)",
          }}
        />
        {/* Soft Translucent Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-white/55 backdrop-blur-[2px] dark:bg-slate-950/60"
        />
        {/* Smooth Bottom Fade into Page Canvas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-b from-transparent via-transparent to-[#F8FAFC] dark:to-[#090D16]"
        />
        {/* Ambient Radial Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,0.14),transparent_62%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.22),transparent_62%)]"
        />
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

        <div className="relative z-10 mx-auto flex max-w-7xl animate-fade-up flex-col items-center px-4 py-14 text-center sm:px-6 sm:py-20 lg:px-8">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-200/90 bg-white/90 px-4 py-1.5 text-xs font-semibold text-violet-700 shadow-xs backdrop-blur-md dark:border-violet-500/30 dark:bg-slate-900/75 dark:text-violet-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-violet-600 dark:bg-violet-400" />
            </span>
            <span className="tabular-nums">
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
      <section className="relative z-10 mx-auto -mt-32 max-w-5xl px-4 sm:px-6 lg:px-8">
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

      {/* 5. LifeGrid Service Testimonials */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#0F172A] dark:text-slate-100">
              Trusted by Patients &amp; Families
            </h2>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
              How LifeGrid helps families find verified hospital beds faster
              when every second counts
            </p>
          </div>
          <Link
            href="/my-bookings"
            className="text-xs font-semibold text-violet-600 hover:underline dark:text-violet-400"
          >
            Share your experience from My Bookings →
          </Link>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {PLATFORM_TESTIMONIALS.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl"
            >
              <div>
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className={`h-4 w-4 ${
                        idx < item.rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-200"
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#0F172A] dark:text-slate-100">
                  &ldquo;{item.quote}&rdquo;
                </p>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                  {item.author}
                </p>
                <p className="text-[#64748B] dark:text-slate-400">
                  {item.context}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
