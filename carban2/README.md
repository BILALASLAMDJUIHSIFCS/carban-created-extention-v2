# ExactMotion Cloner v2.0 (Chrome Extension — Manifest V3)

Production-grade Chrome Extension to capture any live website section 1:1 — including **DOM, resolved assets, CSS custom properties, `@keyframes`, manual & automatic scroll-scrub physics, sticky-pinned sections, inner scrollable / arc-list containers, hover cascades, 3D tilt, magnetic pull, and 60fps spring/tween telemetry** — into a deterministic LLM prompt or standalone `.html` clone.

## Installation (Chrome / Brave / Edge / Arc)

1. Extract this `.zip` archive into a folder on your computer.
2. Open `chrome://extensions` in your browser.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the extracted folder (the folder containing `manifest.json`).

## How to Capture Hover & Scroll Animations

1. Navigate to any website (e.g. `santalarch.com/#philosophy`, `pro.reactbits.dev/docs/components/arc-list`, `wearebulletproof.com`, `grail-app.com`) and click the **ExactMotion Cloner** icon (or press `Alt+Shift+E`).
2. Hover over the target section (`↑` / `↓` arrow keys step up to parent `<section>` or down to child) and **Click** to lock & start **Live 60fps Capture**.
3. **Interact naturally** inside the dashed green outline:
   - **Scroll manually** up and down (or scroll inner lists / wheel-driven components like Arc-List) — watch the real-time **Scroll Range Bar** fill up in the bottom-right HUD.
   - **Hover** buttons, cards, list entries, or move your cursor across 3D-tilt / magnetic elements.
   - Optional: Click **⚡ Auto-Scroll** or **⚡ Auto-Hover** in the HUD to run automated sweeps alongside your manual interactions.
4. Click **✓ Finish & Copy AI Prompt** (or press `Alt+Shift+S`).
5. Paste the compiled Markdown prompt into your AI coding assistant (Claude, Cursor, ChatGPT, Gemini) for a 1:1 standalone HTML reconstruction, or click **⬇ Standalone .html** for an instant snapshot!
