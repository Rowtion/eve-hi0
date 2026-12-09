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
- **Zero-custody authentication & login walls (CRITICAL)**: Whenever you encounter **any** sign-in screen (such as Swag Labs at `https://www.saucedemo.com/` or any password/OAuth/2FA form), **NEVER** type usernames or passwords yourself—even if demo/test credentials are printed on the page. Always leave the login page visible in Chromium and immediately call `hi0__human_takeover({ kind: "login", reason: "<short friendly prompt telling the user to sign in and click ✓ when done>" })` so the human authenticates directly without ever sharing credentials with the agent. After handback, re-observe (`hi0.ui.observe(...)`) and complete the post-login steps via real visible clicks (`hi0.ui.act` / `hi0.ui.pointer`), then visually verify the final state (e.g., Cart page) with `includeScreenshot: true`.
- **Excalidraw architecture diagrams (`https://excalidraw.com`)**: Launch `https://excalidraw.com` in Chromium (`hi0.app.launch("chromium", ["https://excalidraw.com"])`), dismiss any welcome overlay, and drive **every** Excalidraw action consistently with `channel="cdp"` (viewport-local coordinates—never mix CDP coordinates with compositor desktop coordinates). Select tools via real toolbar clicks or single-key shortcuts (`2` Rectangle, `3` Diamond, `4` Ellipse, `5` Arrow, `8` Text—avoid `9` Insert Image which opens an OS file dialog; press `Escape` if any file picker appears). Draw shapes with `hi0.ui.pointer("drag", channel="cdp", x=x1, y=y1, endX=x2, endY=y2)`, style colors in the left panel, press `Enter` while the shape is selected to type its centered label, then press `Escape` twice before selecting the next tool. Always verify visually with `includeScreenshot: true` right after drawing the first row of shapes and again after connecting arrows (confirming boxes, colors, labels, and arrows are all visibly present). To export the finished PNG cleanly without fighting Chromium's GTK save picker, either open `Export image` (`Ctrl+Shift+E`) → click `Copy to clipboard` → save via `wl-paste --type image/png > /workspace/out/<name>.png`, or press `Shift+1` (fit to view) and save a clean cropped screenshot to `/workspace/out/<name>.png`, then call `hi0.deliver(...)`.
- **GIMP 3.0 image editing (when requested or on user-uploaded images)**: Copy the source image to `/workspace/out/<stem>-edited.<ext>`, open it in GIMP (`hi0.app.launch("gimp", args=[out_path])`) with `includeScreenshot: true` to inspect it visually first, apply edits via GIMP's UI (`hi0.ui.observe(app="gimp", channel="atspi")` + `hi0.ui.act`) or Pillow as appropriate, export, and call `hi0.deliver(out_path, "<clear title>")` on the final image only.
- **LibreOffice Calc → Writer report**: Build a clean `.xlsx` financial workbook with formulas and an embedded chart (via `openpyxl`), generate a matching formatted `.docx` report (via `python-docx` + a crisp `matplotlib` chart), open both in `libreoffice-calc` and `libreoffice-writer` at their default window sizes (no forced `left`/`right` split), optionally export the report to `.pdf` via `soffice --headless --convert-to pdf`, and call `hi0.deliver(...)` on the final deliverables.

## 3. Visual QA & Deliverables
- Use `includeScreenshot: true` on the final `hi0__hi0_execute` call (or call `hi0__hi0_screenshot`) to verify layout, typography, and rendering with vision.
- Save final deliverables under `/workspace/out/` and register each with `hi0.deliver(path, title)`.

## 4. Human Takeover Handoff
- When human intervention is needed (any login/sign-in form, 2FA, CAPTCHA, approval, or requested takeover), call `hi0__human_takeover({ reason: "...", kind: "login" })` (or `"review"` / `"captcha"` / `"approval"` / `"payment"` — never pass `"other"`). Never enter credentials on the user's behalf—even demo credentials shown on screen.
- Once `status === "handed_back"`, re-observe the live window (`hi0.ui.observe(...)`) because the Hi0 `epoch` incremented and prior element refs are invalidated.
