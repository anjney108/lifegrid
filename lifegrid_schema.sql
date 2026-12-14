-- ============================================================================
-- LifeGrid: Real-Time Hospital Bed Availability System
-- PostgreSQL Schema (Compatible with Neon & Supabase)
-- ============================================================================

-- 1. ENUMS
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('patient', 'hospital', 'admin');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'hospital_type') THEN
    CREATE TYPE hospital_type AS ENUM ('government', 'private');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'booking_status') THEN
    CREATE TYPE booking_status AS ENUM ('pending', 'accepted', 'rejected', 'cancelled', 'completed');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_status') THEN
    CREATE TYPE payment_status AS ENUM ('created', 'paid', 'failed', 'refunded');
  END IF;
END $$;

-- 2. TABLES

-- Users (patients, hospital operators, admins)
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  phone         VARCHAR(20),
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL DEFAULT 'patient',
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Hospitals
CREATE TABLE IF NOT EXISTS hospitals (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  name                VARCHAR(200) NOT NULL,
  type                hospital_type NOT NULL,
  registration_number VARCHAR(100),
  email               VARCHAR(255),
  phone               VARCHAR(20) NOT NULL,
  address             TEXT NOT NULL,
  city                VARCHAR(100) NOT NULL,
  state               VARCHAR(100) NOT NULL DEFAULT 'Madhya Pradesh',
  pincode             VARCHAR(12),
  latitude            DECIMAL(9, 6) NOT NULL,
  longitude           DECIMAL(9, 6) NOT NULL,
  booking_fee         INTEGER NOT NULL DEFAULT 0 CHECK (booking_fee >= 0),
  rating              DECIMAL(3, 2) NOT NULL DEFAULT 0.00,
  total_reviews       INTEGER NOT NULL DEFAULT 0 CHECK (total_reviews >= 0),
  image_url           TEXT,
  description         TEXT,
  is_verified         BOOLEAN NOT NULL DEFAULT false,
  is_active           BOOLEAN NOT NULL DEFAULT true,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bed Types (canonical 5 categories)
CREATE TABLE IF NOT EXISTS bed_types (
  id            SERIAL PRIMARY KEY,
  slug          VARCHAR(40) NOT NULL UNIQUE,
  name          VARCHAR(60) NOT NULL UNIQUE,
  description   TEXT,
  display_order SMALLINT NOT NULL DEFAULT 0
);

INSERT INTO bed_types (slug, name, description, display_order) VALUES
  ('emergency',  'Emergency',  'Immediate trauma and emergency triage beds', 1),
  ('icu',        'ICU',        'Intensive Care Unit beds with continuous monitoring', 2),
  ('oxygen',     'Oxygen',     'Beds equipped with piped or cylinder oxygen supply', 3),
  ('ventilator', 'Ventilator', 'Critical care beds with mechanical ventilation support', 4),
  ('general',    'General',    'Standard inpatient ward beds', 5)
ON CONFLICT (slug) DO NOTHING;

-- Hospital Beds (live inventory per hospital & bed type)
CREATE TABLE IF NOT EXISTS hospital_beds (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_id    UUID NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  bed_type_id    INTEGER NOT NULL REFERENCES bed_types(id) ON DELETE RESTRICT,
  total_beds     INTEGER NOT NULL DEFAULT 0 CHECK (total_beds >= 0),
  available_beds INTEGER NOT NULL DEFAULT 0 CHECK (available_beds >= 0 AND available_beds <= total_beds),
  updated_by     UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (hospital_id, bed_type_id)
);

-- Bed Update Logs (populated automatically by trg_bed_change)
CREATE TABLE IF NOT EXISTS bed_update_logs (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_bed_id    UUID NOT NULL REFERENCES hospital_beds(id) ON DELETE CASCADE,
  hospital_id        UUID NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  bed_type_id        INTEGER NOT NULL REFERENCES bed_types(id) ON DELETE RESTRICT,
  previous_total     INTEGER NOT NULL,
  new_total          INTEGER NOT NULL,
  previous_available INTEGER NOT NULL,
  new_available      INTEGER NOT NULL,
  updated_by         UUID REFERENCES users(id) ON DELETE SET NULL,
  changed_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bookings (patient & guest emergency requests)
CREATE TABLE IF NOT EXISTS bookings (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  hospital_id      UUID NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  bed_type_id      INTEGER NOT NULL REFERENCES bed_types(id) ON DELETE RESTRICT,
  patient_name     VARCHAR(120) NOT NULL,
  patient_phone    VARCHAR(20) NOT NULL,
  notes            TEXT,
  is_emergency     BOOLEAN NOT NULL DEFAULT false,
  patient_lat      DECIMAL(9, 6),
  patient_lng      DECIMAL(9, 6),
  status           booking_status NOT NULL DEFAULT 'pending',
  rejection_reason TEXT,
  bed_deducted     BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Payments (Razorpay orders & verification for private hospital bookings)
CREATE TABLE IF NOT EXISTS payments (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id          UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  patient_id          UUID REFERENCES users(id) ON DELETE SET NULL,
  hospital_id         UUID NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  razorpay_order_id   VARCHAR(100) NOT NULL UNIQUE,
  razorpay_payment_id VARCHAR(100) UNIQUE,
  razorpay_signature  TEXT,
  amount_paise        INTEGER NOT NULL CHECK (amount_paise > 0),
  currency            VARCHAR(10) NOT NULL DEFAULT 'INR',
  status              payment_status NOT NULL DEFAULT 'created',
  paid_at             TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Reviews (one review per patient per hospital)
CREATE TABLE IF NOT EXISTS reviews (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hospital_id UUID NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  booking_id  UUID REFERENCES bookings(id) ON DELETE SET NULL,
  rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, hospital_id)
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  title      VARCHAR(160) NOT NULL,
  message    TEXT NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Contact Messages
CREATE TABLE IF NOT EXISTS contact_messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(120) NOT NULL,
  email       VARCHAR(255) NOT NULL,
  phone       VARCHAR(20),
  subject     VARCHAR(200),
  message     TEXT NOT NULL,
  is_resolved BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. INDEXES
CREATE INDEX IF NOT EXISTS idx_hospitals_city_status
  ON hospitals (LOWER(city), is_verified, is_active);

CREATE INDEX IF NOT EXISTS idx_hospital_beds_hospital
  ON hospital_beds (hospital_id, bed_type_id);

CREATE INDEX IF NOT EXISTS idx_bed_update_logs_hospital
  ON bed_update_logs (hospital_id, changed_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_patient
  ON bookings (patient_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_hospital
  ON bookings (hospital_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payments_hospital_status
  ON payments (hospital_id, status);

CREATE INDEX IF NOT EXISTS idx_reviews_hospital
  ON reviews (hospital_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON notifications (user_id, is_read, created_at DESC);

-- 4. TRIGGERS & FUNCTIONS

-- Generic updated_at stamper
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_hospitals_updated_at ON hospitals;
CREATE TRIGGER trg_hospitals_updated_at
  BEFORE UPDATE ON hospitals
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON bookings;
CREATE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_payments_updated_at ON payments;
CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_hospital_beds_updated_at ON hospital_beds;
CREATE TRIGGER trg_hospital_beds_updated_at
  BEFORE INSERT OR UPDATE ON hospital_beds
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- Auto-log bed changes into bed_update_logs (fires after INSERT or UPDATE)
CREATE OR REPLACE FUNCTION fn_log_bed_change()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO bed_update_logs (
      hospital_bed_id,
      hospital_id,
      bed_type_id,
      previous_total,
      new_total,
      previous_available,
      new_available,
      updated_by
    ) VALUES (
      NEW.id,
      NEW.hospital_id,
      NEW.bed_type_id,
      0,
      NEW.total_beds,
      0,
      NEW.available_beds,
      NEW.updated_by
    );
  ELSIF TG_OP = 'UPDATE' AND (
    OLD.total_beds IS DISTINCT FROM NEW.total_beds OR
    OLD.available_beds IS DISTINCT FROM NEW.available_beds
  ) THEN
    INSERT INTO bed_update_logs (
      hospital_bed_id,
      hospital_id,
      bed_type_id,
      previous_total,
      new_total,
      previous_available,
      new_available,
      updated_by
    ) VALUES (
      NEW.id,
      NEW.hospital_id,
      NEW.bed_type_id,
      OLD.total_beds,
      NEW.total_beds,
      OLD.available_beds,
      NEW.available_beds,
      NEW.updated_by
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_bed_change ON hospital_beds;
CREATE TRIGGER trg_bed_change
  AFTER INSERT OR UPDATE ON hospital_beds
  FOR EACH ROW EXECUTE FUNCTION fn_log_bed_change();

-- Keep hospitals.rating and hospitals.total_reviews synced from reviews
CREATE OR REPLACE FUNCTION fn_sync_hospital_rating()
RETURNS TRIGGER AS $$
DECLARE
  target_hospital_id UUID;
BEGIN
  target_hospital_id := COALESCE(NEW.hospital_id, OLD.hospital_id);

  UPDATE hospitals
  SET
    rating = COALESCE((
      SELECT ROUND(AVG(rating)::numeric, 2)
      FROM reviews
      WHERE hospital_id = target_hospital_id
    ), 0.00),
    total_reviews = (
      SELECT COUNT(*)::integer
      FROM reviews
      WHERE hospital_id = target_hospital_id
    )
  WHERE id = target_hospital_id;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_reviews_sync_rating ON reviews;
CREATE TRIGGER trg_reviews_sync_rating
  AFTER INSERT OR UPDATE OR DELETE ON reviews
  FOR EACH ROW EXECUTE FUNCTION fn_sync_hospital_rating();

-- 5. VIEW: v_hospital_beds
CREATE OR REPLACE VIEW v_hospital_beds AS
SELECT
  h.id AS hospital_id,
  h.name AS hospital_name,
  h.type AS hospital_type,
  h.city,
  h.state,
  h.address,
  h.phone,
  h.latitude,
  h.longitude,
  h.booking_fee,
  h.rating,
  h.total_reviews,
  h.image_url,
  h.is_verified,
  h.is_active,
  bt.id AS bed_type_id,
  bt.slug AS bed_type_slug,
  bt.name AS bed_type_name,
  bt.display_order,
  hb.id AS hospital_bed_id,
  hb.total_beds,
  hb.available_beds,
  hb.updated_at AS bed_updated_at
FROM hospitals h
JOIN hospital_beds hb ON hb.hospital_id = h.id
JOIN bed_types bt ON bt.id = hb.bed_type_id;

-- 6. FUNCTION: nearby_hospitals(lat, lng, radius_km)
CREATE OR REPLACE FUNCTION nearby_hospitals(
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  radius_km DOUBLE PRECISION DEFAULT 25
)
RETURNS TABLE (
  id UUID,
  name VARCHAR(200),
  type hospital_type,
  phone VARCHAR(20),
  address TEXT,
  city VARCHAR(100),
  state VARCHAR(100),
  pincode VARCHAR(12),
  latitude DECIMAL(9, 6),
  longitude DECIMAL(9, 6),
  booking_fee INTEGER,
  rating DECIMAL(3, 2),
  total_reviews INTEGER,
  image_url TEXT,
  description TEXT,
  is_verified BOOLEAN,
  is_active BOOLEAN,
  distance_km DOUBLE PRECISION
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    h.id,
    h.name,
    h.type,
    h.phone,
    h.address,
    h.city,
    h.state,
    h.pincode,
    h.latitude,
    h.longitude,
    h.booking_fee,
    h.rating,
    h.total_reviews,
    h.image_url,
    h.description,
    h.is_verified,
    h.is_active,
    (
      6371.0 * acos(
        LEAST(
          1.0,
          GREATEST(
            -1.0,
            cos(radians(lat)) * cos(radians(h.latitude::double precision)) *
            cos(radians(h.longitude::double precision) - radians(lng)) +
            sin(radians(lat)) * sin(radians(h.latitude::double precision))
          )
        )
      )
    ) AS distance_km
  FROM hospitals h
  WHERE h.is_verified = true
    AND h.is_active = true
    AND (
      6371.0 * acos(
        LEAST(
          1.0,
          GREATEST(
            -1.0,
            cos(radians(lat)) * cos(radians(h.latitude::double precision)) *
            cos(radians(h.longitude::double precision) - radians(lng)) +
            sin(radians(lat)) * sin(radians(h.latitude::double precision))
          )
        )
      )
    ) <= radius_km
  ORDER BY distance_km ASC;
END;
$$ LANGUAGE plpgsql STABLE;
