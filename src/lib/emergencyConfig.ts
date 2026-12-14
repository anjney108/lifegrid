export const EMERGENCY_WHATSAPP_MESSAGE =
  "Hello, this is an emergency bed request via LifeGrid. Please help with immediate bed availability. Required bed type (ICU / Oxygen / Ventilator / General / Emergency): ";

export interface EmergencyContactConfig {
  phoneRaw: string;
  telHref: string | null;
  whatsappDigits: string;
  whatsappHref: string | null;
}

export function getEmergencyContactConfig(): EmergencyContactConfig {
  const phoneRaw = (process.env.NEXT_PUBLIC_EMERGENCY_PHONE ?? "").trim();
  const whatsappRaw = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").trim();
  const whatsappDigits = whatsappRaw.replace(/\D/g, "");

  return {
    phoneRaw,
    telHref: phoneRaw ? `tel:${phoneRaw.replace(/\s+/g, "")}` : null,
    whatsappDigits,
    whatsappHref: whatsappDigits
      ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
          EMERGENCY_WHATSAPP_MESSAGE
        )}`
      : null,
  };
}
