export const PHARMACY_INFO = {
  name: "CareMesh Community Pharmacy",
  address: "422 Harborview Health Way, Ground Floor",
  hours: "Daily 08:00 - 21:00",
  pickupWindow: "Ready within 30 minutes",
};

export const PHARMACY_INVENTORY = [
  {
    id: "amoxicillin-500",
    name: "Amoxicillin 500mg",
    genericName: "Amoxicillin Trihydrate",
    genericAvailable: true,
    inStockQty: 42,
    genericCashUsd: 12,
    brandCashUsd: 46,
    prescriptionRequired: true,
    notes: "Broad-spectrum antibiotic; take full course.",
  },
  {
    id: "metformin-500",
    name: "Metformin 500mg ER",
    genericName: "Metformin Hydrochloride",
    genericAvailable: true,
    inStockQty: 85,
    genericCashUsd: 9,
    brandCashUsd: 64,
    prescriptionRequired: true,
    notes: "First-line glycemic control; take with evening meal.",
  },
  {
    id: "lisinopril-10",
    name: "Lisinopril 10mg",
    genericName: "Lisinopril",
    genericAvailable: true,
    inStockQty: 60,
    genericCashUsd: 10,
    brandCashUsd: 52,
    prescriptionRequired: true,
    notes: "ACE inhibitor for blood pressure.",
  },
  {
    id: "albuterol-hfa",
    name: "Albuterol Inhaler 90mcg",
    genericName: "Albuterol Sulfate HFA",
    genericAvailable: true,
    inStockQty: 19,
    genericCashUsd: 28,
    brandCashUsd: 89,
    prescriptionRequired: true,
    notes: "Rescue bronchodilator; shake well before inhalation.",
  },
  {
    id: "ibuprofen-400",
    name: "Ibuprofen 400mg",
    genericName: "Ibuprofen",
    genericAvailable: true,
    inStockQty: 140,
    genericCashUsd: 7,
    brandCashUsd: 19,
    prescriptionRequired: false,
    notes: "OTC/Rx NSAID analgesic; take with food.",
  },
  {
    id: "omeprazole-20",
    name: "Omeprazole 20mg DR",
    genericName: "Omeprazole Magnesium",
    genericAvailable: true,
    inStockQty: 54,
    genericCashUsd: 11,
    brandCashUsd: 38,
    prescriptionRequired: false,
    notes: "Proton pump inhibitor; take 30 min before breakfast.",
  },
];

export const DRUG_INTERACTIONS = [
  {
    pair: ["lisinopril", "ibuprofen"],
    severity: "MODERATE",
    warning: "NSAIDs like Ibuprofen may reduce ACE-inhibitor (Lisinopril) antihypertensive effect and stress renal filtration if combined long-term.",
  },
  {
    pair: ["amoxicillin", "methotrexate"],
    severity: "MODERATE",
    warning: "Penicillins can decrease renal clearance of Methotrexate; monitor levels closely.",
  },
  {
    pair: ["omeprazole", "clopidogrel"],
    severity: "HIGH",
    warning: "Omeprazole inhibits CYP2C19 activation of Clopidogrel; consider Pantoprazole alternative with clinician review.",
  },
];

export class PharmacyDesk {
  constructor() {
    this.inventory = PHARMACY_INVENTORY.map((item) => ({ ...item }));
    this.holds = [];
    this.seq = 300;
  }

  getState() {
    return {
      pharmacy: PHARMACY_INFO,
      medicationsCount: this.inventory.length,
      inventory: this.inventory,
    };
  }

  checkStock({ query = "" }) {
    const q = String(query || "").trim().toLowerCase();
    const matches = q
      ? this.inventory.filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.genericName.toLowerCase().includes(q) ||
            m.id.includes(q)
        )
      : this.inventory;
    return {
      ok: true,
      query: q || "all",
      count: matches.length,
      items: matches,
    };
  }

  checkInteractions({ medA = "", medB = "" }) {
    const a = String(medA || "").trim().toLowerCase();
    const b = String(medB || "").trim().toLowerCase();
    if (!a || !b) {
      return { ok: false, reason: "Provide both medA and medB to screen interactions." };
    }
    const found = DRUG_INTERACTIONS.filter(
      (d) =>
        (a.includes(d.pair[0]) && b.includes(d.pair[1])) ||
        (a.includes(d.pair[1]) && b.includes(d.pair[0]))
    );
    return {
      ok: true,
      checked: [medA, medB],
      interactionCount: found.length,
      warnings: found,
      summary: found.length
        ? `${found[0].severity}: ${found[0].warning}`
        : `No moderate/high interactions documented in CareMesh Formulary between ${medA} and ${medB}. Consult a licensed pharmacist for full reconciliation.`,
    };
  }

  reservePickup({ medicationId, quantity = 1 }) {
    const item = this.inventory.find(
      (m) => m.id === medicationId || m.name.toLowerCase().includes(String(medicationId || "").toLowerCase())
    );
    if (!item) {
      return { ok: false, reason: `Medication "${medicationId}" not found in inventory.` };
    }
    const qty = Math.max(1, Math.min(3, Number(quantity) || 1));
    if (item.inStockQty < qty) {
      return { ok: false, reason: `Insufficient stock (${item.inStockQty} remaining).` };
    }
    item.inStockQty -= qty;
    this.seq += 1;
    const holdCode = `RX-HOLD-${this.seq}`;
    const hold = {
      holdCode,
      medication: item.name,
      quantity: qty,
      genericCashUsd: item.genericCashUsd * qty,
      pickupAt: PHARMACY_INFO.address,
      readyIn: PHARMACY_INFO.pickupWindow,
      status: "HELD_FOR_PICKUP",
    };
    this.holds.push(hold);
    return { ok: true, hold };
  }
}
