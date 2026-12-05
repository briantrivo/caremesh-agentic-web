export const CLINIC_INFO = {
  name: "CareMesh Community Clinic",
  address: "420 Harborview Health Way, Suite 200",
  hours: "Mon-Sat 07:30 - 19:00 | Walk-in Urgent Care daily",
  phone: "(555) 014-8820",
  emergencyNotice: "Call 911 or visit the nearest Emergency Department for life-threatening symptoms.",
};

export const CLINIC_PROVIDERS = [
  {
    id: "dr-maya-patel",
    name: "Dr. Maya Patel, MD",
    specialty: "Primary Care",
    languages: ["English", "Vietnamese", "Hindi"],
    stepFree: true,
    telehealth: true,
    selfPayUsd: 95,
    openSlots: ["2026-12-10 10:00", "2026-12-10 14:30", "2026-12-11 09:00"],
  },
  {
    id: "dr-linh-nguyen",
    name: "Dr. Linh Nguyen, MD",
    specialty: "Pediatrics",
    languages: ["English", "Vietnamese"],
    stepFree: true,
    telehealth: true,
    selfPayUsd: 110,
    openSlots: ["2026-12-10 11:00", "2026-12-11 10:30", "2026-12-12 15:00"],
  },
  {
    id: "dr-marcus-vance",
    name: "Dr. Marcus Vance, MD",
    specialty: "Cardiology",
    languages: ["English", "Spanish"],
    stepFree: true,
    telehealth: false,
    selfPayUsd: 145,
    openSlots: ["2026-12-10 13:00", "2026-12-12 09:30"],
  },
  {
    id: "dr-sofia-chen",
    name: "Dr. Sofia Chen, PA-C",
    specialty: "Urgent Care",
    languages: ["English", "Mandarin"],
    stepFree: true,
    telehealth: true,
    selfPayUsd: 125,
    openSlots: ["2026-12-10 08:30", "2026-12-10 16:00", "2026-12-11 11:30"],
  },
  {
    id: "dr-david-okafor",
    name: "Dr. David Okafor, MD",
    specialty: "Dermatology",
    languages: ["English", "French"],
    stepFree: false,
    telehealth: true,
    selfPayUsd: 140,
    openSlots: ["2026-12-11 14:00", "2026-12-12 11:00"],
  },
  {
    id: "dr-hannah-kim",
    name: "Dr. Hannah Kim, NP",
    specialty: "Preventive Health",
    languages: ["English", "Korean"],
    stepFree: true,
    telehealth: true,
    selfPayUsd: 100,
    openSlots: ["2026-12-10 15:00", "2026-12-11 13:30"],
  },
];

export const VISIT_TYPES = [
  { id: "primary-care-checkup", label: "Primary Care Checkup", baseSelfPayUsd: 95, insuredCopayUsd: 25, facilityFeeUsd: 15 },
  { id: "pediatric-consult", label: "Pediatric Consult", baseSelfPayUsd: 110, insuredCopayUsd: 25, facilityFeeUsd: 15 },
  { id: "urgent-same-day", label: "Urgent Same-Day Care", baseSelfPayUsd: 125, insuredCopayUsd: 40, facilityFeeUsd: 25 },
  { id: "cardiology-eval", label: "Cardiology Evaluation", baseSelfPayUsd: 145, insuredCopayUsd: 45, facilityFeeUsd: 30 },
  { id: "dermatology-screen", label: "Dermatology Screen", baseSelfPayUsd: 140, insuredCopayUsd: 40, facilityFeeUsd: 20 },
  { id: "preventive-annual", label: "Preventive Annual Exam", baseSelfPayUsd: 100, insuredCopayUsd: 0, facilityFeeUsd: 0 },
];

export const SLIDING_SCALE_TIERS = [
  { id: "standard_self_pay", label: "Uninsured Standard Self-Pay (0% discount)", discountPct: 0, minFloorUsd: 0 },
  { id: "tier_a_200fpl", label: "Sliding Scale Tier A (<=200% FPL, 35% off)", discountPct: 35, minFloorUsd: 35 },
  { id: "tier_b_150fpl", label: "Sliding Scale Tier B (<=150% FPL, 55% off)", discountPct: 55, minFloorUsd: 25 },
  { id: "tier_c_100fpl", label: "Sliding Scale Tier C (<=100% FPL, 75% off)", discountPct: 75, minFloorUsd: 20 },
];

export const CLINIC_POLICIES = {
  cancellationNoticeHours: 24,
  lateCancelFeeUsd: 25,
  slidingScaleDocs: "Bring proof of household income or self-attestation form at check-in; zero upfront credit card required.",
  wheelchairAccess: "Building B entrances, elevator, and Exam Rooms 1-5 are 100% step-free ADA accessible.",
  privacyGuarantee: "Personal contact details (sly_data) stay strictly inside your browser session and are stripped before any peer Pharmacy call.",
  emergencyRedFlags: [
    "chest pain",
    "shortness of breath",
    "difficulty breathing",
    "stroke",
    "slurred speech",
    "severe bleeding",
    "unconscious",
    "anaphylaxis",
  ],
};

export const SEEDED_APPOINTMENTS = [
  {
    code: "CM-4821",
    lastName: "Tran",
    patientName: "Minh Tran",
    providerId: "dr-maya-patel",
    providerName: "Dr. Maya Patel, MD",
    visitType: "Primary Care Checkup",
    date: "2026-12-10",
    time: "10:00 AM",
    reason: "Annual wellness check and blood pressure review",
    estimatedCostUsd: 48,
    status: "CONFIRMED",
  },
  {
    code: "CM-5190",
    lastName: "Nguyen",
    patientName: "Lan Nguyen",
    providerId: "dr-linh-nguyen",
    providerName: "Dr. Linh Nguyen, MD",
    visitType: "Pediatric Consult",
    date: "2026-12-11",
    time: "10:30 AM",
    reason: "Follow-up immunization & ear check",
    estimatedCostUsd: 56,
    status: "CONFIRMED",
  },
];
