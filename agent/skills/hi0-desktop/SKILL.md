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
- **GIMP 3.0 live GUI photo retouching (FAST, VISUAL-FIRST — HARD CAP: 2–3 `hi0_execute` calls total, ~50–75s)**:
  - **NEVER** retouch behind GIMP's back with headless numpy/Pillow pipelines or ASCII edge maps, and **NEVER** run iterative undo/rebuild/re-export loops (no v1→v2→v3 histogram tuning!). Do **ONE** clean 2-pass retouch directly inside GIMP 3.0's real UI via AT-SPI2, export once, deliver, and finish immediately:
  1. **Call 1 — Copy, open in GIMP, and apply Pass 1 (`Colors → Shadows-Highlights`)**:
     - Copy the source photo (e.g. `/workspace/input/night-heron.jpg` or a user-uploaded photo) to `/workspace/out/<stem>-retouched.jpg`, then **immediately** call `hi0.app.launch("gimp", args=[out_path])` and poll `hi0.app.list()` until GIMP's window appears, plus `hi0.ui.wait(1500)`.
     - **CRITICAL AT-SPI2 menu rule**: ALWAYS pass `query=` when finding menu items (`query="Colors"`, `query="Shadows-Highlights"`, `query="Brightness-Contrast"`, `query="Saturation"`, `query="File"`, `query="Overwrite"`, `query="OK"`) and guard matches safely with `next(..., None)` — NEVER scan the full GIMP tree without `query` (GIMP's tree is huge and drops top menus when truncated).
     - **CRITICAL GIMP 3.0 dialog slider rule**: In GIMP 3.0 GEGL dialogs, `spin button` controls often have empty `name`s (separate from their `label` nodes). Fetch `dlg = hi0.ui.observe(app="gimp", channel="atspi", max_nodes=180)` and sort `spin button` nodes top-to-bottom by `y` (or pair each `spin button` to the nearest `label` with matching `y`):
       - In `Colors → Shadows-Highlights`: 1st `spin button` = `Shadows` (set e.g. `"55"` to lift dark bird feathers), 2nd `spin button` = `Highlights` (set e.g. `"-20"` to tame water glare). Fill via `hi0.ui.act("fill", ref=..., text=..., channel="atspi")`, pause `600ms` so the viewer sees the live canvas change, then click `OK` (`query="OK"`).
  2. **Call 2 — Apply Pass 2 (`Colors → Brightness-Contrast` or `Saturation`), export once via `File → Overwrite`, and deliver**:
     - Open `Colors` (`query="Colors"`) → `Brightness-Contrast` (`query="Brightness"`): 1st `spin button` = `Brightness` (e.g. `"0.06"`), 2nd = `Contrast` (e.g. `"0.12"`), pause `500ms`, click `OK`. (Optionally also `Colors → Saturation` with 1st `spin button` `Scale` = `"1.12"` → `OK`.)
     - Click **`File`** (`query="File"`) → **`Overwrite <filename>`** (`query="Overwrite"`), wait `1500ms` (if an Export dialog appears, click `Export` or press `Return`), verify `os.path.getmtime(out_path)` updated, call `hi0.deliver(out_path, "<clear title>")` ONLY on the final retouched photo (NEVER side-by-side collages), and **STOP immediately** — do NOT run follow-up histogram loops or undo/rebuild the edit stack!
- **LibreOffice Calc → Writer report**: Build a clean `.xlsx` financial workbook with formulas and an embedded chart (via `openpyxl`), generate a matching formatted `.docx` report (via `python-docx` + a crisp `matplotlib` chart), open both in `libreoffice-calc` and `libreoffice-writer` at their default window sizes (no forced `left`/`right` split), optionally export the report to `.pdf` via `soffice --headless --convert-to pdf`, and call `hi0.deliver(...)` on the final deliverables.

## 3. Visual QA & Deliverables
- Use `includeScreenshot: true` on the final `hi0__hi0_execute` call (or call `hi0__hi0_screenshot`) to verify layout, typography, and rendering with vision.
- Save final deliverables under `/workspace/out/` and register each with `hi0.deliver(path, title)`.

## 4. Human Takeover Handoff
- When human intervention is needed (login, 2FA, CAPTCHA, creative sign-off, or requested takeover), call `hi0__human_takeover({ reason: "...", kind: "review" })`.
- Once `status === "handed_back"`, re-observe the live window (`hi0.ui.observe(...)`) because the Hi0 `epoch` incremented and prior element refs are invalidated.
