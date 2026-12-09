---
name: hi0-desktop
description: Recipes and best practices for controlling the live Hi0 120 FPS pure Wayland desktop via Hi0 0.2.0 Code Mode (`hi0_search`, `hi0_execute`, `hi0_screenshot`, `human_takeover`).
---

# Hi0 Desktop Operating Guide

## 1. Session Bootstrap
At the start of a desktop task:
1. Call `eve__search({ query: "hi0" })` to discover the `hi0` MCP tools.
2. Call `hi0__hi0_search({ query: "apps windows recipes" })` once to get the exact current `hi0` Python SDK method signatures and running windows.

## 2. Launching Visible GUI Apps
Inside `hi0__hi0_execute` (Python):
- Always call `hi0.phase("...")`, `hi0.deliver(path, "...")`, `hi0_execute(title="...")`, and `declare.*` strictly in the **exact same language** as the user's prompt (100% English with zero Chinese characters when the user wrote in English; Simplified Chinese when the user wrote in Chinese).
- Open web URLs or local HTML artifacts directly in Chromium (`file:///workspace/...`) so the user sees them live.
- **Window actions & default sizing**: `hi0.app.window("navigate", app="chromium", url="file:///workspace/...")` is **ONLY for Chromium URLs** (never call `"navigate"` on `gimp`, `vscode`, or LibreOffice — use `hi0.app.window("focus", app=...)`). Do **NOT** pass `layout="left"` or `layout="right"` unless the user explicitly asks to split-screen tile — let Hi0's Agent Stage size each window cleanly at its default widescreen proportion.
- **Reserved ports**: Never open `http://127.0.0.1:8080` or `http://localhost:8080` in Chromium and never bind preview servers to `8080` (`8080` is Hi0's own desktop console; `48080`/`48081` are internal daemons). Use `file:///workspace/...` for static HTML or ports like `4173` / `5173` for HTTP servers.
- Open files in real native Wayland apps (`vscode`, `canvas`, `libreoffice-calc`, `libreoffice-writer`, `gimp`, `foot`, `nautilus`).
- **Crisp self-contained HTML demos**: For interactive HTML animations or briefings, use single-file HTML with clean CSS, SVG, or lightweight Canvas 2D motion (no heavy external bundles or WebGL) and publish the `.html` via `hi0.deliver(...)` so Hi0 Quick Look renders it smoothly in the viewer's browser.
- **Co-drawing on `canvas`**: Launch `canvas` (`hi0.app.launch("canvas")`), inspect its bounds, and sketch an inventive opening scene or character (be playful and original—e.g., a curious cat, cozy cottage, tiny rocket, whale, robot, or café table rather than a cliché symmetric butterfly) using smooth `hi0.ui.pointer("stroke", ...)` strokes while leaving clear open space for the user, then call `hi0__human_takeover` so they can add their part. After handback, capture a screenshot to inspect what they drew and add complementary details to tie the artwork together.
- **GIMP 3.0 live photo retouching**: Copy the source photo (e.g. `/workspace/input/night-heron.jpg` or any user-uploaded photo) to `/workspace/out/<stem>-retouched.jpg`, launch GIMP immediately (`hi0.app.launch("gimp", args=[out_path])`), and pass `includeScreenshot: true` so you **actually inspect the photo visually first** and diagnose what holds it back (edge distractions/framing, subject shadow/light, flat color/mood, contrast). Then apply bold, clearly visible yet natural edits live inside GIMP (e.g. crop/reframe if it improves composition, plus `Colors` dialogs such as `Shadows-Highlights`, `Exposure`, `Brightness-Contrast`, `Color Temperature`, `Saturation` via `hi0.ui.observe(app="gimp", channel="atspi")` + `hi0.ui.act`), export via `File → Overwrite`, visually confirm the upgrade is unmistakable at a glance (`includeScreenshot: true`), and call `hi0.deliver(out_path, "<clear title>")` ONLY on the final retouched shot (never synthetic side-by-side collages, and avoid timid +2% micro-tweaks that look identical to the raw shot).
- **LibreOffice Calc → Writer report**: Build a clean `.xlsx` financial workbook with formulas and an embedded chart (via `openpyxl`), generate a matching formatted `.docx` report (via `python-docx` + a crisp `matplotlib` chart), open both in `libreoffice-calc` and `libreoffice-writer` at their default window sizes (no forced `left`/`right` split), optionally export the report to `.pdf` via `soffice --headless --convert-to pdf`, and call `hi0.deliver(...)` on the final deliverables.

## 3. Visual QA & Deliverables
- Use `includeScreenshot: true` on the final `hi0__hi0_execute` call (or call `hi0__hi0_screenshot`) to verify layout, typography, and rendering with vision.
- Save final deliverables under `/workspace/out/` and register each with `hi0.deliver(path, title)`.

## 4. Human Takeover Handoff
- When human intervention is needed (login, 2FA, CAPTCHA, creative sign-off, or requested takeover), call `hi0__human_takeover({ reason: "...", kind: "review" })`.
- Once `status === "handed_back"`, re-observe the live window (`hi0.ui.observe(...)`) because the Hi0 `epoch` incremented and prior element refs are invalidated.
