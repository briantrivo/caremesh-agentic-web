# Devpost Submission Pack — Open Agentic Web Challenge

- **Hackathon Portal:** `https://cognizant-agenticweb.devpost.com/`
- **Project Name:** CareMesh Open Agentic Clinic & Pharmacy Mesh
- **Tagline / Pitch:** A linked pair of static Open Agentic Websites (MVP Profile 0.3) for community healthcare navigation, sliding-scale cost transparency, consent-gated appointment booking, and cross-site Pharmacy stock verification protected by a `sly_data` PII firewall.
- **Working Website URL:** `https://briantrivo.github.io/caremesh-agentic-web/`
- **Peer Agent Site URL:** `https://briantrivo.github.io/caremesh-agentic-web/pharmacy/`
- **Public Agent-Network JSON URL:** `https://briantrivo.github.io/caremesh-agentic-web/caremesh_clinic.network.json`
- **Public Agent-Manifest JSON URL:** `https://briantrivo.github.io/caremesh-agentic-web/agent-manifest.json`
- **GitHub Repository:** `https://github.com/briantrivo/caremesh-agentic-web`
- **Demo Video (< 2 min):** Upload `demo/caremesh_oaw_demo_1080p.mp4` to YouTube (`Public`) and paste the URL in Devpost.

## Copy-Paste Project Story (Devpost)

### Inspiration
Community clinics and neighborhood pharmacies are disconnected across phone trees and closed patient portals. Uninsured and multilingual patients struggle to answer simple questions—like *"Which doctor speaks Vietnamese with step-free access, what will my sliding-scale visit cost, and does the nearby pharmacy stock generic Amoxicillin?"*—without exposing sensitive personal data or forcing small clinics to fund server-side AI infrastructure.

### What it does
**CareMesh** implements **Worldwide Agentic Web MVP Profile 0.3** across two standalone static web sites hosted cleanly on GitHub Pages:
1. **CareMesh Community Clinic (`https://briantrivo.github.io/caremesh-agentic-web/`):** Publishes `agent-manifest.json` and `caremesh_clinic.network.json` (`clinic_concierge`, `symptom_triage_advisor`, `coverage_estimator`). Visitors filter clinicians by specialty/language/ADA access, view CRUSE v1 itemized cost comparison bar charts, trigger red-flag 911 safety guardrails, and book/cancel visits using `website_*` actions synced directly with the page form.
2. **Linked Peer Site — CareMesh Community Pharmacy (`.../pharmacy/`):** Publishes its own manifest and `caremesh_pharmacy.network.json` so Clinic agents can check live generic vs. brand medication cash prices, screen drug interactions, and reserve pickup holds across sites.

### Built With & Conformance Highlights
- **Data-Only Specifications:** Neuro SAN JSON + HOCON network graphs (`caremesh_clinic.network.json`, `caremesh_clinic.hocon`), `links.json`, `.well-known/nsdeploy.json`, `.well-known/agent.json`, and `bridge/action-bridge.html`.
- **In-Browser Execution + BYOK Inference:** Self-contained `runtime/oaw-runtime.js` supports Mozilla Otari / OpenAI-compatible BYOK keys stored strictly in `sessionStorage` under a tight CSP policy—plus a built-in **$0 Zero-Key Grounded Mode** so any judge can evaluate every tool call immediately.
- **Security & Trust Boundaries:**
  - `irreversible` action gates (`book_appointment`, `cancel_appointment`, `reserve_pickup`) block execution until the visitor explicitly clicks **Approve**.
  - `peer_policy.mode: "closed"` rejects untrusted origins before raising any prompt.
  - **`sly_data` PII Firewall** automatically redacts emails, phone numbers, patient names, member IDs, and API keys inside the 140-character Peer Consent Card before calling CareMesh Pharmacy.
- **Verification:** `12/12` automated Node conformance tests pass (`npm test`), zero external runtime npm dependencies.
