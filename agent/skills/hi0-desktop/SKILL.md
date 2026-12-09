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
- **Co-drawing on `canvas`**: Launch `canvas` (`hi0.app.launch("canvas")`), inspect its bounds, draw expressive strokes on one half using `hi0.ui.pointer(...)` (drag paths across canvas coordinates), then call `hi0__human_takeover` so the user draws the other half. After handback, capture a screenshot to inspect their drawing and finish or add complementary details.
- **GIMP 3.0 live GUI photo retouching (FAST, VISUAL-FIRST, 2 `hi0_execute` calls total)**:
  - **NEVER** retouch behind GIMP's back with sprawling headless numpy/Pillow DSP pipelines or ASCII edge maps while leaving the desktop blank! Do the actual retouching **visibly inside GIMP 3.0's real UI** via AT-SPI2 so the viewer watches the image transform live at 120 FPS:
  1. **Step 1 — Copy & open immediately in GIMP**: Copy the source photo (e.g. `/workspace/input/night-heron.jpg` or a user-uploaded photo) to `/workspace/out/<stem>-retouched.jpg` (leaving `/workspace/input/` untouched), then **immediately** call `hi0.app.launch("gimp", args=[out_path])` and wait until GIMP's window appears (~2–4s, plus `hi0.ui.wait(1500)` for menus). Optionally print 3 quick stats (size, mean brightness, shadow/highlight fractions) in 5 lines of Python to pick tasteful values.
  2. **Step 2 — Apply 2–3 live adjustments in GIMP's `Colors` menu via AT-SPI2**:
     - Open menu: `obs = hi0.ui.observe(app="gimp", channel="atspi", query="Colors")`, click the `Colors` menu node (`hi0.ui.act("click", ref=..., channel="atspi")`), wait `400ms`, then observe & click **`Shadows-Highlights`** (to lift dark shadows cleanly while recovering bright highlights), **`Brightness-Contrast`**, and optionally **`Saturation`** (or **`Color Temperature`**).
     - Inside each open dialog, run `dlg = hi0.ui.observe(app="gimp", channel="atspi", max_nodes=120)`, find spin/slider/scale/text controls by case-insensitive `name` substring (e.g. `"shadows"`, `"highlights"`, `"brightness"`, `"contrast"`, `"scale"`), set tasteful natural values via `hi0.ui.act("fill", ref=..., text="...", channel="atspi")` (pause ~500ms so the viewer sees the live canvas update), then click the **`OK`** button (`name == "ok"` and `"button"` in `role`).
     - Keep adjustments natural and photographic (e.g., for twilight wildlife like `night-heron.jpg`: `Shadows` around `45`–`55`, `Highlights` around `-15` to `-25`, subtle `Brightness` `0.06`–`0.12`, `Contrast` `0.08`–`0.15`, `Saturation` scale `1.10`–`1.18` — crisp feather detail and balanced water light without artificial oversaturation).
  3. **Step 3 — Export straight from GIMP & deliver**:
     - Click **`File`** menu (`query="File"`) → click **`Overwrite <filename>`** (`query="Overwrite"`), wait `1500ms` (if a JPEG Export dialog pops up, click its `Export` button or press `Return`), confirm `os.path.getmtime(out_path)` updated, and call `hi0.deliver(out_path, "<clear title>")` ONLY on the final retouched photograph (NEVER create synthetic side-by-side before/after collages).
- **LibreOffice Calc → Writer report**: Build a clean `.xlsx` financial workbook with formulas and an embedded chart (via `openpyxl`), generate a matching formatted `.docx` report (via `python-docx` + a crisp `matplotlib` chart), open both in `libreoffice-calc` and `libreoffice-writer` at their default window sizes (no forced `left`/`right` split), optionally export the report to `.pdf` via `soffice --headless --convert-to pdf`, and call `hi0.deliver(...)` on the final deliverables.

## 3. Visual QA & Deliverables
- Use `includeScreenshot: true` on the final `hi0__hi0_execute` call (or call `hi0__hi0_screenshot`) to verify layout, typography, and rendering with vision.
- Save final deliverables under `/workspace/out/` and register each with `hi0.deliver(path, title)`.

## 4. Human Takeover Handoff
- When human intervention is needed (login, 2FA, CAPTCHA, creative sign-off, or requested takeover), call `hi0__human_takeover({ reason: "...", kind: "review" })`.
- Once `status === "handed_back"`, re-observe the live window (`hi0.ui.observe(...)`) because the Hi0 `epoch` incremented and prior element refs are invalidated.
