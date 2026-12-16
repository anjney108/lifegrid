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
}: {
  name: string;
  imageUrl: string | null;
  type: "government" | "private";
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-[#F5F3FF] via-purple-50 to-sky-50">
      {imageUrl && !imgError ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={name}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-[#7C3AED] dark:text-purple-400">
          <Building2 className="h-10 w-10 opacity-80" />
          <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Verified Facility
          </span>
        </div>
      )}

      <span
        className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-xs ${
          type === "government"
            ? "bg-white/95 text-[#7C3AED] dark:text-purple-400"
            : "bg-white/95 text-sky-700"
        }`}
      >
        <ShieldCheck className="h-3.5 w-3.5 text-[#7C3AED] dark:text-purple-400" />
        {type === "government" ? "Verified • Govt" : "Verified • Private"}
      </span>
    </div>
  );
}

export function HospitalCard({
  hospital,
  variant = "grid",
  liveConnected = false,
}: HospitalCardProps) {
  const feeLabel =
    hospital.type === "government" || hospital.bookingFee === 0
      ? "Free Govt Booking"
      : `₹${hospital.bookingFee} booking fee`;

  if (variant === "list") {
    return (
      <article className="group rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs transition hover:border-purple-200 hover:shadow-md sm:p-5">
        <div className="flex flex-col gap-5 sm:flex-row">
          {/* Thumbnail */}
          <div className="h-44 w-full shrink-0 overflow-hidden rounded-xl sm:h-40 sm:w-56">
            <HospitalImage
              name={hospital.name}
              imageUrl={hospital.imageUrl}
              type={hospital.type}
            />
          </div>

          {/* Content */}
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Link
                  href={`/hospitals/${hospital.id}`}
                  className="text-lg font-bold text-[#0F172A] dark:text-slate-100 transition hover:text-[#7C3AED] dark:text-purple-400"
                >
                  {hospital.name}
                </Link>
                <div className="flex items-center gap-2">
                  <LiveDot connected={liveConnected} />
                  <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                    {hospital.totalBedsCount} Total Beds
                  </span>
                </div>
              </div>

              <p className="mt-1 flex items-start gap-1.5 text-sm text-[#64748B] dark:text-slate-400">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED] dark:text-purple-400" />
                <span>
                  {hospital.address}, {hospital.city}
                  {hospital.distanceKm !== null
                    ? ` • ${hospital.distanceKm.toFixed(1)} km away`
                    : ""}
                </span>
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1 font-semibold text-[#0F172A] dark:text-slate-100">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {hospital.rating.toFixed(1)}
                  <span className="font-normal text-[#64748B] dark:text-slate-400">
                    ({hospital.totalReviews} reviews)
                  </span>
                </span>
                <span className="text-[#E2E8F0]">•</span>
                <span
                  className={`font-medium ${
                    hospital.totalAvailableCount > 0
                      ? "text-[#7C3AED] dark:text-purple-400"
                      : "text-[#64748B] dark:text-slate-400"
                  }`}
                >
                  {hospital.totalAvailableCount} beds available now
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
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

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-3">
              <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                {feeLabel}
              </span>
              <div className="flex items-center gap-3">
                <Link
                  href={`/hospitals/${hospital.id}`}
                  className="text-sm font-semibold text-[#64748B] dark:text-slate-400 transition hover:text-[#0F172A] dark:text-slate-100"
                >
                  View Details
                </Link>
                <Link
                  href={`/hospitals/${hospital.id}#request-bed`}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#7C3AED] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#6D28D9]"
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
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs transition hover:border-purple-200 hover:shadow-md">
      <div className="h-44 w-full">
        <HospitalImage
          name={hospital.name}
          imageUrl={hospital.imageUrl}
          type={hospital.type}
        />
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-1 text-base font-bold text-[#0F172A] dark:text-slate-100">
              {hospital.name}
            </h3>
            <LiveDot connected={liveConnected} />
          </div>

          <p className="mt-1 line-clamp-1 flex items-center gap-1 text-xs text-[#64748B] dark:text-slate-400">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#7C3AED] dark:text-purple-400" />
            {hospital.address}, {hospital.city}
          </p>

          <div className="mt-2.5 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-[#0F172A] dark:text-slate-100">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {hospital.rating.toFixed(1)}
              <span className="font-normal text-[#64748B] dark:text-slate-400">
                ({hospital.totalReviews})
              </span>
            </span>
            {hospital.distanceKm !== null ? (
              <span className="font-medium text-[#7C3AED] dark:text-purple-400">
                {hospital.distanceKm.toFixed(1)} km away
              </span>
            ) : (
              <span className="text-[#64748B] dark:text-slate-400">{feeLabel}</span>
            )}
          </div>

          <div className="mt-3.5 flex flex-wrap gap-1.5">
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

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3.5">
          <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            {hospital.totalAvailableCount} open beds
          </span>
          <Link
            href={`/hospitals/${hospital.id}`}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#7C3AED] dark:text-purple-400 transition hover:text-[#6D28D9]"
          >
            View Details
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
