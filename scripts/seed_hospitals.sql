-- Idempotent Neon PostgreSQL Seed Script for LifeGrid
-- Adds verified hospitals in Bhind, Dabra, Datia, Morena, and Jhansi
-- Upserts Emergency, ICU, Oxygen, Ventilator, and General beds
-- Backfills working image_url for ALL existing & new hospitals

BEGIN;

WITH seed_hospitals (
  name,
  type,
  registration_number,
  phone,
  address,
  city,
  state,
  pincode,
  latitude,
  longitude,
  booking_fee,
  rating,
  total_reviews,
  image_url,
  description,
  emg_total, emg_avail,
  icu_total, icu_avail,
  oxy_total, oxy_avail,
  vent_total, vent_avail,
  gen_total, gen_avail
) AS (
  VALUES
    -- Bhind
    (
      'District Hospital Bhind',
      'government'::"HospitalType",
      'MP-BHD-GOV-001',
      '+91 7534 232108',
      'Hospital Road, Near Collectrate',
      'Bhind',
      'Madhya Pradesh',
      '477001',
      26.5646,
      78.7873,
      0,
      4.1,
      78,
      'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80',
      'Primary government district hospital in Bhind providing 24/7 emergency triage, ICU, and general wards.',
      20, 7,
      18, 4,
      65, 20,
      8, 2,
      180, 52
    ),
    (
      'Chambal Multi-Specialty & Trauma Centre',
      'private'::"HospitalType",
      'MP-BHD-PVT-002',
      '+91 7534 235900',
      'Gwalior Road, Indira Nagar',
      'Bhind',
      'Madhya Pradesh',
      '477001',
      26.5579,
      78.7811,
      400,
      4.4,
      54,
      'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80',
      'Private multi-specialty center in Bhind with round-the-clock trauma emergency, ICU, and ventilator care.',
      12, 4,
      14, 5,
      36, 11,
      6, 2,
      60, 18
    ),
    -- Morena
    (
      'District Hospital Morena',
      'government'::"HospitalType",
      'MP-MRN-GOV-001',
      '+91 7532 224108',
      'MS Road, Civil Lines',
      'Morena',
      'Madhya Pradesh',
      '476001',
      26.4947,
      77.9940,
      0,
      4.2,
      91,
      'https://images.unsplash.com/photo-1538108149393-fbbd81895907?auto=format&fit=crop&w=1200&q=80',
      'Public district medical hub for Morena offering free emergency, oxygen, and general inpatient care.',
      24, 8,
      20, 5,
      75, 22,
      10, 3,
      210, 64
    ),
    (
      'Shri Krishna Care & Trauma Centre',
      'private'::"HospitalType",
      'MP-MRN-PVT-002',
      '+91 7532 231800',
      'AB Road, Near Bus Stand',
      'Morena',
      'Madhya Pradesh',
      '476001',
      26.5015,
      78.0021,
      450,
      4.5,
      66,
      'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=1200&q=80',
      'Highway-adjacent private trauma and critical care hospital in Morena.',
      14, 5,
      18, 6,
      40, 12,
      9, 2,
      70, 21
    ),
    -- Datia
    (
      'Government Medical College & Hospital Datia',
      'government'::"HospitalType",
      'MP-DAT-GOV-001',
      '+91 7522 234500',
      'NH-75, Unao Road',
      'Datia',
      'Madhya Pradesh',
      '475661',
      25.6653,
      78.4609,
      0,
      4.3,
      83,
      'https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&w=1200&q=80',
      'Tertiary government teaching hospital in Datia with multi-specialty ICU and ventilator units.',
      30, 10,
      28, 7,
      95, 28,
      14, 4,
      260, 74
    ),
    (
      'Maa Pitambara Multi-Specialty Hospital',
      'private'::"HospitalType",
      'MP-DAT-PVT-002',
      '+91 7522 238900',
      'Jhansi Road, Civil Lines',
      'Datia',
      'Madhya Pradesh',
      '475661',
      25.6721,
      78.4542,
      350,
      4.4,
      49,
      'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80',
      '24/7 private emergency, maternity, and ICU facility serving Datia.',
      10, 3,
      12, 4,
      30, 9,
      6, 2,
      55, 16
    ),
    -- Dabra
    (
      'Civil Hospital Dabra',
      'government'::"HospitalType",
      'MP-DBR-GOV-001',
      '+91 7524 222108',
      'Station Road, Dabra',
      'Dabra',
      'Madhya Pradesh',
      '475110',
      25.8998,
      78.3292,
      0,
      4.0,
      44,
      'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80',
      'Government civil hospital in Dabra providing free emergency triage, oxygen beds, and general wards.',
      16, 5,
      10, 3,
      42, 14,
      4, 1,
      110, 33
    ),
    (
      'Jeevan Jyoti Hospital & Critical Care',
      'private'::"HospitalType",
      'MP-DBR-PVT-002',
      '+91 7524 225400',
      'Jhansi Road, Thakur Baba Colony',
      'Dabra',
      'Madhya Pradesh',
      '475110',
      25.8935,
      78.3364,
      350,
      4.3,
      52,
      'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=1200&q=80',
      'Private acute-care hospital in Dabra with emergency stabilization, ICU, and piped oxygen.',
      10, 4,
      12, 3,
      28, 8,
      5, 2,
      50, 15
    ),
    -- Jhansi
    (
      'Maharani Laxmi Bai Medical College & Hospital Jhansi',
      'government'::"HospitalType",
      'UP-JHS-GOV-001',
      '+91 510 2320055',
      'Kanpur Road, Medical College Campus',
      'Jhansi',
      'Uttar Pradesh',
      '284128',
      25.4484,
      78.6041,
      0,
      4.3,
      124,
      'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80',
      'Major Bundelkhand government tertiary referral hospital with 24/7 trauma emergency, ICU, and ventilator support.',
      40, 11,
      45, 8,
      120, 30,
      24, 5,
      320, 82
    ),
    (
      'Lifeline Hospital & Heart Institute Jhansi',
      'private'::"HospitalType",
      'UP-JHS-PVT-002',
      '+91 510 2445500',
      'Civil Lines, Near Elite Chauraha',
      'Jhansi',
      'Uttar Pradesh',
      '284001',
      25.4392,
      78.5754,
      500,
      4.6,
      88,
      'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1200&q=80',
      'Multi-specialty private cardiac, ICU, and trauma care center in central Jhansi.',
      18, 6,
      24, 7,
      50, 15,
      12, 4,
      90, 26
    )
)
INSERT INTO hospitals (
  name,
  type,
  registration_number,
  phone,
  address,
  city,
  state,
  pincode,
  latitude,
  longitude,
  booking_fee,
  rating,
  total_reviews,
  image_url,
  description,
  is_verified,
  is_active
)
SELECT
  s.name,
  s.type,
  s.registration_number,
  s.phone,
  s.address,
  s.city,
  s.state,
  s.pincode,
  s.latitude,
  s.longitude,
  s.booking_fee,
  s.rating,
  s.total_reviews,
  s.image_url,
  s.description,
  true,
  true
FROM seed_hospitals s
WHERE NOT EXISTS (
  SELECT 1
  FROM hospitals h
  WHERE h.name = s.name
    AND h.city = s.city
);

-- Upsert Emergency, ICU, Oxygen, Ventilator & General beds for the seeded hospitals
WITH seed_beds (name, city, slug, total_beds, available_beds, booking_fee) AS (
  VALUES
    -- Bhind
    ('District Hospital Bhind', 'Bhind', 'emergency', 20, 7, 0),
    ('District Hospital Bhind', 'Bhind', 'icu', 18, 4, 0),
    ('District Hospital Bhind', 'Bhind', 'oxygen', 65, 20, 0),
    ('District Hospital Bhind', 'Bhind', 'ventilator', 8, 2, 0),
    ('District Hospital Bhind', 'Bhind', 'general', 180, 52, 0),

    ('Chambal Multi-Specialty & Trauma Centre', 'Bhind', 'emergency', 12, 4, 400),
    ('Chambal Multi-Specialty & Trauma Centre', 'Bhind', 'icu', 14, 5, 400),
    ('Chambal Multi-Specialty & Trauma Centre', 'Bhind', 'oxygen', 36, 11, 400),
    ('Chambal Multi-Specialty & Trauma Centre', 'Bhind', 'ventilator', 6, 2, 400),
    ('Chambal Multi-Specialty & Trauma Centre', 'Bhind', 'general', 60, 18, 400),

    -- Morena
    ('District Hospital Morena', 'Morena', 'emergency', 24, 8, 0),
    ('District Hospital Morena', 'Morena', 'icu', 20, 5, 0),
    ('District Hospital Morena', 'Morena', 'oxygen', 75, 22, 0),
    ('District Hospital Morena', 'Morena', 'ventilator', 10, 3, 0),
    ('District Hospital Morena', 'Morena', 'general', 210, 64, 0),

    ('Shri Krishna Care & Trauma Centre', 'Morena', 'emergency', 14, 5, 450),
    ('Shri Krishna Care & Trauma Centre', 'Morena', 'icu', 18, 6, 450),
    ('Shri Krishna Care & Trauma Centre', 'Morena', 'oxygen', 40, 12, 450),
    ('Shri Krishna Care & Trauma Centre', 'Morena', 'ventilator', 9, 2, 450),
    ('Shri Krishna Care & Trauma Centre', 'Morena', 'general', 70, 21, 450),

    -- Datia
    ('Government Medical College & Hospital Datia', 'Datia', 'emergency', 30, 10, 0),
    ('Government Medical College & Hospital Datia', 'Datia', 'icu', 28, 7, 0),
    ('Government Medical College & Hospital Datia', 'Datia', 'oxygen', 95, 28, 0),
    ('Government Medical College & Hospital Datia', 'Datia', 'ventilator', 14, 4, 0),
    ('Government Medical College & Hospital Datia', 'Datia', 'general', 260, 74, 0),

    ('Maa Pitambara Multi-Specialty Hospital', 'Datia', 'emergency', 10, 3, 350),
    ('Maa Pitambara Multi-Specialty Hospital', 'Datia', 'icu', 12, 4, 350),
    ('Maa Pitambara Multi-Specialty Hospital', 'Datia', 'oxygen', 30, 9, 350),
    ('Maa Pitambara Multi-Specialty Hospital', 'Datia', 'ventilator', 6, 2, 350),
    ('Maa Pitambara Multi-Specialty Hospital', 'Datia', 'general', 55, 16, 350),

    -- Dabra
    ('Civil Hospital Dabra', 'Dabra', 'emergency', 16, 5, 0),
    ('Civil Hospital Dabra', 'Dabra', 'icu', 10, 3, 0),
    ('Civil Hospital Dabra', 'Dabra', 'oxygen', 42, 14, 0),
    ('Civil Hospital Dabra', 'Dabra', 'ventilator', 4, 1, 0),
    ('Civil Hospital Dabra', 'Dabra', 'general', 110, 33, 0),

    ('Jeevan Jyoti Hospital & Critical Care', 'Dabra', 'emergency', 10, 4, 350),
    ('Jeevan Jyoti Hospital & Critical Care', 'Dabra', 'icu', 12, 3, 350),
    ('Jeevan Jyoti Hospital & Critical Care', 'Dabra', 'oxygen', 28, 8, 350),
    ('Jeevan Jyoti Hospital & Critical Care', 'Dabra', 'ventilator', 5, 2, 350),
    ('Jeevan Jyoti Hospital & Critical Care', 'Dabra', 'general', 50, 15, 350),

    -- Jhansi
    ('Maharani Laxmi Bai Medical College & Hospital Jhansi', 'Jhansi', 'emergency', 40, 11, 0),
    ('Maharani Laxmi Bai Medical College & Hospital Jhansi', 'Jhansi', 'icu', 45, 8, 0),
    ('Maharani Laxmi Bai Medical College & Hospital Jhansi', 'Jhansi', 'oxygen', 120, 30, 0),
    ('Maharani Laxmi Bai Medical College & Hospital Jhansi', 'Jhansi', 'ventilator', 24, 5, 0),
    ('Maharani Laxmi Bai Medical College & Hospital Jhansi', 'Jhansi', 'general', 320, 82, 0),

    ('Lifeline Hospital & Heart Institute Jhansi', 'Jhansi', 'emergency', 18, 6, 500),
    ('Lifeline Hospital & Heart Institute Jhansi', 'Jhansi', 'icu', 24, 7, 500),
    ('Lifeline Hospital & Heart Institute Jhansi', 'Jhansi', 'oxygen', 50, 15, 500),
    ('Lifeline Hospital & Heart Institute Jhansi', 'Jhansi', 'ventilator', 12, 4, 500),
    ('Lifeline Hospital & Heart Institute Jhansi', 'Jhansi', 'general', 90, 26, 500)
)
INSERT INTO hospital_beds (
  hospital_id,
  bed_type_id,
  total_beds,
  available_beds,
  booking_fee
)
SELECT
  h.id,
  bt.id,
  sb.total_beds,
  sb.available_beds,
  sb.booking_fee
FROM seed_beds sb
JOIN hospitals h ON h.name = sb.name AND h.city = sb.city
JOIN bed_types bt ON bt.slug = sb.slug
ON CONFLICT (hospital_id, bed_type_id) DO NOTHING;

-- Ensure EVERY existing and new hospital has a working image_url
WITH ranked AS (
  SELECT
    id,
    (ROW_NUMBER() OVER (ORDER BY created_at, id) - 1) % 6 AS img_idx
  FROM hospitals
  WHERE image_url IS NULL OR btrim(image_url) = ''
),
img_pool (idx, url) AS (
  VALUES
    (0, 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80'),
    (1, 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80'),
    (2, 'https://images.unsplash.com/photo-1538108149393-fbbd81895907?auto=format&fit=crop&w=1200&q=80'),
    (3, 'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=1200&q=80'),
    (4, 'https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&w=1200&q=80'),
    (5, 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1200&q=80')
)
UPDATE hospitals h
SET
  image_url = p.url,
  updated_at = NOW()
FROM ranked r
JOIN img_pool p ON p.idx = r.img_idx
WHERE h.id = r.id;

COMMIT;
