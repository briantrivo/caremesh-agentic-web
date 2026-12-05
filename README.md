# CareMesh — Open Agentic Web Clinic & Pharmacy Mesh

> **Conforming Static Multi-Agent Web Ecosystem Built for the Open Agentic Web Challenge (Worldwide Agentic Web MVP Profile 0.3)**

[![Live Website](https://img.shields.io/badge/Live_Open_Agentic_Site-GitHub_Pages-10b981?style=for-the-badge)](https://briantrivo.github.io/caremesh-agentic-web/)
[![Peer Pharmacy](https://img.shields.io/badge/Linked_Peer_Site-CareMesh_Pharmacy-38bdf8?style=for-the-badge)](https://briantrivo.github.io/caremesh-agentic-web/pharmacy/)
[![Demo Video](https://img.shields.io/badge/Demo_Video-YouTube_1080p-ef4444?style=for-the-badge)](https://youtu.be/Jd5HEnvbsQE)
[![Tests](https://img.shields.io/badge/Conformance_Tests-12%2F12_PASS-34d399?style=for-the-badge)](#conformance-testing)
[![License](https://img.shields.io/badge/License-MIT-94a3b8?style=for-the-badge)](LICENSE)

- **Watch 1080p Narrated Demo (1:17):** [https://youtu.be/Jd5HEnvbsQE](https://youtu.be/Jd5HEnvbsQE)

---

## Overview

**CareMesh** demonstrates two independently deployed, standards-compliant **Open Agentic Websites** running natively inside standard web browsers with **zero server-side agent runtimes**, **zero inference cost to the publisher**, and verifiable **trust boundaries**:

1. **Primary Site — CareMesh Community Clinic (`docs/index.html`):**
   - Helps visitors find clinicians by specialty, spoken language (e.g., Vietnamese, Spanish, Mandarin, Korean), and ADA step-free accessibility.
   - Screens red-flag emergency symptoms safely (escalating urgent cases to 911/ER).
   - Computes itemized uninsured vs. sliding-scale out-of-pocket visit cost comparisons rendered via structured **CRUSE v1** tables & SVG charts.
   - Gates **irreversible** appointment bookings/cancellations (`website_book_appointment`, `website_cancel_appointment`) behind mandatory visitor confirmation modals.
2. **Linked Peer Site — CareMesh Community Pharmacy (`docs/pharmacy/index.html`):**
   - Separate open agentic manifest (`pharmacy/agent-manifest.json`), network JSON (`caremesh_pharmacy.network.json`), inventory state, and `reserve_pickup` action.
   - Invoked cross-site by CareMesh Clinic only after explicit visitor consent, protected by our **`sly_data` PII firewall**.

---

## Worldwide Agentic Web MVP Profile 0.3 Conformance

| Spec Requirement | CareMesh Implementation | Public File |
| :--- | :--- | :--- |
| **Agent-Site Manifest** | `spec_profile: worldwide-agentic-web-mvp/0.3`, networks, router, policies & actions | [`docs/agent-manifest.json`](docs/agent-manifest.json) |
| **Data-Only Network Graph** | Resolved Neuro SAN JSON + HOCON (`clinic_concierge`, `symptom_triage_advisor`, `coverage_estimator`, linked Pharmacy) | [`docs/caremesh_clinic.network.json`](docs/caremesh_clinic.network.json) |
| **Peer Network Manifest** | Standalone CareMesh Pharmacy manifest & network JSON | [`docs/pharmacy/agent-manifest.json`](docs/pharmacy/agent-manifest.json) |
| **In-Browser Runtime** | Zero-dependency ES module runtime enforcing `max_steps`, CRUSE UI & BYOK/Zero-Key modes | [`docs/runtime/oaw-runtime.js`](docs/runtime/oaw-runtime.js) |
| **Pluggable BYOK Inference** | Supports visitor-supplied Mozilla Otari / OpenAI / OpenRouter keys in `sessionStorage` + strict CSP | [`docs/index.html`](docs/index.html) |
| **Effect & Irreversible Guard** | `read`, `write`, `irreversible` effects; `book_appointment` & `cancel_appointment` halt until visitor approves | [`docs/site-actions.js`](docs/site-actions.js) |
| **Cross-Site Peer & `sly_data`** | `closed` `allowed_peers` allowlist, 140-char consent card, and regex firewall stripping emails, phones, names, IDs & API keys | [`docs/runtime/oaw-runtime.js`](docs/runtime/oaw-runtime.js) |
| **Standard Discovery** | `links.json`, `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json`, `.well-known/agent.json`, `bridge/action-bridge.html` | [`docs/.well-known/agent.json`](docs/.well-known/agent.json) |

---

## Live Screenshots

### 1. Open Agentic Clinic Portal & Accessible Clinician Match
![Clinic Portal & Provider Search](screenshots/01_clinic_overview.png)

### 2. CRUSE v1 Structured Cost Comparison (SVG Bar Chart + Table)
![CRUSE Sliding-Scale Cost Chart](screenshots/02_cruse_cost_chart.png)

### 3. Visitor Consent Guard Gating Irreversible `website_book_appointment`
![Irreversible Action Confirmation Modal](screenshots/03_irreversible_confirm.png)

### 4. Cross-Origin Peer Consent Card + `sly_data` PII Firewall
![Cross-Origin Peer Consent Card with sly_data Redaction](screenshots/04_peer_pharmacy_consent.png)

---

## Quickstart (Zero Dependencies)

Requires **Node.js >= 20**. No `npm install` needed.

```bash
# 1. Clone repository
git clone https://github.com/briantrivo/caremesh-agentic-web.git
cd caremesh-agentic-web

# 2. Run 12 automated MVP Profile 0.3 conformance tests
npm test

# 3. Serve static Open Agentic sites locally with CORS enabled
npm start
# Clinic Portal: http://127.0.0.1:8795/
# Peer Pharmacy: http://127.0.0.1:8795/pharmacy/
```

---

## Conformance Testing

Run `npm test` to verify all 12 test cases covering:
- Clinic & Pharmacy `agent-manifest.json`, `.network.json`, `links.json`, and `.well-known/*` schemas
- Action registration & `effect` enforcement (`read` / `write` / `irreversible` approve & decline)
- Emergency 911/ER red-flag routing without modifying state
- `sly_data` PII stripping (emails, phone numbers, patient names, IDs, API keys) before peer dispatch
- Closed `allowed_peers` enforcement blocking untrusted external origins prior to consent UI
- End-to-end Clinic -> Pharmacy cross-site flow & Pharmacy `reserve_pickup`
- CRUSE v1 structured UI generation, BYOK Mozilla Otari chat-completions payload building, and HTTP CORS static serving.

---

## License

MIT License — see [`LICENSE`](LICENSE).
