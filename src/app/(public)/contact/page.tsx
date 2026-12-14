import Link from "next/link";
import { Building2, Mail, Phone } from "lucide-react";
import { ContactForm } from "@/components/forms/ContactForm";

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-6">
          <div>
            <span className="inline-block rounded-full bg-[#F0FDFA] px-3 py-1 text-xs font-semibold text-[#0F766E]">
              Get in Touch
            </span>
            <h1 className="mt-3 text-3xl font-extrabold text-[#0F172A]">
              Contact LifeGrid
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
              Questions about hospital onboarding, bed data accuracy, or patient
              support? Send our administration team a message directly.
            </p>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#F0FDFA]/60 p-6 text-sm">
            <div className="flex items-start gap-3">
              <Building2 className="mt-0.5 h-5 w-5 text-[#0F766E]" />
              <div>
                <p className="font-semibold text-[#0F172A]">
                  Hospital Onboarding
                </p>
                <p className="text-[#64748B]">
                  Hospitals are verified and activated by LifeGrid admins. Share
                  your facility details here to start onboarding.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-5 w-5 text-[#DC2626]" />
              <div>
                <p className="font-semibold text-[#0F172A]">
                  Medical Emergency?
                </p>
                <p className="text-[#64748B]">
                  Do not wait for email replies—use our{" "}
                  <Link
                    href="/emergency"
                    className="font-semibold text-[#DC2626] hover:underline"
                  >
                    24/7 Emergency Desk
                  </Link>{" "}
                  or call 108 immediately.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 text-[#0F766E]" />
              <div>
                <p className="font-semibold text-[#0F172A]">Admin Review</p>
                <p className="text-[#64748B]">
                  Messages submitted here appear directly in the LifeGrid Admin
                  Console.
                </p>
              </div>
            </div>
          </div>
        </div>

        <ContactForm />
      </div>
    </div>
  );
}
