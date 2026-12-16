import { Suspense } from "react";
import { AuthForm } from "@/components/forms/AuthForm";

export const dynamic = "force-dynamic";

export default function RegisterPage() {
  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-12">
      <Suspense fallback={<div className="text-sm text-slate-500 dark:text-slate-400">Loading...</div>}>
        <AuthForm mode="register" googleEnabled={googleEnabled} />
      </Suspense>
    </main>
  );
}
