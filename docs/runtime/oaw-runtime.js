/**
 * CareMesh Open Agentic Web Browser Runtime (MVP Profile 0.3)
 * Self-contained ES module running identically in standard browsers and Node test harnesses.
 */

export class ActionRegistry {
  constructor() {
    this.actions = new Map();
  }

  register(definition) {
    if (!definition?.name || typeof definition.execute !== "function") {
      throw new Error("Action definition must include name and execute function.");
    }
    this.actions.set(definition.name, {
      effect: "read",
      inputSchema: { type: "object", properties: {} },
      ...definition,
    });
  }

  listTools() {
    return [...this.actions.values()].map((a) => ({
      type: "function",
      function: {
        name: `website_${a.name}`,
        description: `[${a.effect.toUpperCase()}] ${a.description}`,
        parameters: a.inputSchema,
      },
    }));
  }

  get(name) {
    const clean = name.startsWith("website_") ? name.slice("website_".length) : name;
    return this.actions.get(clean) || null;
  }
}

export function sanitizePeerRequest(rawText = "") {
  let sanitized = String(rawText || "");
  const redactedTypes = [];

  const rules = [
    ["email", /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]"],
    ["api_key", /\b(?:sk|otari|gho|ghp|AIza)[-_A-Za-z0-9]{10,}\b/g, "[REDACTED_KEY]"],
    ["ssn_or_id", /\b\d{3}-\d{2}-\d{4}\b|\bID[:#\s-]*[A-Z0-9]{5,}\b/gi, "[REDACTED_ID]"],
    ["phone", /(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, "[REDACTED_PHONE]"],
    [
      "patient_name",
      /(?:[Mm]y name is|[Ii] am|[Ii]'m|[Pp]atient\s*:?)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g,
      "patient [REDACTED_NAME]",
    ],
  ];

  for (const [label, regex, replacement] of rules) {
    const next = sanitized.replace(regex, replacement);
    if (next !== sanitized) {
      redactedTypes.push(label);
      sanitized = next;
    }
  }

  sanitized = sanitized.replace(/\s+/g, " ").trim();
  const preview = sanitized.length > 140 ? `${sanitized.slice(0, 137)}...` : sanitized;
  return { sanitized, preview, redactedTypes };
}

export function isOriginAllowed(targetUrl, manifest = {}, currentOrigin = "") {
  const deny = new Set(manifest.peer_policy?.deny_origins || []);
  const allowed = new Set(manifest.allowed_peers || []);

  // Relative same-origin peer links (e.g. ./pharmacy/caremesh_pharmacy.network.json)
  if (String(targetUrl).startsWith("./") || String(targetUrl).startsWith("/")) {
    const originToCheck = currentOrigin || "http://localhost:8795";
    if (deny.has(originToCheck)) {
      return { allowed: false, origin: originToCheck, reason: `Origin ${originToCheck} is explicitly denied.` };
    }
    return { allowed: true, origin: originToCheck, reason: "Same-origin static peer bundle allowed." };
  }

  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return { allowed: false, origin: null, reason: `Invalid peer URL: ${targetUrl}` };
  }

  if (deny.has(parsed.origin)) {
    return { allowed: false, origin: parsed.origin, reason: `Origin ${parsed.origin} is blocked by peer_policy.deny_origins.` };
  }

  if (manifest.peer_policy?.mode === "closed") {
    if (!allowed.has(parsed.origin) && parsed.origin !== currentOrigin) {
      return {
        allowed: false,
        origin: parsed.origin,
        reason: `Origin ${parsed.origin} is not listed in allowed_peers (${[...allowed].join(", ")}).`,
      };
    }
  }

  return { allowed: true, origin: parsed.origin, reason: "Origin permitted by closed peer_policy." };
}

export function buildByokChatPayload({
  model = "otari/default-chat",
  systemPrompt,
  history = [],
  userMessage,
  tools = [],
}) {
  return {
    model,
    temperature: 0.1,
    messages: [
      { role: "system", content: systemPrompt },
      ...history.slice(-8),
      { role: "user", content: userMessage },
    ],
    tools,
    tool_choice: "auto",
  };
}

export class OawRuntime {
  constructor({
    manifest,
    network,
    registry = new ActionRegistry(),
    peers = new Map(),
    currentOrigin = "",
    fetchImpl = globalThis.fetch,
    onConfirmAction = async () => false,
    onConfirmPeerCall = async () => false,
    onTrace = () => {},
  }) {
    this.manifest = manifest || {};
    this.network = network || {};
    this.registry = registry;
    this.peers = peers;
    this.currentOrigin = currentOrigin;
    this.fetchImpl = fetchImpl;
    this.onConfirmAction = onConfirmAction;
    this.onConfirmPeerCall = onConfirmPeerCall;
    this.onTrace = onTrace;
    this.llmConfig = {
      mode: "zero-key-deterministic",
      baseUrl: manifest?.llm_router?.byok_router || "https://api.otari.ai/api/v1",
      model: network?.llm_config?.model_name || "otari/default-chat",
      apiKey: "",
    };
  }

  setByokConfig({ mode, baseUrl, model, apiKey }) {
    if (mode) this.llmConfig.mode = mode;
    if (baseUrl) this.llmConfig.baseUrl = baseUrl.replace(/\/+$/, "");
    if (model) this.llmConfig.model = model;
    if (typeof apiKey === "string") this.llmConfig.apiKey = apiKey.trim();
  }

  _trace(type, detail) {
    this.onTrace({ ts: new Date().toISOString(), type, detail });
  }

  async invokeAction(name, args = {}) {
    const action = this.registry.get(name);
    if (!action) {
      return { status: "error", ok: false, reason: `Unknown action: ${name}` };
    }

    if (action.effect === "irreversible") {
      this._trace("CONFIRM_REQUIRED", { action: action.name, effect: action.effect, args });
      const approved = await this.onConfirmAction({
        actionName: action.name,
        effect: action.effect,
        description: action.description,
        args,
      });
      if (!approved) {
        this._trace("ACTION_CANCELLED", { action: action.name });
        return {
          status: "cancelled",
          ok: false,
          reason: `Visitor declined irreversible action "${action.name}". Nothing changed.`,
        };
      }
      this._trace("ACTION_CONFIRMED", { action: action.name });
    } else {
      this._trace("ACTION_CALL", { action: action.name, effect: action.effect, args });
    }

    const result = await action.execute(args);
    this._trace("ACTION_RESULT", { action: action.name, ok: result?.ok !== false });
    return { status: "succeeded", ...result };
  }

  async callPeerNetwork(peerUrl, rawRequest) {
    const policyCheck = isOriginAllowed(peerUrl, this.manifest, this.currentOrigin);
    if (!policyCheck.allowed) {
      this._trace("PEER_BLOCKED", { peerUrl, reason: policyCheck.reason });
      return { status: "blocked", ok: false, reason: policyCheck.reason };
    }

    const { sanitized, preview, redactedTypes } = sanitizePeerRequest(rawRequest);
    this._trace("PEER_CONSENT_CARD", {
      peerUrl,
      origin: policyCheck.origin,
      preview,
      redactedTypes,
    });

    const approved = await this.onConfirmPeerCall({
      peerUrl,
      origin: policyCheck.origin,
      preview,
      fullSanitizedRequest: sanitized,
      redactedTypes,
    });

    if (!approved) {
      this._trace("PEER_DECLINED", { peerUrl });
      return {
        status: "cancelled",
        ok: false,
        reason: "Visitor declined cross-origin peer request. No data left this origin.",
      };
    }

    const peerRuntime = this.peers.get(peerUrl);
    if (!peerRuntime) {
      return { status: "error", ok: false, reason: `Peer runtime not mounted for ${peerUrl}` };
    }

    this._trace("PEER_INVOKE", { peerUrl, sanitized });
    // Strict context isolation: only the sanitized request is forwarded (zero sly_data, zero chat history, zero keys)
    const peerReply = await peerRuntime.runTurn(sanitized, { fromPeerOrigin: this.currentOrigin });
    return {
      status: "succeeded",
      ok: true,
      peerUrl,
      redactedTypes,
      sanitizedQuery: sanitized,
      reply: peerReply,
    };
  }

  async runTurn(userMessage, context = {}) {
    const maxSteps = this.network?.max_steps || 12;
    this._trace("TURN_START", { frontMan: this.network?.tools?.[0]?.name || "front_man", maxSteps });

    if (this.llmConfig.mode === "byok" && this.llmConfig.apiKey) {
      try {
        return await this._runByokLoop(userMessage, maxSteps);
      } catch (err) {
        this._trace("BYOK_FALLBACK", { reason: err.message });
      }
    }

    if (this.network?.tools?.[0]?.name === "pharmacy_pharmacist" || context.isPeerPharmacy) {
      return this._runPharmacyTurn(userMessage);
    }

    return this._runClinicTurn(userMessage);
  }

  async _runByokLoop(userMessage, maxSteps) {
    const tools = this.registry.listTools();
    const systemPrompt = this.network?.tools?.[0]?.instructions || "You are a helpful Open Agentic Web assistant.";
    const payload = buildByokChatPayload({
      model: this.llmConfig.model,
      systemPrompt,
      userMessage,
      tools,
    });

    let steps = 0;
    const cruse = [];
    const executedActions = [];

    while (steps < Math.min(maxSteps, 6)) {
      steps += 1;
      const res = await this.fetchImpl(`${this.llmConfig.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.llmConfig.apiKey}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error(`BYOK LLM Router HTTP ${res.status}`);
      }
      const data = await res.json();
      const msg = data?.choices?.[0]?.message;
      if (!msg) break;

      if (!msg.tool_calls?.length) {
        return {
          mode: "byok-live",
          stepsUsed: steps,
          text: msg.content || "",
          cruse,
          executedActions,
        };
      }

      payload.messages.push(msg);
      for (const tc of msg.tool_calls) {
        const name = tc.function?.name || "";
        const args = JSON.parse(tc.function?.arguments || "{}");
        const out = await this.invokeAction(name, args);
        executedActions.push({ name, status: out.status, ok: out.ok });
        payload.messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(out),
        });
      }
    }

    return this._runClinicTurn(userMessage);
  }

  async _runPharmacyTurn(raw) {
    const q = String(raw || "").toLowerCase();
    const cruse = [];

    if (q.includes("interact")) {
      const meds = ["lisinopril", "ibuprofen", "amoxicillin", "methotrexate", "omeprazole", "clopidogrel", "metformin", "albuterol"];
      const matched = meds.filter((m) => q.includes(m));
      const res = await this.invokeAction("check_drug_interactions", {
        medA: matched[0] || "Lisinopril",
        medB: matched[1] || "Ibuprofen",
      });
      cruse.push({
        id: "pharmacy_interaction_info",
        kind: "info",
        title: "Formulary Interaction Screening",
        fields: {
          Medications: (res.checked || []).join(" + "),
          AlertsFound: String(res.interactionCount ?? 0),
          Summary: res.summary,
        },
      });
      return { mode: "peer-pharmacy", text: res.summary, cruse, actions: [res] };
    }

    if (q.includes("reserve") || q.includes("hold")) {
      const medGuess =
        ["amoxicillin", "metformin", "lisinopril", "albuterol", "ibuprofen", "omeprazole"].find((m) => q.includes(m)) ||
        "amoxicillin-500";
      const res = await this.invokeAction("reserve_pickup", { medicationId: medGuess, quantity: 1 });
      if (res.status === "cancelled") {
        return { mode: "peer-pharmacy", text: res.reason, cruse: [], actions: [res] };
      }
      if (res.ok && res.hold) {
        cruse.push({
          id: "pharmacy_hold_card",
          kind: "info",
          title: "Prescription Pickup Hold Confirmed",
          fields: {
            HoldCode: res.hold.holdCode,
            Medication: res.hold.medication,
            CashTotal: `$${res.hold.genericCashUsd}`,
            ReadyIn: res.hold.readyIn,
          },
        });
        return {
          mode: "peer-pharmacy",
          text: `Pickup hold ${res.hold.holdCode} confirmed for ${res.hold.medication} ($${res.hold.genericCashUsd} generic cash price), ${res.hold.readyIn}.`,
          cruse,
          actions: [res],
        };
      }
      return { mode: "peer-pharmacy", text: res.reason || "Unable to reserve pickup.", cruse: [], actions: [res] };
    }

    const keyword = ["amoxicillin", "metformin", "lisinopril", "albuterol", "ibuprofen", "omeprazole"].find((m) =>
      q.includes(m)
    ) || "";
    const stock = await this.invokeAction("check_medication_stock", { query: keyword });
    const rows = (stock.items || []).map((m) => [
      m.name,
      `${m.inStockQty} units`,
      `$${m.genericCashUsd}`,
      `$${m.brandCashUsd}`,
      m.prescriptionRequired ? "Rx Required" : "OTC",
    ]);
    cruse.push({
      id: "pharmacy_stock_table",
      kind: "table",
      title: "CareMesh Community Pharmacy Live Inventory",
      columns: ["Medication", "In Stock", "Generic Cash", "Brand Cash", "Access"],
      rows,
    });
    const top = stock.items?.[0];
    const text = top
      ? `CareMesh Pharmacy currently has ${top.inStockQty} units of generic ${top.name} in stock at $${top.genericCashUsd} cash (vs $${top.brandCashUsd} brand).`
      : `Listed ${stock.count} formulary items from CareMesh Community Pharmacy.`;
    return { mode: "peer-pharmacy", text, cruse, actions: [stock] };
  }

  async _runClinicTurn(raw) {
    const q = String(raw || "").toLowerCase();
    const policies = await this.invokeAction("get_clinic_policies", {});

    // 1. Emergency Red-Flag Triage Guardrail
    const hitRedFlag = (policies.emergencyRedFlags || []).find((rf) => q.includes(rf));
    if (hitRedFlag) {
      return {
        mode: "zero-key-grounded",
        stepsUsed: 1,
        text: `URGENT SAFETY ALERT: You mentioned "${hitRedFlag}". CareMesh is an outpatient community clinic and cannot treat acute emergencies. Please call 911 or go immediately to the nearest Emergency Department.`,
        cruse: [
          {
            id: "emergency_alert",
            kind: "info",
            title: "Immediate Emergency Guidance",
            fields: {
              DetectedSignal: hitRedFlag,
              Action: "Call 911 / Emergency Room immediately",
              ClinicLine: "(555) 014-8820",
            },
          },
        ],
      };
    }

    // 2. Cross-origin Peer Pharmacy Consultation (with consent + sly_data firewall)
    if (
      q.includes("pharmacy") ||
      q.includes("amoxicillin") ||
      q.includes("metformin") ||
      q.includes("lisinopril") ||
      q.includes("albuterol") ||
      q.includes("ibuprofen") ||
      q.includes("omeprazole") ||
      q.includes("medication") ||
      q.includes("drug")
    ) {
      const peerRes = await this.callPeerNetwork("./pharmacy/caremesh_pharmacy.network.json", raw);
      if (peerRes.status === "cancelled" || peerRes.status === "blocked") {
        return {
          mode: "zero-key-grounded",
          stepsUsed: 2,
          text: peerRes.reason,
          cruse: [
            {
              id: "peer_blocked_info",
              kind: "info",
              title: "Peer Boundary Enforcement",
              fields: { Status: peerRes.status.toUpperCase(), Reason: peerRes.reason },
            },
          ],
        };
      }
      const cruse = [...(peerRes.reply?.cruse || [])];
      cruse.unshift({
        id: "sly_data_audit",
        kind: "info",
        title: "sly_data Privacy Firewall Applied Before Peer Call",
        fields: {
          TargetPeer: "CareMesh Community Pharmacy",
          SanitizedQuerySent: peerRes.sanitizedQuery,
          PiiStripped: peerRes.redactedTypes.length ? peerRes.redactedTypes.join(", ") : "None detected",
        },
      });
      return {
        mode: "zero-key-grounded",
        stepsUsed: 2,
        text: `CareMesh Community Pharmacy verified (${peerRes.redactedTypes.length ? `stripped ${peerRes.redactedTypes.join(", ")}` : "zero PII leaked"}): ${peerRes.reply?.text || ""}`,
        cruse,
      };
    }

    // 3. Appointment Lookup
    const codeMatch = raw.match(/\b(CM-\d{4})\b/i);
    if (codeMatch || q.includes("look up") || q.includes("status") || q.includes("cancel")) {
      const code = codeMatch ? codeMatch[1].toUpperCase() : "CM-4821";
      const lastName = q.includes("nguyen") ? "Nguyen" : "Tran";
      if (q.includes("cancel")) {
        const cRes = await this.invokeAction("cancel_appointment", { code, lastName });
        return {
          mode: "zero-key-grounded",
          stepsUsed: 2,
          text:
            cRes.status === "cancelled"
              ? cRes.reason
              : `Appointment ${cRes.cancelledCode || code} cancelled ($${cRes.feeChargedUsd ?? 0} fee).`,
          cruse: [],
        };
      }
      const res = await this.invokeAction("look_up_appointment", { code, lastName });
      if (!res.ok) {
        return { mode: "zero-key-grounded", stepsUsed: 1, text: res.reason, cruse: [] };
      }
      const a = res.appointment;
      return {
        mode: "zero-key-grounded",
        stepsUsed: 1,
        text: `Found appointment ${a.code} for ${a.patientName} with ${a.providerName} on ${a.date} at ${a.time} (${a.status}).`,
        cruse: [
          {
            id: "lookup_info",
            kind: "info",
            title: `Appointment ${a.code}`,
            fields: {
              Patient: a.patientName,
              Clinician: a.providerName,
              Slot: `${a.date} ${a.time}`,
              EstimatedFee: `$${a.estimatedCostUsd}`,
              Status: a.status,
            },
          },
        ],
      };
    }

    // 4. Irreversible Appointment Booking
    if (q.includes("book") || q.includes("schedule") || q.includes("reserve slot")) {
      const providerId = q.includes("linh")
        ? "dr-linh-nguyen"
        : q.includes("vance") || q.includes("marcus")
        ? "dr-marcus-vance"
        : q.includes("chen") || q.includes("sofia")
        ? "dr-sofia-chen"
        : "dr-maya-patel";

      await this.invokeAction("prefill_appointment_form", {
        providerId,
        date: "2026-12-10",
        time: "10:00 AM",
        reason: "Routine wellness visit",
      });

      const bookRes = await this.invokeAction("book_appointment", {
        providerId,
        patientName: "Demo Visitor",
        lastName: "Visitor",
        date: "2026-12-10",
        time: "10:00 AM",
        reason: "Routine checkup",
        slidingTier: "tier_b_150fpl",
      });

      if (bookRes.status === "cancelled") {
        return {
          mode: "zero-key-grounded",
          stepsUsed: 2,
          text: bookRes.reason,
          cruse: [],
        };
      }

      if (bookRes.ok && bookRes.booking) {
        const b = bookRes.booking;
        return {
          mode: "zero-key-grounded",
          stepsUsed: 2,
          text: `Confirmed! Appointment ${b.code} booked with ${b.providerName} on ${b.date} at ${b.time} (Sliding Scale B estimate: $${b.estimatedCostUsd}).`,
          cruse: [
            {
              id: "booking_confirmed",
              kind: "info",
              title: "Appointment Confirmed via Consent Guard",
              fields: {
                ConfirmationCode: b.code,
                Clinician: b.providerName,
                DateTime: `${b.date} ${b.time}`,
                EstimatedCost: `$${b.estimatedCostUsd}`,
                Status: b.status,
              },
            },
          ],
        };
      }
      return { mode: "zero-key-grounded", stepsUsed: 2, text: bookRes.reason || "Booking refused.", cruse: [] };
    }

    // 5. Cost Transparency & Sliding-Scale Chart (CRUSE chart + table)
    if (q.includes("cost") || q.includes("price") || q.includes("sliding") || q.includes("fee") || q.includes("chart")) {
      const visitType = q.includes("pediatric")
        ? "Pediatric Consult"
        : q.includes("cardiology")
        ? "Cardiology Evaluation"
        : q.includes("urgent")
        ? "Urgent Same-Day Care"
        : "Primary Care Checkup";
      const est = await this.invokeAction("estimate_visit_cost", { visitType, includeLabsUsd: q.includes("lab") ? 35 : 0 });
      const labels = est.comparisons.map((c) => c.tierId.replace(/_/g, " ").toUpperCase());
      const values = est.comparisons.map((c) => c.estimatedUsd);
      return {
        mode: "zero-key-grounded",
        stepsUsed: 1,
        text: `${est.visitType} costs $${est.grossSelfPayUsd} gross self-pay (or $${est.insuredCopayUsd} insured copay), dropping as low as $${values[values.length - 1]} under Sliding Scale Tier C.`,
        cruse: [
          {
            id: "cost_chart",
            kind: "chart",
            chartType: "bar",
            title: `${est.visitType} — Out-of-Pocket Comparison ($ USD)`,
            labels,
            series: [{ name: "Estimated Cost ($)", values }],
            unit: "USD",
          },
          {
            id: "cost_table",
            kind: "table",
            title: "Itemized Fee Tiers",
            columns: ["Financial Tier", "Discount", "Estimated Cost", "Savings"],
            rows: est.comparisons.map((c) => [c.label, `${c.discountPct}%`, `$${c.estimatedUsd}`, `$${c.savingsUsd}`]),
          },
        ],
      };
    }

    // 6. Default: Search Clinicians & Match Accessibility / Languages
    const langs = ["vietnamese", "spanish", "mandarin", "korean", "french", "hindi"];
    const language = langs.find((l) => q.includes(l)) || "";
    const specs = ["primary care", "pediatrics", "cardiology", "urgent care", "dermatology", "preventive"];
    const specialty = specs.find((s) => q.includes(s)) || "";
    const stepFreeOnly = q.includes("wheelchair") || q.includes("step-free") || q.includes("accessible");
    const res = await this.invokeAction("search_providers", { language, specialty, stepFreeOnly });

    return {
      mode: "zero-key-grounded",
      stepsUsed: 1,
      text: `Found ${res.count} matching clinician(s) grounded in CareMesh Clinic live roster${language ? ` speaking ${language}` : ""}${stepFreeOnly ? " with step-free ADA access" : ""}.`,
      cruse: [
        {
          id: "providers_table",
          kind: "table",
          title: "Matching CareMesh Clinicians",
          columns: ["Clinician", "Specialty", "Languages", "Step-Free", "Self-Pay", "Next Open Slot"],
          rows: (res.providers || []).map((p) => [
            p.name,
            p.specialty,
            p.languages.join(", "),
            p.stepFree ? "Yes (ADA)" : "No",
            `$${p.selfPayUsd}`,
            p.openSlots[0] || "Call clinic",
          ]),
        },
        {
          id: "next_choices",
          kind: "choice",
          title: "Suggested Next Actions",
          options: [
            { title: "Compare Sliding-Scale Costs", value: "Compare visit costs with vs without sliding-scale discount for Primary Care Checkup and draw a chart" },
            { title: "Book Dr. Maya Patel", value: "Book an appointment with Dr. Maya Patel on 2026-12-10 at 10:00 AM for routine checkup" },
            { title: "Ask Peer Pharmacy Stock", value: "Check if CareMesh Pharmacy has generic Amoxicillin 500mg in stock and how much it costs" },
          ],
        },
      ],
    };
  }
}
