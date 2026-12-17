import bcrypt from "bcryptjs";
import { PrismaClient, type HospitalType } from "@prisma/client";
import { loadDotEnv } from "./loadEnv";

loadDotEnv();

const prisma = new PrismaClient();

interface SeedHospitalSpec {
  name: string;
  type: HospitalType;
  registrationNumber: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
  bookingFee: number;
  rating: number;
  totalReviews: number;
  imageUrl?: string;
  description: string;
  beds: Record<"emergency" | "icu" | "oxygen" | "ventilator" | "general", { total: number; available: number }>;
}

const HOSPITAL_IMAGES = [
  "https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1538108149393-fbbd81895907?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1200&q=80",
];

const GWALIOR_HOSPITALS: SeedHospitalSpec[] = [
  {
    name: "Jaya Arogya (JA) Group of Hospitals",
    type: "government",
    registrationNumber: "MP-GWL-GOV-001",
    phone: "+91 751 2403400",
    address: "Kampoo Road, Lashkar",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474009",
    latitude: 26.2018,
    longitude: 78.1647,
    bookingFee: 0,
    rating: 4.3,
    totalReviews: 142,
    description: "Tertiary government teaching hospital attached to GRMC with trauma center and critical care wards.",
    beds: {
      emergency: { total: 45, available: 12 },
      icu: { total: 60, available: 9 },
      oxygen: { total: 140, available: 34 },
      ventilator: { total: 30, available: 5 },
      general: { total: 350, available: 78 },
    },
  },
  {
    name: "Birla Institute of Medical Research (BIMR)",
    type: "private",
    registrationNumber: "MP-GWL-PVT-002",
    phone: "+91 751 2405659",
    address: "Surya Mandir Road, Residency, Morar",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474005",
    latitude: 26.2314,
    longitude: 78.2156,
    bookingFee: 500,
    rating: 4.6,
    totalReviews: 218,
    description: "Multi-specialty private hospital offering 24/7 emergency trauma, cardiac ICU, and ventilator care.",
    beds: {
      emergency: { total: 24, available: 7 },
      icu: { total: 36, available: 8 },
      oxygen: { total: 65, available: 19 },
      ventilator: { total: 18, available: 4 },
      general: { total: 140, available: 32 },
    },
  },
  {
    name: "District Hospital Morar",
    type: "government",
    registrationNumber: "MP-GWL-GOV-003",
    phone: "+91 751 2368112",
    address: "Hospital Road, Morar",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474006",
    latitude: 26.2248,
    longitude: 78.2291,
    bookingFee: 0,
    rating: 4.0,
    totalReviews: 89,
    description: "Public district hospital providing free emergency triage, oxygen beds, and general inpatient care.",
    beds: {
      emergency: { total: 20, available: 6 },
      icu: { total: 16, available: 3 },
      oxygen: { total: 60, available: 18 },
      ventilator: { total: 8, available: 2 },
      general: { total: 180, available: 44 },
    },
  },
  {
    name: "Apollo Spectra Hospital Gwalior",
    type: "private",
    registrationNumber: "MP-GWL-PVT-004",
    phone: "+91 751 4041066",
    address: "Vikas Nagar, Sai Baba Mandir Road, Lashkar",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474002",
    latitude: 26.2089,
    longitude: 78.1778,
    bookingFee: 600,
    rating: 4.7,
    totalReviews: 176,
    description: "Surgical and critical care center with dedicated ICU, oxygen-supported suites, and rapid triage.",
    beds: {
      emergency: { total: 16, available: 5 },
      icu: { total: 22, available: 6 },
      oxygen: { total: 40, available: 14 },
      ventilator: { total: 12, available: 3 },
      general: { total: 75, available: 21 },
    },
  },
  {
    name: "Kamla Raja Hospital",
    type: "government",
    registrationNumber: "MP-GWL-GOV-005",
    phone: "+91 751 2403421",
    address: "J.A. Campus, Kampoo, Lashkar",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474009",
    latitude: 26.1996,
    longitude: 78.1658,
    bookingFee: 0,
    rating: 4.2,
    totalReviews: 104,
    description: "Government maternal, pediatric, and emergency hospital with high-capacity ICU and oxygen support.",
    beds: {
      emergency: { total: 28, available: 8 },
      icu: { total: 26, available: 4 },
      oxygen: { total: 90, available: 25 },
      ventilator: { total: 14, available: 3 },
      general: { total: 220, available: 52 },
    },
  },
  {
    name: "Sahara Hospital & Trauma Centre",
    type: "private",
    registrationNumber: "MP-GWL-PVT-006",
    phone: "+91 751 2436500",
    address: "Basant Vihar Colony, Lashkar",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474002",
    latitude: 26.2064,
    longitude: 78.1831,
    bookingFee: 450,
    rating: 4.4,
    totalReviews: 93,
    description: "24x7 trauma, neurosurgery, and respiratory critical care center in central Gwalior.",
    beds: {
      emergency: { total: 18, available: 4 },
      icu: { total: 20, available: 5 },
      oxygen: { total: 45, available: 11 },
      ventilator: { total: 10, available: 2 },
      general: { total: 80, available: 17 },
    },
  },
  {
    name: "Ruxmani Devi Birla Memorial Care",
    type: "private",
    registrationNumber: "MP-GWL-PVT-007",
    phone: "+91 751 2459100",
    address: "City Centre, Patel Nagar",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474011",
    latitude: 26.2121,
    longitude: 78.1945,
    bookingFee: 550,
    rating: 4.5,
    totalReviews: 121,
    description: "Modern acute-care hospital in City Centre featuring monitored ICU and ventilator beds.",
    beds: {
      emergency: { total: 14, available: 3 },
      icu: { total: 18, available: 4 },
      oxygen: { total: 35, available: 9 },
      ventilator: { total: 10, available: 3 },
      general: { total: 65, available: 16 },
    },
  },
  {
    name: "Madhav Dispensary & Civil Hospital",
    type: "government",
    registrationNumber: "MP-GWL-GOV-008",
    phone: "+91 751 2421880",
    address: "Maharaj Bada, Lashkar",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474001",
    latitude: 26.2039,
    longitude: 78.1583,
    bookingFee: 0,
    rating: 4.1,
    totalReviews: 67,
    description: "Historic public hospital near Maharaj Bada offering zero-fee inpatient and oxygen beds.",
    beds: {
      emergency: { total: 16, available: 5 },
      icu: { total: 12, available: 2 },
      oxygen: { total: 48, available: 15 },
      ventilator: { total: 6, available: 1 },
      general: { total: 130, available: 39 },
    },
  },
  {
    name: "Kalyan Memorial & KDJ Hospital",
    type: "private",
    registrationNumber: "MP-GWL-PVT-009",
    phone: "+91 751 2324455",
    address: "Shinde Ki Chhawani, Lashkar",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474001",
    latitude: 26.2127,
    longitude: 78.1632,
    bookingFee: 400,
    rating: 4.3,
    totalReviews: 78,
    description: "Multi-specialty facility with emergency medicine, cardiac monitoring, and general wards.",
    beds: {
      emergency: { total: 12, available: 4 },
      icu: { total: 16, available: 3 },
      oxygen: { total: 32, available: 8 },
      ventilator: { total: 8, available: 2 },
      general: { total: 60, available: 14 },
    },
  },
  {
    name: "ESIC Model Hospital Gwalior",
    type: "government",
    registrationNumber: "MP-GWL-GOV-010",
    phone: "+91 751 2470210",
    address: "Tansen Nagar, Padav",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474003",
    latitude: 26.2216,
    longitude: 78.1794,
    bookingFee: 0,
    rating: 4.1,
    totalReviews: 54,
    description: "Government ESIC hospital providing free emergency, oxygen, and inpatient bed facilities.",
    beds: {
      emergency: { total: 15, available: 4 },
      icu: { total: 14, available: 3 },
      oxygen: { total: 45, available: 16 },
      ventilator: { total: 6, available: 2 },
      general: { total: 110, available: 29 },
    },
  },
  {
    name: "ITM Hospital & Research Centre",
    type: "private",
    registrationNumber: "MP-GWL-PVT-011",
    phone: "+91 751 2440099",
    address: "Sithouli, Jhansi Road",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "475001",
    latitude: 26.1518,
    longitude: 78.1904,
    bookingFee: 350,
    rating: 4.4,
    totalReviews: 112,
    description: "Highway-accessible multi-specialty hospital along Jhansi Road with trauma and ICU units.",
    beds: {
      emergency: { total: 22, available: 7 },
      icu: { total: 24, available: 6 },
      oxygen: { total: 55, available: 17 },
      ventilator: { total: 12, available: 4 },
      general: { total: 120, available: 36 },
    },
  },
  {
    name: "Gwalior Mansik Arogyashala & Care Wing",
    type: "government",
    registrationNumber: "MP-GWL-GOV-012",
    phone: "+91 751 2630221",
    address: "Jail Road, Bahodapur",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474012",
    latitude: 26.2345,
    longitude: 78.1619,
    bookingFee: 0,
    rating: 4.0,
    totalReviews: 41,
    description: "Public medical campus with dedicated general, observation, and oxygen-equipped acute beds.",
    beds: {
      emergency: { total: 10, available: 3 },
      icu: { total: 8, available: 2 },
      oxygen: { total: 30, available: 11 },
      ventilator: { total: 4, available: 1 },
      general: { total: 95, available: 26 },
    },
  },
  {
    name: "BIMR City Care Clinic & ICU",
    type: "private",
    registrationNumber: "MP-GWL-PVT-013",
    phone: "+91 751 4012233",
    address: "Govindpuri, Thatipur",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474011",
    latitude: 26.2156,
    longitude: 78.2035,
    bookingFee: 500,
    rating: 4.5,
    totalReviews: 88,
    description: "High-dependency respiratory and cardiac unit serving Thatipur and University Road.",
    beds: {
      emergency: { total: 12, available: 2 },
      icu: { total: 16, available: 4 },
      oxygen: { total: 30, available: 7 },
      ventilator: { total: 8, available: 2 },
      general: { total: 50, available: 11 },
    },
  },
  {
    name: "Cancer Hospital & Research Institute (CHRI)",
    type: "private",
    registrationNumber: "MP-GWL-PVT-014",
    phone: "+91 751 2336502",
    address: "Mandre Ki Mata, Sheetla Sahai Marg",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474009",
    latitude: 26.1884,
    longitude: 78.1722,
    bookingFee: 450,
    rating: 4.6,
    totalReviews: 134,
    description: "Specialized oncology and critical care center with surgical ICU and ventilator support.",
    beds: {
      emergency: { total: 14, available: 4 },
      icu: { total: 20, available: 5 },
      oxygen: { total: 50, available: 13 },
      ventilator: { total: 10, available: 3 },
      general: { total: 110, available: 24 },
    },
  },
  {
    name: "Civil Hospital Hazira",
    type: "government",
    registrationNumber: "MP-GWL-GOV-015",
    phone: "+91 751 2480311",
    address: "Hazira Chauraha, Birla Nagar",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474003",
    latitude: 26.2389,
    longitude: 78.1812,
    bookingFee: 0,
    rating: 4.1,
    totalReviews: 63,
    description: "Government civil hospital serving northern Gwalior with 24/7 emergency and oxygen wards.",
    beds: {
      emergency: { total: 18, available: 6 },
      icu: { total: 12, available: 3 },
      oxygen: { total: 52, available: 19 },
      ventilator: { total: 6, available: 2 },
      general: { total: 140, available: 37 },
    },
  },
  {
    name: "Shri Ramkrishna Multi-Specialty Hospital",
    type: "private",
    registrationNumber: "MP-GWL-PVT-016",
    phone: "+91 751 2349900",
    address: "Gole Ka Mandir, Bhind Road",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474005",
    latitude: 26.2452,
    longitude: 78.2044,
    bookingFee: 400,
    rating: 4.3,
    totalReviews: 71,
    description: "Acute trauma and critical care hospital near Gole Ka Mandir with piped oxygen beds.",
    beds: {
      emergency: { total: 15, available: 5 },
      icu: { total: 15, available: 3 },
      oxygen: { total: 36, available: 10 },
      ventilator: { total: 7, available: 1 },
      general: { total: 70, available: 18 },
    },
  },
  {
    name: "Link Hospital & Critical Care",
    type: "private",
    registrationNumber: "MP-GWL-PVT-017",
    phone: "+91 751 4077880",
    address: "Phool Bagh, Lashkar",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474002",
    latitude: 26.2151,
    longitude: 78.1746,
    bookingFee: 500,
    rating: 4.4,
    totalReviews: 84,
    description: "Central Gwalior hospital near Phool Bagh offering rapid ICU admission and ventilator support.",
    beds: {
      emergency: { total: 14, available: 3 },
      icu: { total: 18, available: 4 },
      oxygen: { total: 34, available: 9 },
      ventilator: { total: 9, available: 2 },
      general: { total: 60, available: 15 },
    },
  },
  {
    name: "Pinto Park Community & Trauma Hospital",
    type: "government",
    registrationNumber: "MP-GWL-GOV-018",
    phone: "+91 751 2477120",
    address: "Pinto Park, Maharajpura",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "474020",
    latitude: 26.2614,
    longitude: 78.2218,
    bookingFee: 0,
    rating: 3.9,
    totalReviews: 38,
    description: "Public trauma and emergency care facility serving Maharajpura and Airport Road.",
    beds: {
      emergency: { total: 14, available: 5 },
      icu: { total: 10, available: 2 },
      oxygen: { total: 40, available: 14 },
      ventilator: { total: 4, available: 1 },
      general: { total: 90, available: 28 },
    },
  },
  // Bhind
  {
    name: "District Hospital Bhind",
    type: "government",
    registrationNumber: "MP-BHD-GOV-001",
    phone: "+91 7534 232100",
    address: "Hospital Road, Bhind",
    city: "Bhind",
    state: "Madhya Pradesh",
    pincode: "477001",
    latitude: 26.5647,
    longitude: 78.7873,
    bookingFee: 0,
    rating: 4.1,
    totalReviews: 74,
    imageUrl: "https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80",
    description: "Primary district government hospital serving Bhind with 24/7 trauma, oxygen, and ICU beds.",
    beds: {
      emergency: { total: 22, available: 7 },
      icu: { total: 18, available: 4 },
      oxygen: { total: 65, available: 20 },
      ventilator: { total: 8, available: 2 },
      general: { total: 180, available: 52 },
    },
  },
  {
    name: "Chambal Lifecare Multi-Specialty Hospital",
    type: "private",
    registrationNumber: "MP-BHD-PVT-002",
    phone: "+91 7534 240550",
    address: "Etawah Road, Housing Colony",
    city: "Bhind",
    state: "Madhya Pradesh",
    pincode: "477001",
    latitude: 26.5592,
    longitude: 78.7958,
    bookingFee: 400,
    rating: 4.4,
    totalReviews: 58,
    imageUrl: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80",
    description: "Private acute and cardiac care center in Bhind with ventilator-equipped ICU wards.",
    beds: {
      emergency: { total: 12, available: 4 },
      icu: { total: 16, available: 5 },
      oxygen: { total: 35, available: 11 },
      ventilator: { total: 8, available: 3 },
      general: { total: 60, available: 18 },
    },
  },
  // Morena
  {
    name: "District Hospital Morena",
    type: "government",
    registrationNumber: "MP-MRN-GOV-001",
    phone: "+91 7532 224108",
    address: "MS Road, Civil Lines",
    city: "Morena",
    state: "Madhya Pradesh",
    pincode: "476001",
    latitude: 26.4947,
    longitude: 77.994,
    bookingFee: 0,
    rating: 4.2,
    totalReviews: 91,
    imageUrl: "https://images.unsplash.com/photo-1538108149393-fbbd81895907?auto=format&fit=crop&w=1200&q=80",
    description: "Public district medical hub for Morena offering free emergency, oxygen, and general inpatient care.",
    beds: {
      emergency: { total: 24, available: 8 },
      icu: { total: 20, available: 5 },
      oxygen: { total: 75, available: 22 },
      ventilator: { total: 10, available: 3 },
      general: { total: 210, available: 64 },
    },
  },
  {
    name: "Shri Krishna Care & Trauma Centre",
    type: "private",
    registrationNumber: "MP-MRN-PVT-002",
    phone: "+91 7532 231800",
    address: "AB Road, Near Bus Stand",
    city: "Morena",
    state: "Madhya Pradesh",
    pincode: "476001",
    latitude: 26.5015,
    longitude: 78.0021,
    bookingFee: 450,
    rating: 4.5,
    totalReviews: 66,
    imageUrl: "https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=1200&q=80",
    description: "Highway-adjacent private trauma and critical care hospital in Morena.",
    beds: {
      emergency: { total: 14, available: 5 },
      icu: { total: 18, available: 6 },
      oxygen: { total: 40, available: 12 },
      ventilator: { total: 9, available: 2 },
      general: { total: 70, available: 21 },
    },
  },
  // Datia
  {
    name: "Government Medical College & Hospital Datia",
    type: "government",
    registrationNumber: "MP-DAT-GOV-001",
    phone: "+91 7522 234500",
    address: "NH-75, Unao Road",
    city: "Datia",
    state: "Madhya Pradesh",
    pincode: "475661",
    latitude: 25.6653,
    longitude: 78.4609,
    bookingFee: 0,
    rating: 4.3,
    totalReviews: 83,
    imageUrl: "https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&w=1200&q=80",
    description: "Tertiary government teaching hospital in Datia with multi-specialty ICU and ventilator units.",
    beds: {
      emergency: { total: 30, available: 10 },
      icu: { total: 28, available: 7 },
      oxygen: { total: 95, available: 28 },
      ventilator: { total: 14, available: 4 },
      general: { total: 260, available: 74 },
    },
  },
  {
    name: "Maa Pitambara Multi-Specialty Hospital",
    type: "private",
    registrationNumber: "MP-DAT-PVT-002",
    phone: "+91 7522 238900",
    address: "Jhansi Road, Civil Lines",
    city: "Datia",
    state: "Madhya Pradesh",
    pincode: "475661",
    latitude: 25.6721,
    longitude: 78.4542,
    bookingFee: 350,
    rating: 4.4,
    totalReviews: 49,
    imageUrl: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80",
    description: "24/7 private emergency, maternity, and ICU facility serving Datia.",
    beds: {
      emergency: { total: 10, available: 3 },
      icu: { total: 12, available: 4 },
      oxygen: { total: 30, available: 9 },
      ventilator: { total: 6, available: 2 },
      general: { total: 55, available: 16 },
    },
  },
  // Dabra
  {
    name: "Civil Hospital Dabra",
    type: "government",
    registrationNumber: "MP-DBR-GOV-001",
    phone: "+91 7524 222108",
    address: "Station Road, Dabra",
    city: "Dabra",
    state: "Madhya Pradesh",
    pincode: "475110",
    latitude: 25.8998,
    longitude: 78.3292,
    bookingFee: 0,
    rating: 4.0,
    totalReviews: 44,
    imageUrl: "https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80",
    description: "Government civil hospital in Dabra providing free emergency triage, oxygen beds, and general wards.",
    beds: {
      emergency: { total: 16, available: 5 },
      icu: { total: 10, available: 3 },
      oxygen: { total: 42, available: 14 },
      ventilator: { total: 4, available: 1 },
      general: { total: 110, available: 33 },
    },
  },
  {
    name: "Jeevan Jyoti Hospital & Critical Care",
    type: "private",
    registrationNumber: "MP-DBR-PVT-002",
    phone: "+91 7524 225400",
    address: "Jhansi Road, Thakur Baba Colony",
    city: "Dabra",
    state: "Madhya Pradesh",
    pincode: "475110",
    latitude: 25.8935,
    longitude: 78.3364,
    bookingFee: 350,
    rating: 4.3,
    totalReviews: 52,
    imageUrl: "https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=1200&q=80",
    description: "Private acute-care hospital in Dabra with emergency stabilization, ICU, and piped oxygen.",
    beds: {
      emergency: { total: 10, available: 4 },
      icu: { total: 12, available: 3 },
      oxygen: { total: 28, available: 8 },
      ventilator: { total: 5, available: 2 },
      general: { total: 50, available: 15 },
    },
  },
  // Jhansi
  {
    name: "Maharani Laxmi Bai Medical College & Hospital Jhansi",
    type: "government",
    registrationNumber: "UP-JHS-GOV-001",
    phone: "+91 510 2320055",
    address: "Kanpur Road, Medical College Campus",
    city: "Jhansi",
    state: "Uttar Pradesh",
    pincode: "284128",
    latitude: 25.4484,
    longitude: 78.6041,
    bookingFee: 0,
    rating: 4.3,
    totalReviews: 124,
    imageUrl: "https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80",
    description: "Major Bundelkhand government tertiary referral hospital with 24/7 trauma emergency, ICU, and ventilator support.",
    beds: {
      emergency: { total: 40, available: 11 },
      icu: { total: 45, available: 8 },
      oxygen: { total: 120, available: 30 },
      ventilator: { total: 24, available: 5 },
      general: { total: 320, available: 82 },
    },
  },
  {
    name: "Lifeline Hospital & Heart Institute Jhansi",
    type: "private",
    registrationNumber: "UP-JHS-PVT-002",
    phone: "+91 510 2445500",
    address: "Civil Lines, Near Elite Chauraha",
    city: "Jhansi",
    state: "Uttar Pradesh",
    pincode: "284001",
    latitude: 25.4392,
    longitude: 78.5754,
    bookingFee: 500,
    rating: 4.6,
    totalReviews: 88,
    imageUrl: "https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1200&q=80",
    description: "Multi-specialty private cardiac, ICU, and trauma care center in central Jhansi.",
    beds: {
      emergency: { total: 18, available: 6 },
      icu: { total: 24, available: 7 },
      oxygen: { total: 50, available: 15 },
      ventilator: { total: 12, available: 4 },
      general: { total: 90, available: 26 },
    },
  },
];

async function linkDevHospitalUser(params: {
  hospitalId: string;
  hospitalName: string;
  emailEnvKey: string;
  passwordEnvKey: string;
  label: string;
}) {
  const email = process.env[params.emailEnvKey]?.trim().toLowerCase();
  const password = process.env[params.passwordEnvKey];

  if (!email || !password) {
    console.log(
      `Skipping dev hospital login #${params.label}: set ${params.emailEnvKey} and ${params.passwordEnvKey} in .env to create it.`
    );
    return;
  }

  if (password.length < 8) {
    console.error(
      `Error: ${params.passwordEnvKey} must be at least 8 characters.`
    );
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name: `${params.hospitalName} Desk`,
      passwordHash,
      role: "hospital",
      isActive: true,
    },
    create: {
      name: `${params.hospitalName} Desk`,
      email,
      passwordHash,
      role: "hospital",
      isActive: true,
    },
    select: { id: true, email: true },
  });

  // Clear any prior hospital linked to this user so the 1:1 user_id constraint stays clean.
  await prisma.hospital.updateMany({
    where: {
      userId: user.id,
      id: { not: params.hospitalId },
    },
    data: { userId: null },
  });

  await prisma.hospital.update({
    where: { id: params.hospitalId },
    data: {
      userId: user.id,
      isVerified: true,
      isActive: true,
    },
  });

  console.log(
    `Linked hospital login #${params.label}: ${user.email} -> ${params.hospitalName}`
  );
}

async function main() {
  const bedTypes = await prisma.bedType.findMany({
    select: { id: true, slug: true },
  });
  const bedTypeBySlug = new Map(bedTypes.map((bt) => [bt.slug, bt.id]));

  const requiredSlugs = [
    "emergency",
    "icu",
    "oxygen",
    "ventilator",
    "general",
  ] as const;

  for (const slug of requiredSlugs) {
    if (!bedTypeBySlug.has(slug)) {
      throw new Error(
        `Missing bed_types row for "${slug}". Ensure lifegrid_schema.sql has been executed.`
      );
    }
  }

  const seededHospitalIds: Array<{ id: string; name: string }> = [];

  for (const [idx, spec] of GWALIOR_HOSPITALS.entries()) {
    const resolvedImageUrl =
      spec.imageUrl ?? HOSPITAL_IMAGES[idx % HOSPITAL_IMAGES.length];

    const existing = await prisma.hospital.findFirst({
      where: {
        name: spec.name,
        city: spec.city,
      },
      select: { id: true, imageUrl: true },
    });

    const hospital = existing
      ? await prisma.hospital.update({
          where: { id: existing.id },
          data: {
            type: spec.type,
            registrationNumber: spec.registrationNumber,
            phone: spec.phone,
            address: spec.address,
            state: spec.state,
            pincode: spec.pincode,
            latitude: spec.latitude,
            longitude: spec.longitude,
            bookingFee: spec.bookingFee,
            rating: spec.rating,
            totalReviews: spec.totalReviews,
            ...(existing.imageUrl ? {} : { imageUrl: resolvedImageUrl }),
            description: spec.description,
            isVerified: true,
            isActive: true,
          },
          select: { id: true, name: true },
        })
      : await prisma.hospital.create({
          data: {
            name: spec.name,
            type: spec.type,
            registrationNumber: spec.registrationNumber,
            phone: spec.phone,
            address: spec.address,
            city: spec.city,
            state: spec.state,
            pincode: spec.pincode,
            latitude: spec.latitude,
            longitude: spec.longitude,
            bookingFee: spec.bookingFee,
            rating: spec.rating,
            totalReviews: spec.totalReviews,
            imageUrl: resolvedImageUrl,
            description: spec.description,
            isVerified: true,
            isActive: true,
          },
          select: { id: true, name: true },
        });

    seededHospitalIds.push(hospital);

    for (const slug of requiredSlugs) {
      const bedTypeId = bedTypeBySlug.get(slug)!;
      const counts = spec.beds[slug];

      await prisma.hospitalBed.upsert({
        where: {
          hospitalId_bedTypeId: {
            hospitalId: hospital.id,
            bedTypeId,
          },
        },
        update: {},
        create: {
          hospitalId: hospital.id,
          bedTypeId,
          totalBeds: counts.total,
          availableBeds: counts.available,
        },
      });
    }
  }

  console.log(
    `Seeded ${seededHospitalIds.length} verified hospitals across Gwalior, Bhind, Morena, Datia, Dabra & Jhansi with 5 bed types each.`
  );

  // Link 2 dev hospital operator accounts (Hospital #1 = Government, Hospital #2 = Private)
  const firstHospital = seededHospitalIds[0];
  const secondHospital = seededHospitalIds[1];

  if (firstHospital) {
    await linkDevHospitalUser({
      hospitalId: firstHospital.id,
      hospitalName: firstHospital.name,
      emailEnvKey: "SEED_HOSPITAL_EMAIL_1",
      passwordEnvKey: "SEED_HOSPITAL_PASSWORD_1",
      label: "1",
    });
  }

  if (secondHospital) {
    await linkDevHospitalUser({
      hospitalId: secondHospital.id,
      hospitalName: secondHospital.name,
      emailEnvKey: "SEED_HOSPITAL_EMAIL_2",
      passwordEnvKey: "SEED_HOSPITAL_PASSWORD_2",
      label: "2",
    });
  }
}

main()
  .catch((err) => {
    console.error("seed-hospitals failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
