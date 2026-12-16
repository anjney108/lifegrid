import { Suspense } from "react";
import { AuthForm } from "@/components/forms/AuthForm";

export default function HospitalLoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-12">
      <Suspense fallback={<div className="text-sm text-slate-500 dark:text-slate-400">Loading...</div>}>
        <AuthForm mode="hospital-login" />
      </Suspense>
    </main>
  );
}
