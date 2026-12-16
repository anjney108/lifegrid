# LifeGrid

Real-time hospital bed availability, emergency routing, live patient arrival tracking, and admission billing platform.

## Tech Stack

- **Framework:** Next.js 15 (App Router, TypeScript strict)
- **Styling:** Tailwind CSS v4
- **Database:** Neon PostgreSQL + Prisma ORM
- **Auth:** `jose` JWT in `httpOnly` cookies + `bcryptjs`
- **Real-time:** Pusher Channels (with 5s polling fallback) + Leaflet / OpenStreetMap
- **Payments:** Razorpay Test Mode with automatic Demo Dynamic UPI QR + Admin UTR verification fallback

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env`:
   - `DATABASE_URL` & `DIRECT_URL` (Neon PostgreSQL)
   - `JWT_SECRET`
   - `NEXT_PUBLIC_DEMO_MODE="true"` (enables Navbar single-tab role switcher)
   - `NEXT_PUBLIC_DEMO_UPI_ID="lifegrid@upi"` (UPI ID used in Demo QR mode)
   - Optional Razorpay keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`)
   - Optional Pusher keys (`PUSHER_*`, `NEXT_PUBLIC_PUSHER_*`)
   - Seed credentials (`ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`, `HOSPITAL_SEED_PASSWORD`)
3. Pull schema & generate Prisma client:
   ```bash
   npx prisma db pull
   npx prisma generate
   ```
4. Seed initial data:
   ```bash
   npm run seed:admin
   npm run seed:hospitals
   ```
5. Run locally:
   ```bash
   npm run dev
   ```

## Key Flows

- **Public Discovery (`/`, `/hospitals`, `/hospitals/[id]`):** Live bed counts, per-bed booking fees, GPS distance sorting, and quick bed requests.
- **Emergency (`/emergency`):** Guest emergency requests prioritized at the top of the hospital queue.
- **Patient Bookings (`/my-bookings`):** Razorpay or Dynamic UPI QR checkout (12-digit UTR submitted for admin verification), admission ID display, live GPS sharing while `accepted`, discharge PDF downloads, and reviews.
- **Hospital Dashboard (`/hospital/dashboard`):** Atomic bed steppers, live patient map tracking (`Track Patient Live`), admission code verification (`LG-YYYY-XXXX`), discharge billing + PDF upload, and >48h stay alerts.
- **Admin Console (`/admin`):** Hospital onboarding & per-bed fee/commission controls, UPI UTR payment verification, stay-alert oversight, monthly settlements, and platform/policy management (`/terms`, `/privacy`, `/refund-policy`).
