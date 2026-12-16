import crypto from "node:crypto";

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  );
}

export function isDemoPaymentMode(): boolean {
  return !isRazorpayConfigured();
}

export function getRazorpayKeyId(): string {
  return (
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ||
    process.env.RAZORPAY_KEY_ID ||
    "demo_key"
  );
}

export interface RazorpayOrderResult {
  id: string;
  amount: number;
  currency: string;
  status: string;
  notes?: Record<string, string>;
}

function getDemoSecret(): string {
  return (
    process.env.RAZORPAY_KEY_SECRET ||
    process.env.JWT_SECRET ||
    "lifegrid-demo-payment-secret"
  );
}

function getRazorpayAuthHeader(): string {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error("Razorpay keys are not configured.");
  }
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

export function createDemoOrder(params: {
  amountPaise: number;
  bookingId: string;
  purpose: "booking_advance" | "final_bill";
}): RazorpayOrderResult {
  const nonce = crypto.randomBytes(6).toString("hex");
  let id: string;

  if (params.purpose === "final_bill") {
    const sig = crypto
      .createHmac("sha256", getDemoSecret())
      .update(`${params.bookingId}|final_bill|${params.amountPaise}|${nonce}`)
      .digest("hex")
      .slice(0, 16);
    id = `order_demo_fb_${nonce}_${sig}`;
  } else {
    id = `order_demo_${nonce}`;
  }

  return {
    id,
    amount: params.amountPaise,
    currency: "INR",
    status: "created",
    notes: {
      bookingId: params.bookingId,
      purpose: params.purpose,
      expectedAmountPaise: String(params.amountPaise),
    },
  };
}

export function verifyDemoFinalBillOrderId(params: {
  orderId: string;
  bookingId: string;
  amountPaise: number;
}): boolean {
  if (!params.orderId.startsWith("order_demo_fb_")) return false;
  const rest = params.orderId.slice("order_demo_fb_".length);
  const parts = rest.split("_");
  if (parts.length !== 2) return false;
  const [nonce, sig] = parts;
  if (!nonce || !sig) return false;

  const expectedSig = crypto
    .createHmac("sha256", getDemoSecret())
    .update(`${params.bookingId}|final_bill|${params.amountPaise}|${nonce}`)
    .digest("hex")
    .slice(0, 16);

  const expectedBuf = Buffer.from(expectedSig, "utf8");
  const receivedBuf = Buffer.from(sig, "utf8");
  if (expectedBuf.length !== receivedBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export async function createRazorpayOrder(params: {
  amountPaise: number;
  receipt: string;
  notes: Record<string, string>;
}): Promise<RazorpayOrderResult> {
  if (isDemoPaymentMode()) {
    const bookingId = params.notes.bookingId ?? "";
    const purpose =
      params.notes.purpose === "final_bill" ? "final_bill" : "booking_advance";
    return createDemoOrder({
      amountPaise: params.amountPaise,
      bookingId,
      purpose,
    });
  }

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: getRazorpayAuthHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: "INR",
      receipt: params.receipt,
      notes: params.notes,
    }),
  });

  if (!res.ok) {
    const msg = await res.text();
    throw new Error(`Razorpay order creation failed: ${res.status} ${msg}`);
  }

  return (await res.json()) as RazorpayOrderResult;
}

export async function fetchRazorpayOrder(
  orderId: string
): Promise<RazorpayOrderResult> {
  const res = await fetch(
    `https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`,
    {
      method: "GET",
      headers: {
        Authorization: getRazorpayAuthHeader(),
      },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    throw new Error(`Unable to fetch Razorpay order: ${res.status}`);
  }

  return (await res.json()) as RazorpayOrderResult;
}

/**
 * Server-side HMAC SHA256 verification of Razorpay checkout signatures.
 */
export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(params.signature, "utf8");
  if (expectedBuf.length !== receivedBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}
