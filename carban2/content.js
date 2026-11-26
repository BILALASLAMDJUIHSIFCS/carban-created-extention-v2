(function () {
  var NS = (globalThis.__ExactMotion = globalThis.__ExactMotion || {});
  if (NS.ContentControllerInstalled) return;
  NS.ContentControllerInstalled = true;

  var state = {
    mode: "IDLE", // IDLE | SELECTING | RECORDING | COMPLETED
    hoveredEl: null,
    childHistory: [],
    selectedRoot: null,
    recorder: null,
    bridgeData: null,
    lastCompiledPrompt: "",
    lastStandaloneHtml: "",
    lastSummary: null,
    rectTimer: null
  };

  var hostEl = null;
  var shadow = null;
  var highlightBox = null;
  var inspectLabel = null;
  var hudPanel = null;
  var toastEl = null;

  function ensureUI() {
    if (hostEl && hostEl.isConnected) return;
    hostEl = document.createElement("div");
    hostEl.id = "__exactmotion-host";
    hostEl.setAttribute("data-exactmotion-ui", "true");
    hostEl.style.cssText =
      "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483646;margin:0;padding:0;border:0;background:transparent;";
    shadow = hostEl.attachShadow({ mode: "open" });

    var style = document.createElement("style");
    style.textContent = [
      "* { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif; }",
      ".em-highlight {",
      "  position: fixed; pointer-events: none; z-index: 2147483646;",
      "  border: 2px solid #22d3ee; border-radius: 6px;",
      "  background: rgba(34, 211, 238, 0.07);",
      "  box-shadow: 0 0 0 1px rgba(15,23,42,0.5), 0 0 24px rgba(34,211,238,0.25);",
      "  transition: top 45ms linear, left 45ms linear, width 45ms linear, height 45ms linear;",
      "  display: none;",
      "}",
      ".em-highlight.recording {",
      "  border: 1.5px dashed #34d399;",
      "  background: transparent;",
      "  box-shadow: 0 0 0 1px rgba(16,185,129,0.25);",
      "  transition: none;",
      "}",
      ".em-label {",
      "  position: fixed; pointer-events: none; z-index: 2147483647;",
      "  background: rgba(9, 13, 22, 0.95); color: #f8fafc;",
      "  border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 8px;",
      "  padding: 6px 10px; font-size: 11.5px; line-height: 1.35;",
      "  box-shadow: 0 10px 28px rgba(0,0,0,0.45); backdrop-filter: blur(8px);",
      "  max-width: 420px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;",
      "  display: none;",
      "}",
      ".em-label-tag { color: #22d3ee; font-weight: 700; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }",
      ".em-label-dim { color: #94a3b8; margin-left: 6px; font-family: ui-monospace, monospace; }",
      ".em-label-hint { color: #cbd5e1; font-size: 10.5px; margin-top: 3px; opacity: 0.9; }",
      ".em-hud {",
      "  position: fixed; right: 18px; bottom: 18px; width: 356px;",
      "  pointer-events: auto; z-index: 2147483647;",
      "  background: rgba(10, 14, 23, 0.96); color: #f1f5f9;",
      "  border: 1px solid rgba(148, 163, 184, 0.24); border-radius: 14px;",
      "  padding: 14px; box-shadow: 0 20px 50px rgba(0,0,0,0.55);",
      "  backdrop-filter: blur(14px); display: none;",
      "}",
      ".em-hud-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }",
      ".em-hud-title { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 700; letter-spacing: 0.01em; }",
      ".em-dot { width: 8px; height: 8px; border-radius: 999px; background: #ef4444; box-shadow: 0 0 10px #ef4444; animation: emPulse 1.1s infinite ease-in-out; }",
      ".em-dot.done { background: #10b981; box-shadow: 0 0 10px #10b981; animation: none; }",
      "@keyframes emPulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.45; transform: scale(0.85); } }",
      ".em-badge { font-size: 10.5px; font-family: ui-monospace, monospace; color: #38bdf8; background: rgba(56,189,248,0.12); border: 1px solid rgba(56,189,248,0.28); padding: 2px 7px; border-radius: 999px; }",
      ".em-desc { font-size: 11px; color: #94a3b8; margin-bottom: 10px; line-height: 1.4; }",
      ".em-metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 10px; }",
      ".em-metric { background: rgba(30, 41, 59, 0.65); border: 1px solid rgba(148,163,184,0.14); border-radius: 8px; padding: 6px 8px; }",
      ".em-metric-k { font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8; }",
      ".em-metric-v { font-size: 13px; font-weight: 700; color: #f8fafc; font-family: ui-monospace, monospace; margin-top: 2px; }",
      ".em-scroll-wrap { background: rgba(30,41,59,0.55); border: 1px solid rgba(148,163,184,0.14); border-radius: 8px; padding: 7px 9px; margin-bottom: 10px; }",
      ".em-scroll-top { display: flex; justify-content: space-between; font-size: 10.5px; color: #cbd5e1; margin-bottom: 5px; font-family: ui-monospace, monospace; }",
      ".em-bar-bg { position: relative; height: 6px; background: rgba(15,23,42,0.9); border-radius: 999px; overflow: hidden; }",
      ".em-bar-cov { position: absolute; top: 0; bottom: 0; background: linear-gradient(90deg, #06b6d4, #8b5cf6); border-radius: 999px; }",
      ".em-bar-head { position: absolute; top: -1px; bottom: -1px; width: 3px; background: #ffffff; border-radius: 2px; }",
      ".em-btn-row { display: flex; gap: 6px; margin-top: 7px; }",
      ".em-btn {",
      "  flex: 1; border: 1px solid rgba(148,163,184,0.24); background: rgba(30,41,59,0.8); color: #e2e8f0;",
      "  border-radius: 8px; padding: 7px 9px; font-size: 11.5px; font-weight: 600; cursor: pointer;",
      "  transition: background 120ms ease, border-color 120ms ease, transform 80ms ease;",
      "  text-align: center;",
      "}",
      ".em-btn:hover { background: rgba(51,65,85,0.95); border-color: rgba(148,163,184,0.45); }",
      ".em-btn:active { transform: scale(0.98); }",
      ".em-btn-primary {",
      "  background: linear-gradient(135deg, #06b6d4, #6366f1); border-color: rgba(99,102,241,0.6); color: #ffffff;",
      "}",
      ".em-btn-primary:hover { background: linear-gradient(135deg, #0891b2, #4f46e5); border-color: #818cf8; }",
      ".em-btn-danger { flex: 0 0 auto; color: #fca5a5; border-color: rgba(239,68,68,0.3); background: rgba(127,29,29,0.28); }",
      ".em-toast {",
      "  position: fixed; top: 18px; left: 50%; transform: translateX(-50%);",
      "  pointer-events: none; z-index: 2147483647;",
      "  background: rgba(6, 78, 59, 0.96); color: #ecfdf5;",
      "  border: 1px solid rgba(52, 211, 153, 0.55); border-radius: 999px;",
      "  padding: 8px 16px; font-size: 12px; font-weight: 600;",
      "  box-shadow: 0 12px 30px rgba(0,0,0,0.4); display: none;",
      "}"
    ].join("\n");

    highlightBox = document.createElement("div");
    highlightBox.className = "em-highlight";

    inspectLabel = document.createElement("div");
    inspectLabel.className = "em-label";

    hudPanel = document.createElement("div");
    hudPanel.className = "em-hud";

    toastEl = document.createElement("div");
    toastEl.className = "em-toast";

    shadow.appendChild(style);
    shadow.appendChild(highlightBox);
    shadow.appendChild(inspectLabel);
    shadow.appendChild(hudPanel);
    shadow.appendChild(toastEl);

    (document.documentElement || document.body).appendChild(hostEl);
  }

  function showToast(msg, duration) {
    ensureUI();
    toastEl.textContent = msg;
    toastEl.style.display = "block";
    clearTimeout(toastEl._timer);
    toastEl._timer = setTimeout(function () {
      toastEl.style.display = "none";
    }, duration || 3200);
  }

  function updateHighlightRect(el, isRecordingMode) {
    if (!el || !el.isConnected) {
      if (highlightBox) highlightBox.style.display = "none";
      return;
    }
    var r = el.getBoundingClientRect();
    highlightBox.className = isRecordingMode ? "em-highlight recording" : "em-highlight";
    highlightBox.style.display = "block";
    highlightBox.style.top = Math.round(r.top) + "px";
    highlightBox.style.left = Math.round(r.left) + "px";
    highlightBox.style.width = Math.max(2, Math.round(r.width)) + "px";
    highlightBox.style.height = Math.max(2, Math.round(r.height)) + "px";

    if (!isRecordingMode) {
      var tag = el.tagName.toLowerCase();
      var idStr = el.id ? "#" + el.id : "";
      var cls =
        typeof el.className === "string" && el.className.trim()
          ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".")
          : "";
      inspectLabel.innerHTML =
        '<div><span class="em-label-tag">' +
        tag +
        idStr +
        cls +
        '</span><span class="em-label-dim">' +
        Math.round(r.width) +
        " × " +
        Math.round(r.height) +
        "px</span></div>" +
        '<div class="em-label-hint">Click to Lock & Record Hover/Scroll · [↑] Parent · [↓] Child · [Esc] Cancel</div>';
      inspectLabel.style.display = "block";
      var labelTop = r.top - 48;
      if (labelTop < 8) labelTop = Math.min(window.innerHeight - 54, r.bottom + 8);
      var labelLeft = Math.max(8, Math.min(window.innerWidth - 360, r.left));
      inspectLabel.style.top = Math.round(labelTop) + "px";
      inspectLabel.style.left = Math.round(labelLeft) + "px";
    } else {
      inspectLabel.style.display = "none";
    }
  }

  function requestMainWorldIntrospection(callback) {
    var reqId = "req_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
    var done = false;

    function onBridgeResponse(ev) {
      if (done) return;
      try {
        var parsed = typeof ev.detail === "string" ? JSON.parse(ev.detail) : ev.detail;
        if (parsed && parsed.requestId === reqId) {
          done = true;
          window.removeEventListener("__exactmotion_bridge_res__", onBridgeResponse);
          callback(parsed);
        }
      } catch (_) {}
    }

    window.addEventListener("__exactmotion_bridge_res__", onBridgeResponse);

    // Ask background service worker to execute pageBridge.js in MAIN world (CSP-proof!)
    try {
      chrome.runtime.sendMessage({ type: "INJECT_MAIN_BRIDGE" }, function () {
        void chrome.runtime.lastError;
        window.dispatchEvent(new CustomEvent("__exactmotion_bridge_req__", { detail: { requestId: reqId } }));
      });
    } catch (_) {
      window.dispatchEvent(new CustomEvent("__exactmotion_bridge_req__", { detail: { requestId: reqId } }));
    }

    // Fallback timeout so capture never hangs even if bridge is blocked
    setTimeout(function () {
      if (!done) {
        done = true;
        window.removeEventListener("__exactmotion_bridge_res__", onBridgeResponse);
        callback(null);
      }
    }, 650);
  }

  async function copyTextSafe(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "readonly");
        ta.style.cssText = "position:fixed;top:-9999px;left:-9999px;opacity:0;";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        ta.remove();
        return ok;
      } catch (_2) {
        return false;
      }
    }
  }

  function triggerFileDownload(filename, content, mimeType) {
    var blob = new Blob([content], { type: mimeType || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 2000);
  }

  // Selector Mode Handlers
  function onSelectPointerMove(ev) {
    if (state.mode !== "SELECTING") return;
    if (ev.target && ev.target.closest && ev.target.closest("#__exactmotion-host")) return;

    var el = document.elementFromPoint(ev.clientX, ev.clientY);
    if (!el || el === document.documentElement || el === document.body || el === hostEl) return;
    if (el !== state.hoveredEl) {
      state.hoveredEl = el;
      state.childHistory = [];
      updateHighlightRect(el, false);
    }
  }

  function onSelectClick(ev) {
    if (state.mode !== "SELECTING") return;
    if (ev.target && ev.target.closest && ev.target.closest("#__exactmotion-host")) return;
    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();

    var chosen = state.hoveredEl || document.elementFromPoint(ev.clientX, ev.clientY);
    if (!chosen) return;
    detachSelectorListeners();
    beginLiveRecording(chosen);
  }

  function onSelectKeyDown(ev) {
    if (state.mode === "SELECTING") {
      if (ev.key === "Escape") {
        ev.preventDefault();
        cancelAll();
      } else if (ev.key === "ArrowUp" && state.hoveredEl && state.hoveredEl.parentElement && state.hoveredEl.parentElement !== document.documentElement) {
        ev.preventDefault();
        state.childHistory.push(state.hoveredEl);
        state.hoveredEl = state.hoveredEl.parentElement;
        updateHighlightRect(state.hoveredEl, false);
      } else if (ev.key === "ArrowDown" && state.childHistory.length > 0) {
        ev.preventDefault();
        state.hoveredEl = state.childHistory.pop();
        updateHighlightRect(state.hoveredEl, false);
      } else if (ev.key === "Enter" && state.hoveredEl) {
        ev.preventDefault();
        detachSelectorListeners();
        beginLiveRecording(state.hoveredEl);
      }
    } else if (state.mode === "RECORDING" && ev.key === "Escape") {
      cancelAll();
    }
  }

  function attachSelectorListeners() {
    window.addEventListener("pointermove", onSelectPointerMove, true);
    window.addEventListener("click", onSelectClick, true);
    window.addEventListener("keydown", onSelectKeyDown, true);
  }

  function detachSelectorListeners() {
    window.removeEventListener("pointermove", onSelectPointerMove, true);
    window.removeEventListener("click", onSelectClick, true);
  }

  function startSelectorMode() {
    ensureUI();
    if (state.recorder && state.recorder.isRecording()) {
      state.recorder.stop();
    }
    clearInterval(state.rectTimer);
    state.mode = "SELECTING";
    state.hoveredEl = null;
    state.childHistory = [];
    hudPanel.style.display = "none";
    inspectLabel.style.display = "none";
    highlightBox.style.display = "none";

    attachSelectorListeners();
    showToast("Hover any section · Click to Lock & Record Hover/Scroll · [↑/↓] Adjust Parent", 3800);
  }

  function renderRecordingHUD() {
    hudPanel.style.display = "block";
    hudPanel.innerHTML = [
      '<div class="em-hud-header">',
      '  <div class="em-hud-title"><span class="em-dot"></span><span>LIVE MOTION CAPTURE</span></div>',
      '  <span class="em-badge" id="em-fps-badge">60 FPS · 0.0s</span>',
      "</div>",
      '<div class="em-desc">Now <b>hover</b> elements, <b>scroll manually</b> (up & down), or click inside the dashed green section. Every curve & cascade is being sampled at 60fps.</div>',
      '<div class="em-scroll-wrap">',
      '  <div class="em-scroll-top"><span id="em-scroll-src">Scroll Progress: 0%</span><span id="em-scroll-cov">Covered: 0%→0%</span></div>',
      '  <div class="em-bar-bg"><div class="em-bar-cov" id="em-bar-cov" style="left:0%;width:2%;"></div><div class="em-bar-head" id="em-bar-head" style="left:0%;"></div></div>',
      "</div>",
      '<div class="em-metrics">',
      '  <div class="em-metric"><div class="em-metric-k">Hovers</div><div class="em-metric-v" id="em-m-hovers">0</div></div>',
      '  <div class="em-metric"><div class="em-metric-k">Animated</div><div class="em-metric-v" id="em-m-anim">0</div></div>',
      '  <div class="em-metric"><div class="em-metric-k">Clicks</div><div class="em-metric-v" id="em-m-clicks">0</div></div>',
      "</div>",
      '<div class="em-btn-row">',
      '  <button class="em-btn" id="em-btn-autoscroll" title="Automatically sweep scroll across the section">⚡ Auto-Scroll</button>',
      '  <button class="em-btn" id="em-btn-autohover" title="Automatically probe interactive elements">⚡ Auto-Hover</button>',
      "</div>",
      '<div class="em-btn-row">',
      '  <button class="em-btn em-btn-primary" id="em-btn-finish">✓ Finish & Copy AI Prompt</button>',
      '  <button class="em-btn em-btn-danger" id="em-btn-cancel" title="Cancel">✕</button>',
      "</div>"
    ].join("");

    shadow.getElementById("em-btn-autoscroll").addEventListener("click", function (e) {
      e.stopPropagation();
      var btn = e.currentTarget;
      btn.textContent = "Sweeping Scroll...";
      btn.disabled = true;
      state.recorder.runAutoScrollSweep(function () {
        btn.textContent = "✓ Scroll Swept";
        btn.disabled = false;
      });
    });

    shadow.getElementById("em-btn-autohover").addEventListener("click", function (e) {
      e.stopPropagation();
      var btn = e.currentTarget;
      btn.textContent = "Probing Hovers...";
      btn.disabled = true;
      state.recorder.runAutoHoverProbe(function () {
        btn.textContent = "✓ Hovers Probed";
        btn.disabled = false;
      });
    });

    shadow.getElementById("em-btn-finish").addEventListener("click", function (e) {
      e.stopPropagation();
      finishCaptureAndCompile();
    });

    shadow.getElementById("em-btn-cancel").addEventListener("click", function (e) {
      e.stopPropagation();
      cancelAll();
    });
  }

  function updateRecordingHUD(st) {
    if (state.mode !== "RECORDING" || !shadow) return;
    var fpsEl = shadow.getElementById("em-fps-badge");
    var srcEl = shadow.getElementById("em-scroll-src");
    var covEl = shadow.getElementById("em-scroll-cov");
    var barCov = shadow.getElementById("em-bar-cov");
    var barHead = shadow.getElementById("em-bar-head");
    var mHov = shadow.getElementById("em-m-hovers");
    var mAnim = shadow.getElementById("em-m-anim");
    var mClk = shadow.getElementById("em-m-clicks");

    if (fpsEl) fpsEl.textContent = st.fps + " FPS · " + st.elapsedSec.toFixed(1) + "s";
    var curPct = Math.round(st.scrollProgress * 100);
    var minPct = Math.round(st.scrollMin * 100);
    var maxPct = Math.round(st.scrollMax * 100);
    var arrow = st.scrollDirection === "down" ? " ↓" : st.scrollDirection === "up" ? " ↑" : "";

    if (srcEl) srcEl.textContent = "Scroll: " + curPct + "%" + arrow + (st.wheelEvents > 0 ? " (+" + st.wheelEvents + " wheel)" : "");
    if (covEl) covEl.textContent = "Range: " + minPct + "%→" + maxPct + "%";
    if (barCov) {
      barCov.style.left = minPct + "%";
      barCov.style.width = Math.max(2, maxPct - minPct) + "%";
    }
    if (barHead) {
      barHead.style.left = Math.min(99, curPct) + "%";
    }
    if (mHov) mHov.textContent = String(st.hoverCount);
    if (mAnim) mAnim.textContent = String(st.animatedNodes);
    if (mClk) mClk.textContent = String(st.clickCount);
  }

  function beginLiveRecording(targetEl) {
    state.mode = "RECORDING";
    state.selectedRoot = targetEl;
    state.bridgeData = null;

    NS.Extractor.tagSubtree(targetEl);
    updateHighlightRect(targetEl, true);
    renderRecordingHUD();

    // Keep highlight outline synced while user scrolls manually!
    clearInterval(state.rectTimer);
    state.rectTimer = setInterval(function () {
      if (state.mode === "RECORDING" && state.selectedRoot) {
        updateHighlightRect(state.selectedRoot, true);
      }
    }, 50);

    // Introspect MAIN world GSAP/ScrollTrigger/Lenis/Framer Motion
    requestMainWorldIntrospection(function (bData) {
      state.bridgeData = bData;
    });

    state.recorder = NS.MotionRecorder.createRecorder(targetEl, {
      onStatusUpdate: updateRecordingHUD
    });
    state.recorder.start();

    try {
      chrome.runtime.sendMessage({ type: "CAPTURE_STATE_CHANGED", state: "RECORDING" }, function () {
        void chrome.runtime.lastError;
      });
    } catch (_) {}
  }

  async function finishCaptureAndCompile() {
    if (state.mode !== "RECORDING" || !state.selectedRoot || !state.recorder) return;

    clearInterval(state.rectTimer);
    var motionTelemetry = state.recorder.stop();
    var extraction = NS.Extractor.extractAll(state.selectedRoot);

    var prompt = NS.PromptBuilder.buildPrompt(extraction, motionTelemetry, state.bridgeData);
    var standaloneHtml = NS.PromptBuilder.buildStandaloneHtml(extraction, motionTelemetry);

    state.mode = "COMPLETED";
    state.lastCompiledPrompt = prompt;
    state.lastStandaloneHtml = standaloneHtml;
    state.lastSummary = {
      url: location.href,
      title: document.title,
      target: extraction.targetDescriptor,
      promptSizeKb: Math.round((prompt.length / 1024) * 10) / 10,
      scrollScrubs: motionTelemetry.scrollScrubAnimations.length,
      scrollReveals: motionTelemetry.scrollRevealAnimations.length,
      hovers: motionTelemetry.hoverInteractions.length,
      pointerEffects: motionTelemetry.pointerReactiveEffects.length,
      waapiCount: motionTelemetry.waapiAnimations.length,
      timestamp: new Date().toISOString()
    };

    var copied = await copyTextSafe(prompt);

    // Save latest capture to chrome.storage.local so popup has immediate access
    try {
      chrome.storage.local.set({
        exactMotionLastCapture: {
          summary: state.lastSummary,
          prompt: prompt.length < 1800000 ? prompt : prompt.slice(0, 1800000),
          standaloneHtml: standaloneHtml.length < 1800000 ? standaloneHtml : ""
        }
      });
      chrome.runtime.sendMessage({ type: "CAPTURE_STATE_CHANGED", state: "COMPLETED" }, function () {
        void chrome.runtime.lastError;
      });
    } catch (_) {}

    renderCompletedHUD(copied);
    showToast(
      copied
        ? "✓ 1:1 Hover & Scroll Prompt Copied to Clipboard! (" + state.lastSummary.promptSizeKb + " KB)"
        : "✓ Prompt Compiled! Click 'Copy Prompt' below.",
      4200
    );
  }

  function renderCompletedHUD(copied) {
    var s = state.lastSummary;
    hudPanel.style.display = "block";
    hudPanel.innerHTML = [
      '<div class="em-hud-header">',
      '  <div class="em-hud-title"><span class="em-dot done"></span><span>PROMPT COMPILED (' + s.promptSizeKb + " KB)</span></div>",
      '  <span class="em-badge">' + (copied ? "COPIED ✓" : "READY") + "</span>",
      "</div>",
      '<div class="em-desc">Captured <b>' +
        (s.scrollScrubs + s.scrollReveals) +
        " scroll curves</b>, <b>" +
        (s.hovers + s.pointerEffects) +
        " hover/tilt physics</b>, and <b>" +
        s.waapiCount +
        " WAAPI/CSS timelines</b> with full DOM & tokens.</div>",
      '<div class="em-btn-row">',
      '  <button class="em-btn em-btn-primary" id="em-btn-copy-again">📋 Copy Prompt</button>',
      '  <button class="em-btn" id="em-btn-dl-md">⬇ .md Prompt</button>',
      "</div>",
      '<div class="em-btn-row">',
      '  <button class="em-btn" id="em-btn-dl-html">⬇ Standalone .html</button>',
      '  <button class="em-btn" id="em-btn-new">↻ Pick New</button>',
      '  <button class="em-btn em-btn-danger" id="em-btn-close">✕</button>',
      "</div>"
    ].join("");

    shadow.getElementById("em-btn-copy-again").addEventListener("click", async function () {
      var ok = await copyTextSafe(state.lastCompiledPrompt);
      showToast(ok ? "✓ Copied to clipboard!" : "Clipboard blocked — use Download .md", 2400);
    });

    shadow.getElementById("em-btn-dl-md").addEventListener("click", function () {
      triggerFileDownload("exactmotion-prompt.md", state.lastCompiledPrompt, "text/markdown;charset=utf-8");
    });

    shadow.getElementById("em-btn-dl-html").addEventListener("click", function () {
      triggerFileDownload("exactmotion-clone.html", state.lastStandaloneHtml, "text/html;charset=utf-8");
    });

    shadow.getElementById("em-btn-new").addEventListener("click", function () {
      startSelectorMode();
    });

    shadow.getElementById("em-btn-close").addEventListener("click", function () {
      cancelAll();
    });
  }

  function cancelAll() {
    detachSelectorListeners();
    window.removeEventListener("keydown", onSelectKeyDown, true);
    clearInterval(state.rectTimer);
    if (state.recorder && state.recorder.isRecording()) {
      state.recorder.stop();
    }
    if (state.selectedRoot) {
      NS.Extractor.untagSubtree(state.selectedRoot);
    }
    state.mode = "IDLE";
    state.hoveredEl = null;
    state.selectedRoot = null;
    if (highlightBox) highlightBox.style.display = "none";
    if (inspectLabel) inspectLabel.style.display = "none";
    if (hudPanel) hudPanel.style.display = "none";

    try {
      chrome.runtime.sendMessage({ type: "CAPTURE_STATE_CHANGED", state: "IDLE" }, function () {
        void chrome.runtime.lastError;
      });
    } catch (_) {}
  }

  // Message Listener from Popup / Background Service Worker
  chrome.runtime.onMessage.addListener(function (msg, _sender, sendResponse) {
    if (!msg || !msg.type) return false;

    if (msg.type === "PING") {
      sendResponse({ ok: true, mode: state.mode });
      return false;
    }

    if (msg.type === "START_SELECTOR") {
      startSelectorMode();
      sendResponse({ ok: true, mode: state.mode });
      return false;
    }

    if (msg.type === "FINISH_CAPTURE") {
      if (state.mode === "RECORDING") {
        finishCaptureAndCompile().then(function () {
          sendResponse({ ok: true, mode: state.mode, summary: state.lastSummary });
        });
        return true; // async response
      }
      sendResponse({ ok: false, error: "Not currently recording" });
      return false;
    }

    if (msg.type === "AUTO_SCROLL_SWEEP") {
      if (state.mode === "RECORDING" && state.recorder) {
        state.recorder.runAutoScrollSweep(function () {
          sendResponse({ ok: true });
        });
        return true;
      }
      sendResponse({ ok: false });
      return false;
    }

    if (msg.type === "CANCEL_CAPTURE") {
      cancelAll();
      sendResponse({ ok: true, mode: "IDLE" });
      return false;
    }

    if (msg.type === "GET_STATUS") {
      sendResponse({
        ok: true,
        mode: state.mode,
        summary: state.lastSummary
      });
      return false;
    }

    return false;
  });
})();
