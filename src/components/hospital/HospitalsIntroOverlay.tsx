"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Navigation,
  Receipt,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

const STEPS = [
  {
    title: "Find Live Bed",
    desc: "Compare verified ICU, Oxygen & Emergency beds in real time.",
    icon: Search,
  },
  {
    title: "Get Admission ID",
    desc: "Receive an instant LG admission code when accepted.",
    icon: ShieldCheck,
  },
  {
    title: "Live ETA Track",
    desc: "Hospital reception tracks your live GPS & arrival ETA.",
    icon: Navigation,
  },
  {
    title: "Admit & Bill",
    desc: "Verify code at check-in, download discharge PDF & settle.",
    icon: Receipt,
  },
] as const;

export function HospitalsIntroOverlay({
  onDismiss,
}: {
  onDismiss: () => void;
}) {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const t1 = window.setTimeout(() => setActiveStep(1), 850);
    const t2 = window.setTimeout(() => setActiveStep(2), 1700);
    const t3 = window.setTimeout(() => setActiveStep(3), 2550);
    const done = window.setTimeout(onDismiss, 3500);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(done);
    };
  }, [onDismiss]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="LifeGrid Patient Journey"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl border border-purple-500/30 bg-white p-6 shadow-2xl sm:p-8 dark:border-purple-700/50 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F3FF] px-3 py-1 text-xs font-semibold text-[#7C3AED] dark:bg-purple-950/60 dark:text-purple-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Welcome to LifeGrid
            </span>
            <h2 className="mt-2 text-xl font-bold text-[#0F172A] sm:text-2xl dark:text-slate-100">
              Your 4-Step Patient Admission Journey
            </h2>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#64748B] transition hover:bg-slate-100 hover:text-[#0F172A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
          >
            Skip
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 3.5s Progress bar */}
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-[#7C3AED]"
            style={{ animation: "introProgress 3.5s linear forwards" }}
          />
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isActive = idx <= activeStep;
            return (
              <div
                key={step.title}
                className={`rounded-2xl border p-4 transition-all duration-300 ${
                  isActive
                    ? "border-purple-300 bg-[#F5F3FF] shadow-xs dark:border-purple-700 dark:bg-purple-950/40"
                    : "border-slate-200 bg-slate-50/70 opacity-60 dark:border-slate-800 dark:bg-slate-800/50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                      isActive
                        ? "bg-[#7C3AED] text-white"
                        : "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#7C3AED] dark:text-purple-400">
                      Step {idx + 1}
                    </p>
                    <h3 className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
                      {step.title}
                    </h3>
                  </div>
                </div>
                <p className="mt-2 text-xs text-[#64748B] dark:text-slate-300">
                  {step.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
