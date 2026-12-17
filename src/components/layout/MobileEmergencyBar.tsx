"use client";

import Link from "next/link";
import { MessageCircle, Phone } from "lucide-react";
import { getEmergencyContactConfig } from "@/lib/emergencyConfig";

export function MobileEmergencyBar() {
  const { telHref, whatsappHref } = getEmergencyContactConfig();

  return (
    <div
      role="region"
      aria-label="Emergency quick actions"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/85 px-3 py-2.5 shadow-lg backdrop-blur-md md:hidden dark:border-white/10 dark:bg-slate-950/85"
    >
      <div className="mx-auto grid max-w-md grid-cols-2 gap-2.5">
        {telHref ? (
          <a
            href={telHref}
            className="flex items-center justify-center gap-2 rounded-xl bg-rose-500/85 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-200 hover:bg-rose-600/85 active:scale-[0.98] dark:bg-rose-500/75 dark:hover:bg-rose-500/90"
          >
            <Phone className="h-4 w-4" />
            Call Now
          </a>
        ) : (
          <Link
            href="/emergency"
            className="flex items-center justify-center gap-2 rounded-xl bg-rose-500/85 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-200 hover:bg-rose-600/85 active:scale-[0.98] dark:bg-rose-500/75 dark:hover:bg-rose-500/90"
          >
            <Phone className="h-4 w-4" />
            Emergency Call
          </Link>
        )}

        {whatsappHref ? (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600/80 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-200 hover:bg-emerald-600/95 active:scale-[0.98] dark:bg-emerald-600/70 dark:hover:bg-emerald-600/90"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp Us
          </a>
        ) : (
          <Link
            href="/emergency"
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600/80 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-200 hover:bg-emerald-600/95 active:scale-[0.98] dark:bg-emerald-600/70 dark:hover:bg-emerald-600/90"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp Us
          </Link>
        )}
      </div>
    </div>
  );
}
