import { EmergencyClient } from "@/components/forms/EmergencyClient";
import { getBedTypes } from "@/lib/hospitalQueries";

export const dynamic = "force-dynamic";

export default async function EmergencyPage() {
  const bedTypes = await getBedTypes();
  return <EmergencyClient bedTypes={bedTypes} />;
}
