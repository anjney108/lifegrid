import Link from "next/link";
import { Activity, Building2, Mail, Phone } from "lucide-react";
import { getEmergencyContactConfig } from "@/lib/emergencyConfig";

export function Footer() {
  const emergency = getEmergencyContactConfig();

  return (
    <footer className="border-t border-[#E2E8F0] bg-slate-50 text-[#0F172A] dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          {/* Brand */}
          <div className="space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7C3AED] text-white">
                <Activity className="h-5 w-5" />
              </span>
              <span className="text-xl font-bold tracking-tight">
                Life<span className="text-[#7C3AED] dark:text-purple-400">Grid</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
              Real-time hospital bed transparency connecting patients and
              emergency responders with verified hospitals across India.
            </p>
          </div>

          {/* Company */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#0F172A] dark:text-slate-100">
              Company
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#64748B] dark:text-slate-400">
              <li>
                <Link href="/" className="hover:text-[#7C3AED] dark:hover:text-purple-400">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#7C3AED] dark:hover:text-purple-400">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link
                  href="/hospital/login"
                  className="inline-flex items-center gap-1.5 font-medium text-[#7C3AED] hover:text-[#6D28D9] dark:text-purple-400 dark:hover:text-purple-300"
                >
                  <Building2 className="h-4 w-4" />
                  Hospital Login
                </Link>
              </li>
            </ul>
          </div>

          {/* Services */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#0F172A] dark:text-slate-100">
              Services
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#64748B] dark:text-slate-400">
              <li>
                <Link href="/hospitals" className="hover:text-[#7C3AED] dark:hover:text-purple-400">
                  Live Bed Availability
                </Link>
              </li>
              <li>
                <Link
                  href="/hospitals?bedType=icu"
                  className="hover:text-[#7C3AED] dark:hover:text-purple-400"
                >
                  ICU & Ventilator Finder
                </Link>
              </li>
              <li>
                <Link
                  href="/hospitals?bedType=oxygen"
                  className="hover:text-[#7C3AED] dark:hover:text-purple-400"
                >
                  Oxygen Bed Search
                </Link>
              </li>
              <li>
                <Link
                  href="/emergency"
                  className="font-semibold text-[#E04F5F] hover:underline"
                >
                  24/7 Emergency Desk
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#0F172A] dark:text-slate-100">
              Contact
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#64748B] dark:text-slate-400">
              <li>
                <Link
                  href="/emergency"
                  className="inline-flex items-center gap-2 hover:text-[#7C3AED] dark:hover:text-purple-400"
                >
                  <Phone className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
                  {emergency.phoneRaw || "Emergency Helpline (/emergency)"}
                </Link>
              </li>
              <li>
                <a
                  href="tel:108"
                  className="inline-flex items-center gap-2 font-medium text-[#E04F5F] hover:underline"
                >
                  <Phone className="h-4 w-4" />
                  Ambulance: 108
                </a>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 hover:text-[#7C3AED] dark:hover:text-purple-400"
                >
                  <Mail className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
                  Send a Support Message
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6 text-xs text-[#64748B] sm:flex-row dark:border-slate-800 dark:text-slate-400">
          <p>
            © {new Date().getFullYear()} LifeGrid Health Network. All rights
            reserved.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/terms" className="hover:text-[#7C3AED] dark:hover:text-purple-400">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-[#7C3AED] dark:hover:text-purple-400">
              Privacy
            </Link>
            <Link href="/refund-policy" className="hover:text-[#7C3AED] dark:hover:text-purple-400">
              Refund Policy
            </Link>
          </div>
          <p>
            For life-threatening emergencies, always call 108 or proceed to the
            nearest emergency room.
          </p>
        </div>
      </div>
    </footer>
  );
}
