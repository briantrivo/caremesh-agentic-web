import { PharmacyDesk } from "./js/pharmacy-data.js";

export function createPharmacyActions(desk = new PharmacyDesk()) {
  return [
    {
      name: "get_pharmacy_state",
      effect: "read",
      description: "Return CareMesh Pharmacy hours, address, and medication catalog.",
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      execute: () => ({ ok: true, ...desk.getState() }),
    },
    {
      name: "check_medication_stock",
      effect: "read",
      description: "Check live stock quantity and transparent cash prices (generic vs brand).",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          query: { type: "string", description: "Medication name or ingredient, e.g. Amoxicillin." },
        },
      },
      execute: (args = {}) => desk.checkStock(args),
    },
    {
      name: "check_drug_interactions",
      effect: "read",
      description: "Screen two medications for documented formulary interactions.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["medA", "medB"],
        properties: {
          medA: { type: "string" },
          medB: { type: "string" },
        },
      },
      execute: (args = {}) => desk.checkInteractions(args),
    },
    {
      name: "reserve_pickup",
      effect: "irreversible",
      description: "Reserve medication stock for same-day pickup (irreversible: requires visitor confirmation).",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["medicationId"],
        properties: {
          medicationId: { type: "string" },
          quantity: { type: "integer", minimum: 1, maximum: 3 },
        },
      },
      execute: (args = {}) => desk.reservePickup(args),
    },
  ];
}

export function registerActions(registry, desk = new PharmacyDesk()) {
  for (const def of createPharmacyActions(desk)) {
    registry.register(def);
  }
}
