import Link from "next/link";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Search,
  ShieldCheck,
} from "lucide-react";

const STEPS = [
  {
    number: "01",
    title: "Search Live Availability",
    description:
      "Search by city or share your GPS location to see verified government and private hospitals sorted by distance or rating.",
    icon: Search,
  },
  {
    number: "02",
    title: "Compare Bed Categories",
    description:
      "Inspect live counts across Emergency, ICU, Oxygen, Ventilator, and General beds updated directly by hospital staff.",
    icon: Activity,
  },
  {
    number: "03",
    title: "Raise a Bed Request",
    description:
      "Government hospital requests are free. Private hospital requests complete a transparent booking fee via Razorpay before reaching the admission desk.",
    icon: ShieldCheck,
  },
  {
    number: "04",
    title: "Hospital Confirms & Reserves",
    description:
      "Once the hospital accepts your request, 1 bed is atomically reserved for you and you receive an instant notification.",
    icon: CheckCircle2,
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="text-center">
        <span className="inline-block rounded-full bg-[#F5F3FF] dark:bg-purple-950/40 px-3.5 py-1 text-xs font-semibold text-[#7C3AED] dark:text-purple-400 ring-1 ring-purple-200">
          Simple, Transparent Process
        </span>
        <h1 className="mt-4 text-3xl font-extrabold text-[#0F172A] dark:text-slate-100 sm:text-4xl">
          How LifeGrid Works
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base text-[#64748B] dark:text-slate-400">
          LifeGrid removes guesswork during medical emergencies by connecting
          patients directly to live hospital bed inventories.
        </p>
      </div>

      <div className="mt-12 grid gap-6 sm:grid-cols-2">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.number}
              className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5F3FF] dark:bg-purple-950/40 text-[#7C3AED] dark:text-purple-400">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-2xl font-extrabold text-slate-200">
                  {step.number}
                </span>
              </div>
              <h2 className="mt-4 text-lg font-bold text-[#0F172A] dark:text-slate-100">
                {step.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
                {step.description}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-12 flex flex-col items-center justify-between gap-4 rounded-2xl bg-[#F5F3FF] dark:bg-purple-950/40 p-8 sm:flex-row">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A] dark:text-slate-100">
            Need an urgent bed without signing up?
          </h2>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Use our 24/7 emergency desk to call, WhatsApp, or auto-route to
            the nearest available bed.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/hospitals"
            className="rounded-xl bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9]"
          >
            Find Hospitals
          </Link>
          <Link
            href="/emergency"
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/85 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-600/85 dark:bg-rose-500/75 dark:hover:bg-rose-500/90"
          >
            <AlertCircle className="h-4 w-4" />
            Emergency Desk
          </Link>
        </div>
      </div>
    </div>
  );
}
