"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Building2,
  ChevronRight,
  MapPin,
  ShieldCheck,
  Star,
} from "lucide-react";
import type { PublicHospitalDTO } from "@/lib/hospitalQueries";
import { BedBadge } from "./BedBadge";
import { LiveDot } from "./LiveDot";

interface HospitalCardProps {
  hospital: PublicHospitalDTO;
  variant?: "grid" | "list";
  liveConnected?: boolean;
}

function HospitalImage({
  name,
  imageUrl,
  type,
  rating,
}: {
  name: string;
  imageUrl: string | null;
  type: "government" | "private";
  rating: number;
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-violet-50 via-indigo-50 to-sky-50 dark:from-violet-950/50 dark:via-slate-900 dark:to-slate-950">
      {imageUrl && !imgError ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={name}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-violet-600 dark:text-violet-400">
          <Building2 className="h-10 w-10 opacity-80" />
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Verified Facility
          </span>
        </div>
      )}

      {/* Subtle bottom gradient for contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/60 via-slate-950/15 to-transparent"
      />

      <span
        className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/40 bg-white/85 px-2.5 py-1 text-[11px] font-semibold shadow-xs backdrop-blur-md dark:border-white/15 dark:bg-slate-950/75 ${
          type === "government"
            ? "text-violet-700 dark:text-violet-300"
            : "text-sky-700 dark:text-sky-300"
        }`}
      >
        <ShieldCheck className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
        {type === "government" ? "Verified • Govt" : "Verified • Private"}
      </span>

      <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full border border-white/30 bg-white/85 px-2.5 py-1 text-[11px] font-bold tabular-nums text-slate-900 shadow-xs backdrop-blur-md dark:border-white/15 dark:bg-slate-950/75 dark:text-slate-100">
        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
        {rating.toFixed(1)}
      </span>
    </div>
  );
}

export function HospitalCard({
  hospital,
  variant = "grid",
  liveConnected = false,
}: HospitalCardProps) {
  const paidBedFees = hospital.beds
    .map((b) => b.bookingFee)
    .filter((fee) => fee > 0);
  const feeLabel =
    hospital.type === "government"
      ? "Free Govt Booking"
      : paidBedFees.length === 0
        ? "Free"
        : Math.min(...paidBedFees) === Math.max(...paidBedFees)
          ? `₹${paidBedFees[0]} booking fee`
          : `From ₹${Math.min(...paidBedFees)} booking fee`;

  if (variant === "list") {
    return (
      <article className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all duration-200 hover:border-violet-400 hover:shadow-xl hover:shadow-violet-500/10 sm:p-5 dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl dark:hover:border-violet-500/60">
        <div className="flex flex-col gap-5 sm:flex-row">
          {/* Thumbnail */}
          <div className="h-44 w-full shrink-0 overflow-hidden rounded-xl sm:h-40 sm:w-56">
            <HospitalImage
              name={hospital.name}
              imageUrl={hospital.imageUrl}
              type={hospital.type}
              rating={hospital.rating}
            />
          </div>

          {/* Content */}
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Link
                  href={`/hospitals/${hospital.id}`}
                  className="text-lg font-bold text-slate-900 transition hover:text-violet-600 dark:text-slate-100 dark:hover:text-violet-400"
                >
                  {hospital.name}
                </Link>
                <div className="flex items-center gap-2">
                  <LiveDot connected={liveConnected} />
                  <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
                    {hospital.totalBedsCount} Total Beds
                  </span>
                </div>
              </div>

              <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-500 dark:text-slate-400">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                <span>
                  {hospital.address}, {hospital.city}
                </span>
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-3 text-sm">
                {hospital.totalReviews > 0 ? (
                  <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {hospital.rating.toFixed(1)}
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      ({hospital.totalReviews} reviews)
                    </span>
                  </span>
                ) : (
                  <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                    No reviews yet
                  </span>
                )}
                <span className="text-slate-300 dark:text-slate-700">•</span>
                <span
                  className={`font-medium tabular-nums ${
                    hospital.totalAvailableCount > 0
                      ? "text-violet-600 dark:text-violet-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {hospital.totalAvailableCount} beds available now
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {hospital.distanceKm !== null ? (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-sky-200/80 bg-sky-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-sky-700 dark:border-sky-500/30 dark:bg-sky-950/50 dark:text-sky-300">
                    <MapPin className="h-3 w-3" />
                    {hospital.distanceKm.toFixed(1)} km
                  </span>
                ) : null}
                {hospital.beds.map((bed) => (
                  <BedBadge
                    key={bed.bedTypeId}
                    name={bed.name}
                    availableBeds={bed.availableBeds}
                    bookingFee={bed.bookingFee}
                    liveConnected={liveConnected}
                    compact
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-white/10">
              <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
                {feeLabel}
              </span>
              <div className="flex items-center gap-3">
                <Link
                  href={`/hospitals/${hospital.id}`}
                  className="text-sm font-semibold text-slate-600 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
                >
                  View Details
                </Link>
                <Link
                  href={`/hospitals/${hospital.id}#request-bed`}
                  className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98]"
                >
                  Request Bed
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  }

  // Grid Card (Home page)
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-violet-400 hover:shadow-xl hover:shadow-violet-500/10 dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl dark:hover:border-violet-500/60">
      <div className="h-44 w-full">
        <HospitalImage
          name={hospital.name}
          imageUrl={hospital.imageUrl}
          type={hospital.type}
          rating={hospital.rating}
        />
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-1 text-base font-bold text-slate-900 dark:text-slate-100">
              {hospital.name}
            </h3>
            <LiveDot connected={liveConnected} />
          </div>

          <p className="mt-1 line-clamp-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
            {hospital.address}, {hospital.city}
          </p>

          <div className="mt-2.5 flex items-center justify-between text-xs">
            {hospital.totalReviews > 0 ? (
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {hospital.rating.toFixed(1)}
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  ({hospital.totalReviews})
                </span>
              </span>
            ) : (
              <span className="font-medium text-slate-400 dark:text-slate-500">
                No reviews yet
              </span>
            )}
            <span className="tabular-nums text-slate-500 dark:text-slate-400">
              {feeLabel}
            </span>
          </div>

          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {hospital.distanceKm !== null ? (
              <span className="inline-flex items-center gap-1 rounded-lg border border-sky-200/80 bg-sky-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-sky-700 dark:border-sky-500/30 dark:bg-sky-950/50 dark:text-sky-300">
                <MapPin className="h-3 w-3" />
                {hospital.distanceKm.toFixed(1)} km
              </span>
            ) : null}
            {hospital.beds.map((bed) => (
              <BedBadge
                key={bed.bedTypeId}
                name={bed.name}
                availableBeds={bed.availableBeds}
                bookingFee={bed.bookingFee}
                liveConnected={liveConnected}
                compact
              />
            ))}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 dark:border-white/10">
          <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
            {hospital.totalAvailableCount} open beds
          </span>
          <Link
            href={`/hospitals/${hospital.id}`}
            className="inline-flex items-center gap-1 text-sm font-semibold text-violet-600 transition hover:text-violet-700 dark:text-violet-400 dark:hover:text-violet-300"
          >
            View Details
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
