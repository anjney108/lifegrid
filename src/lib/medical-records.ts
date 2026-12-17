import { prisma } from "./prisma";

export interface MedicalRecordItem {
  id: string;
  title: string;
  notes: string;
  fileName: string | null;
  fileUrl: string | null;
  createdAt: string;
}

export function getMedicalRecordsKey(userId: string) {
  return `medical_records:${userId}`;
}

export async function getUserMedicalRecords(
  userId: string
): Promise<MedicalRecordItem[]> {
  const row = await prisma.platform_settings.findUnique({
    where: { key: getMedicalRecordsKey(userId) },
    select: { value: true },
  });
  if (!row || !Array.isArray(row.value)) return [];
  return row.value as unknown as MedicalRecordItem[];
}
