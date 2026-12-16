import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { prisma } from "@/lib/prisma";

const FALLBACK_TITLES: Record<"terms" | "privacy" | "refund-policy", string> = {
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  "refund-policy": "Refund & Cancellation Policy",
};

export async function PolicyPageView({
  slug,
}: {
  slug: "terms" | "privacy" | "refund-policy";
}) {
  const page = await prisma.policy_pages.findUnique({
    where: { slug },
  });

  const title = page?.title ?? FALLBACK_TITLES[slug];

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C3AED] dark:text-purple-400 hover:text-[#6D28D9]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Home
      </Link>

      <article className="mt-6 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5F3FF] dark:bg-purple-950/40 text-[#7C3AED] dark:text-purple-400">
              <FileText className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-[#0F172A] dark:text-slate-100">{title}</h1>
              {page ? (
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Version {page.version} • Last updated{" "}
                  {page.updated_at.toLocaleDateString()}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-6 whitespace-pre-wrap text-sm leading-relaxed text-[#0F172A] dark:text-slate-100">
          {page?.body ??
            `This ${title} has not been published by an administrator yet. Please check back soon or contact support.`}
        </div>
      </article>
    </div>
  );
}
