import { z } from "zod";

const phoneRegex = /^(?:\+[1-9]\d{0,2}[\s-]?)?\d{5}[\s-]?\d{5}$/;
const hospitalPhoneRegex = /^[+]?[\d\s()-]{7,20}$/;
export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(phoneRegex, "Valid phone number is required")
    .optional()
    .or(z.literal("")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(1, "Password is required").max(128),
  role: z.enum(["patient", "hospital", "admin"]).optional(),
});

export const emergencyRequestSchema = z.object({
  name: z.string().trim().min(2, "Patient name is required").max(120),
  phone: z.string().trim().regex(phoneRegex, "Valid phone number is required"),
  bedTypeId: z.coerce.number().int().positive("Bed type is required"),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  hospitalId: z.string().uuid().optional(),
  notes: z.string().trim().max(500).optional(),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(phoneRegex, "Valid phone number is required")
    .optional()
    .or(z.literal("")),
  subject: z.string().trim().max(200).optional(),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(2000),
});

export const createBookingSchema = z.object({
  hospitalId: z.string().uuid("Valid hospital ID is required"),
  bedTypeId: z.coerce.number().int().positive("Valid bed type is required"),
  patientName: z.string().trim().min(2, "Patient name is required").max(120),
  patientPhone: z.string().trim().regex(phoneRegex, "Valid phone number is required"),
  patientArea: z.string().trim().max(200).optional(),
  patientLat: z.coerce.number().min(-90).max(90).optional(),
  patientLng: z.coerce.number().min(-180).max(180).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const createReviewSchema = z.object({
  hospitalId: z.string().uuid("Valid hospital ID is required"),
  bookingId: z.string().uuid().optional(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});

export const updateBedsSchema = z.object({
  beds: z
    .array(
      z
        .object({
          bedTypeId: z.coerce.number().int().positive(),
          totalBeds: z.coerce.number().int().min(0).max(10000),
          availableBeds: z.coerce.number().int().min(0).max(10000),
          bookingFee: z.coerce.number().min(0).max(100000).optional(),
          dailyCharge: z.coerce.number().min(0).max(500000).nullable().optional(),
        })
        .refine((item) => item.availableBeds <= item.totalBeds, {
          message: "availableBeds cannot exceed totalBeds",
        })
    )
    .min(1, "At least one bed update is required"),
});

export const hospitalBookingActionSchema = z.object({
  action: z.enum(["accept", "reject", "complete", "arrive", "admit"]),
  rejectionReason: z.string().trim().max(300).optional(),
  admissionCode: z.string().trim().max(40).optional(),
});

export const stayAlertNotifySchema = z.object({
  reason: z.string().trim().min(5, "Reason must be at least 5 characters").max(500),
});

export const createHospitalAdminSchema = z.object({
  hospitalName: z.string().trim().min(2).max(200),
  type: z.enum(["government", "private"]),
  registrationNumber: z.string().trim().max(100).optional(),
  hospitalEmail: z.string().trim().email().toLowerCase().optional().or(z.literal("")),
  phone: z.string().trim().regex(hospitalPhoneRegex, "Valid hospital phone is required"),
  address: z.string().trim().min(5).max(500),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100).default("Madhya Pradesh"),
  pincode: z.string().trim().max(12).optional(),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  bookingFee: z.coerce.number().int().min(0).max(100000).default(0),
  description: z.string().trim().max(2000).optional(),
  isVerified: z.boolean().default(true),
  operatorName: z.string().trim().min(2).max(120),
  operatorEmail: z.string().trim().email("Valid operator email is required").toLowerCase(),
  operatorPassword: z.string().min(8, "Operator password must be at least 8 characters").max(128),
});

export const patchHospitalAdminSchema = z.object({
  isVerified: z.boolean().optional(),
  isActive: z.boolean().optional(),
  bookingFee: z.coerce.number().int().min(0).max(100000).optional(),
  beds: z
    .array(
      z.object({
        bedTypeId: z.coerce.number().int().positive(),
        bookingFee: z.coerce.number().min(0).max(100000).optional(),
        dailyCharge: z.coerce.number().min(0).max(500000).nullable().optional(),
        commissionPercent: z.coerce.number().min(0).max(100).optional(),
      })
    )
    .optional(),
});

export const adminSettingsUpdateSchema = z.object({
  arrival_grace_minutes: z.coerce.number().int().min(5).max(240),
  default_speed_kmph: z.coerce.number().int().min(5).max(120),
  stay_alert_hours: z.coerce.number().int().min(1).max(720),
  max_booking_fee: z.coerce.number().int().min(0).max(100000),
});

export const adminPolicyUpdateSchema = z.object({
  slug: z.enum(["terms", "privacy", "refund-policy"]),
  title: z.string().trim().min(2).max(200),
  body: z.string().trim().min(10).max(50000),
});

export const adminGlobalFeesSchema = z.object({
  bedPricing: z
    .array(
      z.object({
        bedTypeId: z.coerce.number().int().positive(),
        bookingFee: z.coerce.number().min(0).max(100000),
        commissionPercent: z.coerce.number().min(0).max(100),
      })
    )
    .min(1, "At least one bed type pricing entry is required"),
});

export const createOrderSchema = z.object({
  bookingId: z.string().uuid("Valid booking ID is required"),
  purpose: z.enum(["booking_advance", "final_bill"]).default("booking_advance"),
});

export const verifyPaymentSchema = z.object({
  bookingId: z.string().uuid("Valid booking ID is required"),
  purpose: z.enum(["booking_advance", "final_bill"]).default("booking_advance"),
  razorpayOrderId: z.string().trim().min(1, "Order ID is required"),
  razorpayPaymentId: z.string().trim().optional(),
  razorpaySignature: z.string().trim().optional(),
  utrNumber: z
    .string()
    .trim()
    .regex(/^\d{12}$/, "UTR / Ref No must be 12 digits")
    .optional()
    .or(z.literal("")),
});

export const adminVerifyPaymentSchema = z.object({
  action: z.enum(["approve", "reject"]),
  purpose: z.enum(["booking_advance", "final_bill"]).optional(),
});

export const locationUpdateSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

export const demoSwitchSchema = z.object({
  role: z.enum(["patient", "hospital", "admin"]),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  phone: z
    .string()
    .trim()
    .regex(phoneRegex, "Valid phone number is required")
    .optional()
    .or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  emergencyContact: z.string().trim().max(120).optional().or(z.literal("")),
  emergency_contact: z.string().trim().max(120).optional().or(z.literal("")),
  currentPassword: z.string().max(128).optional().or(z.literal("")),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(128, "Password is too long")
    .optional()
    .or(z.literal("")),
});
export const assignHospitalOperatorSchema = z.object({
  operatorName: z
    .string()
    .trim()
    .min(2, "Operator name must be at least 2 characters")
    .max(120),
  operatorEmail: z
    .string()
    .trim()
    .email("Valid operator email is required")
    .toLowerCase(),
  operatorPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});