import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/layout/LogoutButton";
import { getSessionUser } from "@/lib/session";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin") redirect("/");

  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-600">
            Admin Console
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            LifeGrid Administration
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Signed in as {user.email}. Platform stats, hospital verification,
            and messages will be added in Phase 6.
          </p>
        </div>
        <LogoutButton redirectTo="/login" />
      </div>
    </main>
  );
}
