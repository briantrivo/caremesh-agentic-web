import asyncio
import os
import shutil
import subprocess
import time
import urllib.request
from pathlib import Path

import edge_tts
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DEMO_DIR = Path(__file__).resolve().parent
FRAMES_DIR = DEMO_DIR / "frames"
AUDIO_DIR = DEMO_DIR / "audio"
SCREENSHOTS_DIR = ROOT / "screenshots"
OUTPUT_MP4 = DEMO_DIR / "caremesh_oaw_demo_1080p.mp4"
PORT = 18795
BASE_URL = f"http://127.0.0.1:{PORT}"

FONT_BOLD = "C:/Windows/Fonts/segoeuib.ttf"
FONT_REG = "C:/Windows/Fonts/segoeui.ttf"
FONT_MONO = "C:/Windows/Fonts/consola.ttf"


def get_font(path: str, size: int):
    if os.path.exists(path):
        return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_intro_card(path: Path):
    w, h = 1920, 1080
    img = Image.new("RGB", (w, h), (5, 18, 23))
    d = ImageDraw.Draw(img)

    for x in range(0, w, 80):
        d.line([(x, 0), (x, h)], fill=(11, 32, 40), width=1)
    for y in range(0, h, 80):
        d.line([(0, y), (w, y)], fill=(11, 32, 40), width=1)

    d.rounded_rectangle([90, 90, w - 90, h - 90], radius=28, fill=(11, 30, 37), outline=(52, 211, 153), width=3)
    d.rounded_rectangle([160, 165, 920, 225], radius=30, fill=(10, 46, 40), outline=(52, 211, 153), width=2)
    d.text((195, 179), "OPEN AGENTIC WEB CHALLENGE — MVP PROFILE 0.3", font=get_font(FONT_BOLD, 22), fill=(52, 211, 153))

    d.text((160, 275), "CareMesh Agentic Web", font=get_font(FONT_BOLD, 92), fill=(240, 253, 244))
    d.text(
        (160, 396),
        "Portable In-Browser Clinic & Peer Pharmacy Multi-Agent Mesh",
        font=get_font(FONT_BOLD, 38),
        fill=(56, 189, 248),
    )
    d.text(
        (160, 450),
        "Data-Only Network Manifests, Consent-Gated Actions, CRUSE UI & sly_data Firewall",
        font=get_font(FONT_REG, 32),
        fill=(203, 213, 225),
    )

    pillars = [
        ("1. Data-Only Manifests", "Publishes agent-manifest.json & resolved Neuro SAN JSON/HOCON with closed allowed_peers."),
        ("2. Zero-Key & BYOK Otari", "Runs in visitor browser using Mozilla Otari BYOK or built-in deterministic fallback ($0 host cost)."),
        ("3. Effect Consent Guard", "Blocks all irreversible website_book_appointment calls until explicit visitor confirmation."),
        ("4. Cross-Site sly_data Wall", "Connects CareMesh Clinic to peer Pharmacy while stripping email, phone & names before exit."),
    ]
    bx, by = 160, 555
    bw, bh = 760, 150
    for idx, (title, desc) in enumerate(pillars):
        col = idx % 2
        row = idx // 2
        x0 = bx + col * (bw + 40)
        y0 = by + row * (bh + 28)
        d.rounded_rectangle([x0, y0, x0 + bw, y0 + bh], radius=18, fill=(16, 42, 51), outline=(29, 74, 87), width=2)
        d.text((x0 + 28, y0 + 24), title, font=get_font(FONT_BOLD, 26), fill=(52, 211, 153))
        d.text((x0 + 28, y0 + 68), desc[:62], font=get_font(FONT_REG, 21), fill=(226, 232, 240))
        if len(desc) > 62:
            d.text((x0 + 28, y0 + 96), desc[62:], font=get_font(FONT_REG, 21), fill=(226, 232, 240))

    d.text(
        (160, 932),
        "Live Site: https://briantrivo.github.io/caremesh-agentic-web/   |   Static HTML + JS + JSON",
        font=get_font(FONT_MONO, 22),
        fill=(148, 163, 184),
    )
    img.save(path)


def draw_outro_card(path: Path):
    w, h = 1920, 1080
    img = Image.new("RGB", (w, h), (5, 18, 23))
    d = ImageDraw.Draw(img)

    d.rounded_rectangle([90, 90, w - 90, h - 90], radius=28, fill=(11, 30, 37), outline=(56, 189, 248), width=3)
    d.rounded_rectangle([160, 160, 740, 220], radius=30, fill=(10, 46, 40), outline=(52, 211, 153), width=2)
    d.text((195, 174), "12/12 MVP 0.3 CONFORMANCE TESTS PASS", font=get_font(FONT_BOLD, 22), fill=(52, 211, 153))

    d.text((160, 260), "Open Agents. User Keys. Zero Servers.", font=get_font(FONT_BOLD, 66), fill=(240, 253, 244))

    boxes = [
        ("Two Linked Open Sites", "CareMesh Community Clinic + standalone CareMesh Pharmacy with live peer invocation."),
        ("Strict Trust Boundaries", "Closed allowed_peers allowlist, origin-checked bridge & automatic sly_data redaction."),
        ("12/12 Node Tests Passing", "Verifies irreversible action refusal/approval, redaction, CRUSE charts & CORS headers."),
        ("Deploy Anywhere Static", "Zero backend runtimes or database lock-in; runs straight off GitHub Pages over HTTPS."),
    ]
    bx, by = 160, 410
    bw, bh = 760, 165
    for idx, (title, desc) in enumerate(boxes):
        col = idx % 2
        row = idx // 2
        x0 = bx + col * (bw + 40)
        y0 = by + row * (bh + 32)
        d.rounded_rectangle([x0, y0, x0 + bw, y0 + bh], radius=18, fill=(16, 42, 51), outline=(56, 189, 248), width=2)
        d.text((x0 + 28, y0 + 26), title, font=get_font(FONT_BOLD, 28), fill=(125, 211, 252))
        d.text((x0 + 28, y0 + 76), desc[:58], font=get_font(FONT_REG, 22), fill=(226, 232, 240))
        if len(desc) > 58:
            d.text((x0 + 28, y0 + 108), desc[58:], font=get_font(FONT_REG, 22), fill=(226, 232, 240))

    d.rounded_rectangle([160, 825, w - 160, 935], radius=18, fill=(8, 24, 32), outline=(52, 211, 153), width=2)
    d.text((195, 848), "GitHub Repo:  https://github.com/briantrivo/caremesh-agentic-web", font=get_font(FONT_MONO, 25), fill=(186, 230, 253))
    d.text((195, 888), "Live Portal:  https://briantrivo.github.io/caremesh-agentic-web/", font=get_font(FONT_MONO, 25), fill=(52, 211, 153))
    img.save(path)


def capture_live_screenshots():
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)
    SCREENSHOTS_DIR.mkdir(parents=True, exist_ok=True)
    draw_intro_card(FRAMES_DIR / "00_intro.png")
    draw_outro_card(FRAMES_DIR / "05_outro.png")

    env = os.environ.copy()
    env["PORT"] = str(PORT)
    print("  -> launching local static CORS server...", flush=True)
    server = subprocess.Popen(
        ["node", "scripts/dev_server.mjs"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        for _ in range(30):
            if server.poll() is not None:
                raise RuntimeError(f"Static server exited early with code {server.returncode}")
            try:
                with opener.open(f"{BASE_URL}/agent-manifest.json", timeout=2) as resp:
                    if resp.status == 200:
                        break
            except Exception:
                time.sleep(0.2)
        else:
            raise RuntimeError("Static server failed to bind")
        print("  -> server ready, launching Playwright...", flush=True)

        with sync_playwright() as p:
            browser = None
            for channel in ("msedge", "chrome", None):
                try:
                    kwargs = {"headless": True, "timeout": 15000}
                    if channel:
                        kwargs["channel"] = channel
                    browser = p.chromium.launch(**kwargs)
                    break
                except Exception:
                    continue
            if browser is None:
                raise RuntimeError("No Chromium/Edge/Chrome browser available")

            page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1.5)
            page.set_default_timeout(20000)
            page.goto(BASE_URL, wait_until="networkidle")
            page.wait_for_function("() => document.querySelectorAll('#rosterBody tr').length >= 4")

            # 01: Provider search (Vietnamese + ADA step-free)
            print("  -> capturing 01_clinic_overview...", flush=True)
            page.click("#chip-provider")
            page.wait_for_function("() => document.querySelectorAll('#chatBox .msg').length >= 3")
            page.wait_for_timeout(400)
            p1 = FRAMES_DIR / "01_clinic_overview.png"
            page.screenshot(path=str(p1))
            shutil.copy2(p1, SCREENSHOTS_DIR / "01_clinic_overview.png")

            # 02: CRUSE Cost Chart + Itemized Fee Table
            print("  -> capturing 02_cruse_cost_chart...", flush=True)
            page.click("#chip-cost")
            page.wait_for_function("() => document.querySelectorAll('#chatBox svg rect').length >= 4")
            page.wait_for_timeout(400)
            p2 = FRAMES_DIR / "02_cruse_cost_chart.png"
            page.screenshot(path=str(p2))
            shutil.copy2(p2, SCREENSHOTS_DIR / "02_cruse_cost_chart.png")

            # 03: Irreversible Booking Confirmation Modal
            print("  -> capturing 03_irreversible_confirm...", flush=True)
            page.click("#chip-book")
            page.wait_for_selector("#consentModal.open")
            page.wait_for_timeout(400)
            p3 = FRAMES_DIR / "03_irreversible_confirm.png"
            page.screenshot(path=str(p3))
            shutil.copy2(p3, SCREENSHOTS_DIR / "03_irreversible_confirm.png")
            page.click("#btnConsentApprove")
            page.wait_for_function("() => !document.getElementById('consentModal').classList.contains('open')")
            page.wait_for_timeout(300)

            # 04: Cross-Site Peer Pharmacy Consent Card + sly_data Stripping
            print("  -> capturing 04_peer_pharmacy_consent...", flush=True)
            page.click("#chip-peer")
            page.wait_for_selector("#consentModal.open")
            page.wait_for_timeout(400)
            p4 = FRAMES_DIR / "04_peer_pharmacy_consent.png"
            page.screenshot(path=str(p4))
            shutil.copy2(p4, SCREENSHOTS_DIR / "04_peer_pharmacy_consent.png")
            page.click("#btnConsentApprove")
            page.wait_for_function("() => !document.getElementById('consentModal').classList.contains('open')")

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()


SCENES = [
    (
        "00_intro.png",
        "Welcome to CareMesh, an open agentic clinic and pharmacy mesh built for the Open Agentic Web Challenge "
        "on Microsoft, Mozilla Otari, MIT NANDA, and Cognizant's MVP Profile zero point three.",
    ),
    (
        "01_clinic_overview.png",
        "CareMesh runs as a pure static site with zero backend servers. The browser loads our public agent manifest and network graph, "
        "allowing visitors to filter clinicians by language and step-free accessibility using either their own BYOK router or Zero-Key mode.",
    ),
    (
        "02_cruse_cost_chart.png",
        "When comparing sliding-scale discounts against self-pay visits, the agent calls typed website actions and renders structured CRUSE UI components, "
        "including an itemized table and live SVG bar chart grounded in clinic pricing data.",
    ),
    (
        "03_irreversible_confirm.png",
        "Crucially, actions like booking an appointment are marked irreversible in site-actions dot js. "
        "Our browser runtime blocks execution and raises a visitor confirmation card before anything changes on the page.",
    ),
    (
        "04_peer_pharmacy_consent.png",
        "Here, CareMesh Clinic consults our standalone peer site, CareMesh Pharmacy, to verify generic Amoxicillin stock. "
        "Notice how our sly-data firewall automatically strips the visitor's name, email, and phone number in the cross-origin consent card before leaving the origin.",
    ),
    (
        "05_outro.png",
        "CareMesh passes all twelve Open Agentic Web conformance tests, deploys cleanly on GitHub Pages, and empowers users with open agents and their own keys. "
        "Thank you for watching.",
    ),
]


async def synth_audio():
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    for idx, (_, script_text) in enumerate(SCENES):
        mp3_path = AUDIO_DIR / f"scene_{idx:02d}.mp3"
        comm = edge_tts.Communicate(script_text, "en-US-AndrewNeural", rate="+6%")
        await comm.save(str(mp3_path))


def ffprobe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def render_video():
    seg_files = []
    for idx, (img_name, _) in enumerate(SCENES):
        img_path = FRAMES_DIR / img_name
        mp3_path = AUDIO_DIR / f"scene_{idx:02d}.mp3"
        seg_path = FRAMES_DIR / f"seg_{idx:02d}.mp4"
        dur = ffprobe_duration(mp3_path) + 0.5

        cmd = [
            "ffmpeg",
            "-y",
            "-loop",
            "1",
            "-i",
            str(img_path),
            "-i",
            str(mp3_path),
            "-t",
            f"{dur:.2f}",
            "-vf",
            "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-profile:v",
            "high",
            "-tune",
            "stillimage",
            "-r",
            "30",
            "-video_track_timescale",
            "30000",
            "-c:a",
            "aac",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-b:a",
            "192k",
            "-shortest",
            str(seg_path),
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        seg_files.append(seg_path)

    concat_list = FRAMES_DIR / "concat.txt"
    concat_list.write_bytes(("\n".join(f"file '{p.as_posix()}'" for p in seg_files)).encode("utf-8"))

    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_list),
            "-c",
            "copy",
            "-movflags",
            "+faststart",
            str(OUTPUT_MP4),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


if __name__ == "__main__":
    print("[1/3] Capturing live UI screenshots + intro/outro cards...")
    capture_live_screenshots()
    print("[2/3] Synthesizing AI narration (en-US-AndrewNeural)...")
    asyncio.run(synth_audio())
    print("[3/3] Rendering 1080p MP4 with ffmpeg...")
    render_video()
    total_dur = ffprobe_duration(OUTPUT_MP4)
    size_mb = OUTPUT_MP4.stat().st_size / (1024 * 1024)
    print(f"DONE: {OUTPUT_MP4} | duration={total_dur:.2f}s | size={size_mb:.2f} MB")
