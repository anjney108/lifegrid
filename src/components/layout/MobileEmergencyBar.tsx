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
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E8F0] bg-white/95 px-3 py-2.5 shadow-lg backdrop-blur md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-2 gap-2.5">
        {telHref ? (
          <a
            href={telHref}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition active:scale-[0.99]"
          >
            <Phone className="h-4 w-4" />
            Call Now
          </a>
        ) : (
          <Link
            href="/emergency"
            className="flex items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 py-2.5 text-sm font-semibold text-white shadow-xs"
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
            className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition active:scale-[0.99]"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp Us
          </a>
        ) : (
          <Link
            href="/emergency"
            className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white shadow-xs"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp Us
          </Link>
        )}
      </div>
    </div>
  );
}
