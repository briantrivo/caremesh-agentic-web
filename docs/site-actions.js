import { ClinicBook } from "./js/clinic-engine.js";

export function createClinicActions(book = new ClinicBook(), uiHooks = {}) {
  return [
    {
      name: "get_clinic_state",
      effect: "read",
      description: "Return clinic directory, visit types, sliding-scale tiers, and appointment summary.",
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      execute: () => ({ ok: true, ...book.getState() }),
    },
    {
      name: "get_clinic_policies",
      effect: "read",
      description: "Return clinic wheelchair accessibility, privacy sly_data protection, cancellation, and emergency red-flag rules.",
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      execute: () => ({ ok: true, ...book.getPolicies() }),
    },
    {
      name: "search_providers",
      effect: "read",
      description: "Filter clinicians by specialty, spoken language, step-free wheelchair access, or telehealth availability.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          specialty: { type: "string", description: "Optional medical specialty (Primary Care, Pediatrics, Cardiology, Urgent Care, Dermatology, Preventive Health)." },
          language: { type: "string", description: "Optional spoken language (English, Vietnamese, Spanish, Mandarin, Korean, French, Hindi)." },
          stepFreeOnly: { type: "boolean", description: "Require ADA step-free wheelchair access." },
          telehealthOnly: { type: "boolean", description: "Require telehealth availability." },
        },
      },
      execute: (args = {}) => book.searchProviders(args),
    },
    {
      name: "estimate_visit_cost",
      effect: "read",
      description: "Compare uninsured self-pay, insured copay, and income-based sliding-scale discount tiers for a visit type.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          visitType: { type: "string", description: "Visit category label or id." },
          includeLabsUsd: { type: "number", minimum: 0, maximum: 2000, description: "Optional lab work add-on in USD." },
        },
      },
      execute: (args = {}) => book.estimateVisitCost(args),
    },
    {
      name: "prefill_appointment_form",
      effect: "write",
      description: "Populate the booking form in the browser UI without submitting the reservation (undoable UI write).",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          providerId: { type: "string" },
          date: { type: "string" },
          time: { type: "string" },
          reason: { type: "string" },
        },
      },
      execute: (args = {}) => {
        if (typeof uiHooks.onPrefillForm === "function") {
          uiHooks.onPrefillForm(args);
        }
        return { ok: true, prefilled: args };
      },
    },
    {
      name: "look_up_appointment",
      effect: "read",
      description: "Look up an existing appointment status by confirmation code and patient last name.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["code", "lastName"],
        properties: {
          code: { type: "string", minLength: 3, maxLength: 16 },
          lastName: { type: "string", minLength: 1, maxLength: 60 },
        },
      },
      execute: (args = {}) => book.lookUpAppointment(args),
    },
    {
      name: "book_appointment",
      effect: "irreversible",
      description: "Book a clinic appointment slot. Marked irreversible so the runtime MUST prompt the visitor for confirmation before execution.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["providerId", "patientName", "lastName", "date", "time"],
        properties: {
          providerId: { type: "string" },
          patientName: { type: "string", minLength: 1, maxLength: 80 },
          lastName: { type: "string", minLength: 1, maxLength: 60 },
          date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
          time: { type: "string", minLength: 3, maxLength: 20 },
          reason: { type: "string", maxLength: 240 },
          slidingTier: { type: "string" },
        },
      },
      execute: (args = {}) => {
        const res = book.bookAppointment(args);
        if (res.ok && typeof uiHooks.onAppointmentsChanged === "function") {
          uiHooks.onAppointmentsChanged(book.appointments);
        }
        return res;
      },
    },
    {
      name: "cancel_appointment",
      effect: "irreversible",
      description: "Cancel a confirmed appointment. Marked irreversible so the browser prompts visitor confirmation first.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["code", "lastName"],
        properties: {
          code: { type: "string", minLength: 3, maxLength: 16 },
          lastName: { type: "string", minLength: 1, maxLength: 60 },
        },
      },
      execute: (args = {}) => {
        const res = book.cancelAppointment(args);
        if (res.ok && typeof uiHooks.onAppointmentsChanged === "function") {
          uiHooks.onAppointmentsChanged(book.appointments);
        }
        return res;
      },
    },
  ];
}

export function registerActions(registry, book = new ClinicBook(), uiHooks = {}) {
  for (const def of createClinicActions(book, uiHooks)) {
    registry.register(def);
  }
}
