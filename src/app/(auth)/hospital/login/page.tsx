import { Suspense } from "react";
import { AuthForm } from "@/components/forms/AuthForm";

export default function HospitalLoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,0.12),transparent_60%)] px-4 py-12 dark:bg-[#090D16] dark:bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.18),transparent_60%)]">
      <Suspense fallback={<div className="text-sm text-slate-500 dark:text-slate-400">Loading...</div>}>
        <AuthForm mode="hospital-login" />
      </Suspense>
    </main>
  );
}
