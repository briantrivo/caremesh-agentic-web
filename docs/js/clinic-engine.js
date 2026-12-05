import {
  CLINIC_INFO,
  CLINIC_POLICIES,
  CLINIC_PROVIDERS,
  SEEDED_APPOINTMENTS,
  SLIDING_SCALE_TIERS,
  VISIT_TYPES,
} from "./clinic-data.js";

export class ClinicBook {
  constructor() {
    this.providers = CLINIC_PROVIDERS.map((p) => ({ ...p, openSlots: [...p.openSlots] }));
    this.appointments = SEEDED_APPOINTMENTS.map((a) => ({ ...a }));
    this.seq = 6200;
  }

  getState() {
    return {
      clinic: CLINIC_INFO,
      providersCount: this.providers.length,
      providers: this.providers,
      visitTypes: VISIT_TYPES,
      slidingScaleTiers: SLIDING_SCALE_TIERS,
      appointmentsCount: this.appointments.length,
    };
  }

  getPolicies() {
    return {
      clinic: CLINIC_INFO.name,
      ...CLINIC_POLICIES,
    };
  }

  searchProviders({ specialty = "", language = "", stepFreeOnly = false, telehealthOnly = false } = {}) {
    const specQ = String(specialty || "").trim().toLowerCase();
    const langQ = String(language || "").trim().toLowerCase();
    const matches = this.providers.filter((p) => {
      if (specQ && !p.specialty.toLowerCase().includes(specQ)) return false;
      if (langQ && !p.languages.some((l) => l.toLowerCase().includes(langQ))) return false;
      if (stepFreeOnly && !p.stepFree) return false;
      if (telehealthOnly && !p.telehealth) return false;
      return true;
    });
    return {
      ok: true,
      count: matches.length,
      providers: matches,
    };
  }

  estimateVisitCost({ visitType = "Primary Care Checkup", includeLabsUsd = 0 } = {}) {
    const q = String(visitType || "").trim().toLowerCase();
    const vt =
      VISIT_TYPES.find((v) => v.id === q || v.label.toLowerCase().includes(q)) || VISIT_TYPES[0];
    const labs = Math.max(0, Number(includeLabsUsd) || 0);
    const grossSelfPay = vt.baseSelfPayUsd + vt.facilityFeeUsd + labs;

    const comparisons = SLIDING_SCALE_TIERS.map((tier) => {
      const discounted = Math.round(grossSelfPay * (1 - tier.discountPct / 100));
      const finalUsd = Math.max(tier.minFloorUsd, discounted);
      return {
        tierId: tier.id,
        label: tier.label,
        discountPct: tier.discountPct,
        estimatedUsd: finalUsd,
        savingsUsd: grossSelfPay - finalUsd,
      };
    });

    return {
      ok: true,
      visitType: vt.label,
      baseFeeUsd: vt.baseSelfPayUsd,
      facilityFeeUsd: vt.facilityFeeUsd,
      labsUsd: labs,
      insuredCopayUsd: vt.insuredCopayUsd,
      grossSelfPayUsd: grossSelfPay,
      comparisons,
    };
  }

  lookUpAppointment({ code, lastName }) {
    const c = String(code || "").trim().toUpperCase();
    const ln = String(lastName || "").trim().toLowerCase();
    if (!c || !ln) {
      return { ok: false, reason: "Both appointment code and last name are required.", field: "code" };
    }
    const found = this.appointments.find(
      (a) => a.code.toUpperCase() === c && a.lastName.toLowerCase() === ln
    );
    if (!found) {
      return { ok: false, reason: `No appointment matching code ${c} and last name "${lastName}".`, field: "code" };
    }
    return {
      ok: true,
      appointment: found,
      cancellationFeeUsd: 0,
      policyNote: `Free cancellation when requested >= ${CLINIC_POLICIES.cancellationNoticeHours}h ahead.`,
    };
  }

  bookAppointment({ providerId, patientName, lastName, date, time, reason = "General consultation", slidingTier = "tier_b_150fpl" }) {
    const provider =
      this.providers.find(
        (p) => p.id === providerId || p.name.toLowerCase().includes(String(providerId || "").toLowerCase())
      ) || null;
    if (!provider) {
      return { ok: false, reason: `Unknown clinician "${providerId}". Choose a valid providerId.`, field: "providerId" };
    }
    if (!patientName || !lastName) {
      return { ok: false, reason: "Patient full name and last name are required to reserve a slot.", field: "patientName" };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) {
      return { ok: false, reason: "Date must be formatted YYYY-MM-DD.", field: "date" };
    }

    const tierObj = SLIDING_SCALE_TIERS.find((t) => t.id === slidingTier) || SLIDING_SCALE_TIERS[0];
    const estCost = Math.max(tierObj.minFloorUsd, Math.round(provider.selfPayUsd * (1 - tierObj.discountPct / 100)));
    this.seq += 1;
    const code = `CM-${this.seq}`;
    const booking = {
      code,
      lastName: String(lastName).trim(),
      patientName: String(patientName).trim(),
      providerId: provider.id,
      providerName: provider.name,
      visitType: provider.specialty,
      date,
      time: String(time || "10:00 AM"),
      reason: String(reason || "General consultation"),
      estimatedCostUsd: estCost,
      status: "CONFIRMED",
    };
    this.appointments.push(booking);
    return { ok: true, booking };
  }

  cancelAppointment({ code, lastName }) {
    const lookup = this.lookUpAppointment({ code, lastName });
    if (!lookup.ok) return lookup;
    lookup.appointment.status = "CANCELLED";
    return {
      ok: true,
      cancelledCode: lookup.appointment.code,
      feeChargedUsd: 0,
      appointment: lookup.appointment,
    };
  }
}
