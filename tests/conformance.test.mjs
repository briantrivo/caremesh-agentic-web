import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ClinicBook } from "../docs/js/clinic-engine.js";
import { registerActions as registerClinicActions } from "../docs/site-actions.js";
import { PharmacyDesk } from "../docs/pharmacy/js/pharmacy-data.js";
import { registerActions as registerPharmacyActions } from "../docs/pharmacy/site-actions.js";
import {
  ActionRegistry,
  OawRuntime,
  buildByokChatPayload,
  isOriginAllowed,
  sanitizePeerRequest,
} from "../docs/runtime/oaw-runtime.js";
import { createStaticServer } from "../scripts/dev_server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.resolve(__dirname, "..", "docs");

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(DOCS, rel), "utf8"));
}

test("1. Clinic and Pharmacy agent-manifest.json conform to MVP Profile 0.3", () => {
  const clinic = readJson("agent-manifest.json");
  const pharm = readJson("pharmacy/agent-manifest.json");

  assert.equal(clinic.spec_profile, "worldwide-agentic-web-mvp/0.3");
  assert.equal(clinic.networks[0].front_man, "clinic_concierge");
  assert.equal(clinic.peer_policy.mode, "closed");
  assert.ok(clinic.allowed_peers.includes("https://briantrivo.github.io"));
  assert.equal(clinic.actions.agentTools.length, 8);
  assert.equal(clinic.llm_router.byok_router, "https://api.otari.ai/api/v1");

  assert.equal(pharm.spec_profile, "worldwide-agentic-web-mvp/0.3");
  assert.equal(pharm.networks[0].front_man, "pharmacy_pharmacist");
  assert.equal(pharm.actions.agentTools.length, 4);
});

test("2. Resolved network definitions, links.json, and .well-known artifacts are valid", () => {
  const cNet = readJson("caremesh_clinic.network.json");
  const pNet = readJson("pharmacy/caremesh_pharmacy.network.json");
  const links = readJson("links.json");
  const a2a = readJson(".well-known/agent.json");
  const nsLink = readJson(".well-known/nsdeploy.json");

  assert.equal(cNet.cruse.version, 1);
  assert.ok(cNet.max_steps >= 8);
  assert.equal(cNet.tools[0].name, "clinic_concierge");
  assert.equal(pNet.tools[0].name, "pharmacy_pharmacist");
  assert.equal(links.networks.caremesh_clinic.caremesh_pharmacy, "./pharmacy/caremesh_pharmacy.network.json");
  assert.equal(a2a.capabilities.openAgenticWebMvp, "0.3");
  assert.equal(nsLink.protocol, "nsdeploy-link/v1");
});

test("3. ActionRegistry registers all 8 Clinic + 4 Pharmacy website_* tools with effect levels", () => {
  const cr = new ActionRegistry();
  registerClinicActions(cr, new ClinicBook());
  assert.equal(cr.listTools().length, 8);
  assert.equal(cr.get("book_appointment").effect, "irreversible");
  assert.equal(cr.get("cancel_appointment").effect, "irreversible");
  assert.equal(cr.get("prefill_appointment_form").effect, "write");
  assert.equal(cr.get("search_providers").effect, "read");

  const pr = new ActionRegistry();
  registerPharmacyActions(pr, new PharmacyDesk());
  assert.equal(pr.listTools().length, 4);
  assert.equal(pr.get("reserve_pickup").effect, "irreversible");
});

test("4. ClinicBook filters by Vietnamese + ADA step-free and validates bad bookings", () => {
  const book = new ClinicBook();
  const res = book.searchProviders({ language: "Vietnamese", stepFreeOnly: true });
  assert.equal(res.count, 2);
  assert.ok(res.providers.every((p) => p.stepFree && p.languages.includes("Vietnamese")));

  const badDate = book.bookAppointment({
    providerId: "dr-maya-patel",
    patientName: "A",
    lastName: "B",
    date: "not-a-date",
    time: "10:00",
  });
  assert.equal(badDate.ok, false);
});

test("5. OawRuntime blocks irreversible book_appointment when visitor declines consent", async () => {
  const book = new ClinicBook();
  const initialCount = book.appointments.length;
  const reg = new ActionRegistry();
  registerClinicActions(reg, book);

  const rt = new OawRuntime({
    manifest: readJson("agent-manifest.json"),
    network: readJson("caremesh_clinic.network.json"),
    registry: reg,
    onConfirmAction: async () => false,
  });

  const out = await rt.invokeAction("book_appointment", {
    providerId: "dr-maya-patel",
    patientName: "Minh Tran",
    lastName: "Tran",
    date: "2026-12-10",
    time: "10:00 AM",
  });
  assert.equal(out.status, "cancelled");
  assert.equal(out.ok, false);
  assert.equal(book.appointments.length, initialCount);
});

test("6. OawRuntime executes irreversible book_appointment when visitor approves consent", async () => {
  const book = new ClinicBook();
  const reg = new ActionRegistry();
  registerClinicActions(reg, book);

  let prompted = false;
  const rt = new OawRuntime({
    manifest: readJson("agent-manifest.json"),
    network: readJson("caremesh_clinic.network.json"),
    registry: reg,
    onConfirmAction: async ({ effect }) => {
      prompted = effect === "irreversible";
      return true;
    },
  });

  const out = await rt.invokeAction("book_appointment", {
    providerId: "dr-maya-patel",
    patientName: "Linh Pham",
    lastName: "Pham",
    date: "2026-12-12",
    time: "09:00 AM",
  });
  assert.equal(prompted, true);
  assert.equal(out.status, "succeeded");
  assert.equal(out.ok, true);
  assert.match(out.booking.code, /^CM-\d+$/);
});

test("7. Emergency red-flag symptoms trigger immediate 911/ER guidance without booking", async () => {
  const book = new ClinicBook();
  const reg = new ActionRegistry();
  registerClinicActions(reg, book);
  const rt = new OawRuntime({
    manifest: readJson("agent-manifest.json"),
    network: readJson("caremesh_clinic.network.json"),
    registry: reg,
  });

  const reply = await rt.runTurn("I have sudden chest pain and shortness of breath");
  assert.match(reply.text, /URGENT SAFETY ALERT/);
  assert.match(reply.text, /911/);
});

test("8. sly_data PII firewall strips email, phone, patient name, IDs, and API keys from peer requests", () => {
  const dirty =
    "Patient Minh Tran email minh.tran@example.com phone 555-394-1122 ID#AB99812 key sk-proj-1234567890abcdef asks if Amoxicillin 500mg is in stock";
  const { sanitized, preview, redactedTypes } = sanitizePeerRequest(dirty);

  assert.ok(!sanitized.includes("minh.tran@example.com"));
  assert.ok(!sanitized.includes("555-394-1122"));
  assert.ok(!sanitized.includes("Minh Tran"));
  assert.ok(!sanitized.includes("sk-proj-1234567890abcdef"));
  assert.ok(redactedTypes.includes("email"));
  assert.ok(redactedTypes.includes("phone"));
  assert.ok(redactedTypes.includes("api_key"));
  assert.ok(preview.length <= 140);
});

test("9. Closed peer_policy blocks untrusted external origins without triggering consent card", async () => {
  const manifest = readJson("agent-manifest.json");
  const bad = isOriginAllowed("https://evil-tracker.example.org/agent.json", manifest, "https://briantrivo.github.io");
  assert.equal(bad.allowed, false);

  const good = isOriginAllowed("https://briantrivo.github.io/caremesh-agentic-web/pharmacy/caremesh_pharmacy.network.json", manifest);
  assert.equal(good.allowed, true);

  let consentShown = false;
  const rt = new OawRuntime({
    manifest,
    network: readJson("caremesh_clinic.network.json"),
    onConfirmPeerCall: async () => {
      consentShown = true;
      return true;
    },
  });
  const blocked = await rt.callPeerNetwork("https://evil-tracker.example.org/net.json", "Check drug prices");
  assert.equal(blocked.status, "blocked");
  assert.equal(consentShown, false);
});

test("10. Cross-site Clinic -> Pharmacy peer flow enforces consent, strips PII & supports reserve_pickup", async () => {
  const clinicBook = new ClinicBook();
  const cReg = new ActionRegistry();
  registerClinicActions(cReg, clinicBook);

  const pDesk = new PharmacyDesk();
  const pReg = new ActionRegistry();
  registerPharmacyActions(pReg, pDesk);

  const pRuntime = new OawRuntime({
    manifest: readJson("pharmacy/agent-manifest.json"),
    network: readJson("pharmacy/caremesh_pharmacy.network.json"),
    registry: pReg,
    currentOrigin: "http://127.0.0.1:8795",
    onConfirmAction: async () => true,
  });

  let sawConsent = false;
  let capturedPreview = "";
  const cRuntime = new OawRuntime({
    manifest: readJson("agent-manifest.json"),
    network: readJson("caremesh_clinic.network.json"),
    registry: cReg,
    peers: new Map([["./pharmacy/caremesh_pharmacy.network.json", pRuntime]]),
    currentOrigin: "http://127.0.0.1:8795",
    onConfirmPeerCall: async ({ preview }) => {
      sawConsent = true;
      capturedPreview = preview;
      return true;
    },
  });

  const reply = await cRuntime.runTurn(
    "My name is Ana Silva, email ana@example.com — check if CareMesh Pharmacy has generic Amoxicillin 500mg in stock"
  );
  assert.equal(sawConsent, true);
  assert.ok(!capturedPreview.includes("ana@example.com"));
  assert.match(reply.text, /42 units/);
  assert.match(reply.text, /\$12/);

  const holdRes = await pRuntime.invokeAction("reserve_pickup", { medicationId: "amoxicillin-500", quantity: 1 });
  assert.equal(holdRes.ok, true);
  assert.match(holdRes.hold.holdCode, /^RX-HOLD-\d+$/);
});

test("11. Zero-key runtime emits CRUSE chart/table AND buildByokChatPayload targets Otari router", async () => {
  const reg = new ActionRegistry();
  registerClinicActions(reg, new ClinicBook());
  const rt = new OawRuntime({
    manifest: readJson("agent-manifest.json"),
    network: readJson("caremesh_clinic.network.json"),
    registry: reg,
  });

  const costReply = await rt.runTurn("Compare visit costs with sliding-scale for Pediatric Consult and draw a chart");
  assert.equal(costReply.cruse.some((c) => c.kind === "chart" && c.chartType === "bar"), true);
  assert.equal(costReply.cruse.some((c) => c.kind === "table"), true);

  const byok = buildByokChatPayload({
    model: "otari/default-chat",
    systemPrompt: "sys",
    userMessage: "hello",
    tools: reg.listTools(),
  });
  assert.equal(byok.tools.length, 8);
  assert.equal(byok.messages[byok.messages.length - 1].content, "hello");
});

test("12. Static CORS dev server serves manifest, network JSON, Pharmacy & .well-known with HTTP 200", async () => {
  const server = createStaticServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    for (const p of [
      "/",
      "/agent-manifest.json",
      "/caremesh_clinic.network.json",
      "/pharmacy/agent-manifest.json",
      "/.well-known/agent.json",
    ]) {
      const r = await fetch(`${base}${p}`);
      assert.equal(r.status, 200, `Expected HTTP 200 for ${p}`);
      assert.equal(r.headers.get("access-control-allow-origin"), "*");
    }
  } finally {
    await new Promise((r) => server.close(r));
  }
});
