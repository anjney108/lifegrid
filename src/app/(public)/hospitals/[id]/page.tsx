import { Suspense } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { HospitalDetailClient } from "@/components/hospital/HospitalDetailClient";
import { getPublicHospitalById } from "@/lib/hospitalQueries";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function HospitalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const [hospital, sessionUser] = await Promise.all([
    getPublicHospitalById(id),
    getSessionUser(),
  ]);

  if (!hospital) {
    notFound();
  }

  const isOwnHospital = sessionUser?.hospital?.id === hospital.id;

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-[#64748B]">
          Loading hospital details...
        </div>
      }
    >
      <HospitalDetailClient
        initialHospital={hospital}
        isPatientSignedIn={Boolean(sessionUser)}
        isOwnHospital={isOwnHospital}
        defaultPatientName={sessionUser ? sessionUser.name : ""}
        defaultPatientPhone={sessionUser ? (sessionUser.phone ?? "") : ""}
      />
    </Suspense>
  );
}
