import Link from "next/link";
import { CheckCircle2, Search, ShieldCheck, Star } from "lucide-react";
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

export const dynamic = "force-dynamic";

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Search",
    description:
      "Search by city or share your live GPS location to find nearby verified hospitals.",
  },
  {
    step: "02",
    title: "Compare",
    description:
      "Inspect live ICU, Oxygen, Ventilator, Emergency, and General bed availability.",
  },
  {
    step: "03",
    title: "Request",
    description:
      "Submit a bed request online—free for government hospitals, instant Razorpay for private.",
  },
  {
    step: "04",
    title: "Confirmed",
    description:
      "The hospital admits your request in real time, locking in your bed and notifying you.",
  },
];

export default async function HomePage() {
  const [stats, bedTypes, cities, initialList, reviews] = await Promise.all([
    getLiveNetworkStats(),
    getBedTypes(),
    getAvailableCities(),
    queryPublicHospitals({ limit: 6, sort: "rating" }),
    getRecentPublicReviews(6),
  ]);

  return (
    <div>
      {/* 1. Hero */}
      <section className="border-b border-[#E2E8F0] bg-gradient-to-b from-[#F0FDFA] via-white to-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center px-4 py-14 text-center sm:px-6 sm:py-20 lg:px-8">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white px-4 py-1.5 text-xs font-semibold text-[#0F766E] shadow-xs">
            <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
            <span>
              {stats.totalAvailableBeds} verified hospital beds available right
              now
            </span>
          </div>

          <h1 className="max-w-3xl text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-5xl">
            Real-Time Hospital Bed Availability When Every Second Counts
          </h1>
          <p className="mt-4 max-w-2xl text-base text-[#64748B] sm:text-lg">
            Compare live ICU, Oxygen, Ventilator, and Emergency beds across
            verified hospitals and raise a bed request in seconds.
          </p>

          <div className="mt-8 flex w-full justify-center">
            <HomeHeroSearch cities={cities} bedTypes={bedTypes} />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
              Admin-verified hospitals
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
              Free government bed booking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Search className="h-4 w-4 text-[#0F766E]" />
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
        />
      </section>

      {/* 3. Live Capacity Strip */}
      <LiveCapacityStrip initialStats={stats} />

      {/* 4. Hospitals Near You */}
      <HomeNearbyGrid initialHospitals={initialList.hospitals} />

      {/* 5. How It Works */}
      <section className="border-y border-[#E2E8F0] bg-[#F0FDFA]/70 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-[#0F172A]">
                How LifeGrid Works
              </h2>
              <p className="mt-1 text-sm text-[#64748B]">
                Four simple steps from search to confirmed hospital admission
              </p>
            </div>
            <Link
              href="/how-it-works"
              className="text-sm font-semibold text-[#0F766E] hover:text-[#115E59]"
            >
              Read full guide →
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] text-sm font-bold text-white">
                  {item.step}
                </span>
                <h3 className="mt-4 text-lg font-bold text-[#0F172A]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Patient Reviews */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-[#0F172A]">
            Trusted by Patients & Families
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Verified reviews from patients with accepted or completed bookings
          </p>
        </div>

        {reviews.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-slate-50 p-8 text-center text-sm text-[#64748B]">
            Patient reviews will appear here as verified admissions are
            completed.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs"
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
                  <p className="mt-3 text-sm leading-relaxed text-[#0F172A]">
                    {review.comment || "Smooth and timely hospital admission."}
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-3 text-xs">
                  <p className="font-semibold text-[#0F172A]">
                    {review.authorName}
                  </p>
                  <Link
                    href={`/hospitals/${review.hospitalId}`}
                    className="text-[#0F766E] hover:underline"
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
