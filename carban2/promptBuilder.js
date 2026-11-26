(function () {
  var NS = (globalThis.__ExactMotion = globalThis.__ExactMotion || {});
  if (NS.PromptBuilder) return;

  function formatJsonBlock(obj) {
    return "```json\n" + JSON.stringify(obj, null, 2) + "\n```";
  }

  function buildPrompt(extraction, motion, bridgeData) {
    var lines = [];
    var env = extraction.dom.pageEnvironment;
    var bbox = extraction.dom.boundingBox;
    var summary = motion.recordingSummary;

    lines.push("# ExactMotion 1:1 Section Reconstruction Specification");
    lines.push("");
    lines.push(
      "You are a senior creative technologist and frontend motion engineer. Reconstruct an **exact, pixel-accurate, physics-accurate 1:1 replica** of the captured live website section below as a **single self-contained `index.html` file** (zero build step, ready to open directly in any browser)."
    );
    lines.push("");

    // SECTION 1: Context & Detected Runtime
    lines.push("## 1. Component & Motion Architecture Context");
    lines.push("- **Source URL:** `" + env.url + "`");
    lines.push("- **Page Title:** " + (env.title || "Untitled"));
    lines.push("- **Target Container:** `" + extraction.targetDescriptor + "`");
    lines.push(
      "- **Rendered Bounding Box:** `" +
        bbox.width +
        "px × " +
        bbox.height +
        "px` (captured at viewport `" +
        bbox.viewportWidth +
        "px × " +
        bbox.viewportHeight +
        "px`)"
    );
    lines.push(
      "- **Page Base Theme:** `background: " +
        env.bodyBackground +
        "`, `color: " +
        env.bodyColor +
        "`, `font-family: " +
        env.bodyFontFamily +
        "`"
    );

    var badges = (extraction.fingerprint && extraction.fingerprint.badges) || [];
    if (bridgeData && bridgeData.runtime && bridgeData.runtime.detectedLibraries) {
      badges = badges.concat(bridgeData.runtime.detectedLibraries);
    }
    var uniqueBadges = Array.from(new Set(badges));
    lines.push(
      "- **Detected UI & Animation Stack:** " +
        (uniqueBadges.length > 0 ? uniqueBadges.map(function (b) { return "`" + b + "`"; }).join(", ") : "`Vanilla CSS / DOM`")
    );
    lines.push(
      "- **Live Recording Telemetry:** `" +
        summary.durationSec +
        "s` at `~" +
        summary.averageFps +
        "fps` (`" +
        summary.totalFramesSampled +
        "` frames, scroll coverage `" +
        Math.round(summary.scrollCoverageMin * 100) +
        "% → " +
        Math.round(summary.scrollCoverageMax * 100) +
        "%`, `" +
        summary.hoverInteractionsRecorded +
        "` distinct hover interactions, `" +
        summary.clickEventsRecorded +
        "` click triggers)."
    );

    if (bridgeData && bridgeData.ok) {
      if (bridgeData.gsap && bridgeData.gsap.detected) {
        lines.push("");
        lines.push("### Main-World GSAP / ScrollTrigger Introspection");
        lines.push(formatJsonBlock(bridgeData.gsap));
      }
      if (bridgeData.runtime && (bridgeData.runtime.smoothScroll.type !== "native" || bridgeData.runtime.swiperConfigs.length > 0)) {
        lines.push("");
        lines.push("### Smooth Scroll & Slider Engine Configuration");
        lines.push(formatJsonBlock({
          smoothScroll: bridgeData.runtime.smoothScroll,
          swiperConfigs: bridgeData.runtime.swiperConfigs
        }));
      }
      if (bridgeData.reactAndMotion && (bridgeData.reactAndMotion.framerMotionNodes.length > 0 || bridgeData.reactAndMotion.components.length > 0)) {
        lines.push("");
        lines.push("### React Component & Framer Motion Props Introspection");
        lines.push(formatJsonBlock(bridgeData.reactAndMotion));
      }
    }

    // SECTION 2: SCROLL-DRIVEN TELEMETRY (Manual & Auto Scroll Scrub + Reveal + Arc + Sticky)
    lines.push("");
    lines.push("## 2. Scroll-Driven Behavior & Physics Blueprint (How the Section Scrolls)");
    if (
      motion.scrollScrubAnimations.length === 0 &&
      motion.scrollRevealAnimations.length === 0 &&
      !motion.arcMechanics
    ) {
      lines.push(
        "No scroll-linked property mutations were observed during capture. Keep scroll behavior natural unless GSAP ScrollTrigger / CSS `animation-timeline` rules above specify scroll bindings."
      );
    } else {
      if (extraction.fingerprint.details.stickyPinArchitecture) {
        lines.push(
          "- **Sticky Scroll-Pin Architecture Detected:** Ensure an outer scroll track container provides vertical scroll distance (`height: " +
            Math.max(bbox.height, bbox.viewportHeight * 2) +
            "px`) while the inner viewport wrapper uses `position: sticky; top: 0; height: 100vh; overflow: hidden;` and scrubs child animations cleanly from `progress = 0.0` to `1.0`."
        );
      }
      if (extraction.fingerprint.details.innerScrollContainers.length > 0) {
        lines.push("- **Inner Scrollable Containers:**");
        lines.push(formatJsonBlock(extraction.fingerprint.details.innerScrollContainers));
      }
      if (motion.arcMechanics) {
        lines.push("");
        lines.push("### Curved / Arc-List Scroll Trajectory Detected");
        lines.push(
          "Multiple sibling items move along a synchronized curved arc path on scroll/wheel/click. Reconstruct this exact geometric arc motion:"
        );
        lines.push(formatJsonBlock(motion.arcMechanics));
      }
      if (motion.scrollScrubAnimations.length > 0) {
        lines.push("");
        lines.push("### Continuous Scroll-Scrubbed Elements (`0% → 100%` Scroll Keyframe Tables)");
        lines.push(
          "Each element below is continuously interpolated as a direct function of scroll progress (`correlation R >= 0.72`). Implement smooth `requestAnimationFrame` lerp (`~0.12` damping) or GSAP `ScrollTrigger` (`scrub: true`) matching every keyframe stop:"
        );
        lines.push(formatJsonBlock(motion.scrollScrubAnimations));
      }
      if (motion.scrollRevealAnimations.length > 0) {
        lines.push("");
        lines.push("### Scroll-Triggered Reveal Animations (Threshold / Intersection Driven)");
        lines.push(
          "These elements trigger when the user scrolls past `triggerScrollProgress`. Use `IntersectionObserver` (or ScrollTrigger) with the exact durations, easings/springs, and sibling staggers below:"
        );
        lines.push(formatJsonBlock({
          reveals: motion.scrollRevealAnimations,
          siblingStaggerGroups: motion.staggerGroups
        }));
      }
    }

    // SECTION 3: HOVER & POINTER TELEMETRY
    lines.push("");
    lines.push("## 3. Hover Cascades, 3D Tilt & Magnetic Pointer Blueprint (How the Section Responds to Hover & Cursor)");
    var hasHoverRules = extraction.stylesheets.hoverAndStateRules.length > 0;
    if (
      motion.hoverInteractions.length === 0 &&
      motion.pointerReactiveEffects.length === 0 &&
      !hasHoverRules
    ) {
      lines.push("No dynamic JS hover or pointer-tracking deltas were recorded beyond standard interactive cursor states.");
    } else {
      if (motion.hoverInteractions.length > 0) {
        lines.push("### Recorded Hover Enter/Exit Transitions & Child Cascades");
        lines.push(
          "When hovering each `[data-em-id]` element below, reproduce BOTH the element's own transform/color/shadow deltas AND every `childCascades` reaction on descendant elements, reversing smoothly on `pointerleave`:"
        );
        lines.push(formatJsonBlock(motion.hoverInteractions));
      }
      if (motion.pointerReactiveEffects.length > 0) {
        lines.push("");
        lines.push("### Continuous Pointer-Move Physics (3D Perspective Tilt / Magnetic Pull / Cursor Spotlight)");
        lines.push(
          "Attach `pointermove` and `pointerleave` listeners to compute normalized cursor coordinates `normX, normY ∈ [-1, 1]` relative to each element's bounding rect and drive these exact equations smoothly:"
        );
        lines.push(formatJsonBlock(motion.pointerReactiveEffects));
      }
      if (hasHoverRules) {
        lines.push("");
        lines.push("### Extracted Native CSS `:hover`, `:focus-visible` & State Rules");
        lines.push("```css\n" + extraction.stylesheets.hoverAndStateRules.slice(0, 90).join("\n\n") + "\n```");
      }
    }

    // SECTION 4: WAAPI & TIME-DRIVEN / MOUNT PHYSICS
    lines.push("");
    lines.push("## 4. Web Animations API, Keyframe & Spring Timeline Telemetry");
    if (motion.waapiAnimations.length > 0) {
      lines.push("### Active Web Animations & CSS Transitions (`getAnimations({ subtree: true })`)");
      lines.push(formatJsonBlock(motion.waapiAnimations));
    }
    if (motion.timeDrivenAnimations.length > 0) {
      lines.push("");
      lines.push("### Sampled 60fps Entrance / Loop Curves & Stagger Timing");
      lines.push(formatJsonBlock({
        animations: motion.timeDrivenAnimations.slice(0, 35),
        staggerGroups: motion.staggerGroups
      }));
    }
    if (motion.waapiAnimations.length === 0 && motion.timeDrivenAnimations.length === 0) {
      lines.push("No autonomous mount/loop animations were active outside hover and scroll triggers.");
    }

    // SECTION 5: INTERACTIVE STATE MACHINE (CLICKS & MUTATIONS)
    lines.push("");
    lines.push("## 5. Interactive Click & DOM State Machine");
    if (
      motion.interactiveStateMachine.clicks.length > 0 ||
      motion.interactiveStateMachine.mutations.length > 0
    ) {
      lines.push(
        "Map user clicks/toggles (accordions, tabs, active arc-list items, modals, carousels) to these exact DOM attribute/class/style transitions:"
      );
      lines.push(formatJsonBlock(motion.interactiveStateMachine));
    } else {
      lines.push("No click-triggered DOM state mutations were recorded; wire any tabs, buttons, or list items interactively if implied by `data-state` / `aria-expanded` / `role` attributes in the DOM.");
    }

    // SECTION 6: COMPLETE DESIGN TOKENS, FONTS, KEYFRAMES & STYLES
    lines.push("");
    lines.push("## 6. Complete Design Tokens, Fonts, `@keyframes` & Computed Styles");

    if (extraction.stylesheets.externalFontLinks.length > 0) {
      lines.push("### External Font Stylesheets");
      extraction.stylesheets.externalFontLinks.forEach(function (href) {
        lines.push('- `<link rel="stylesheet" href="' + href + '">`');
      });
      lines.push("");
    }

    var varKeys = Object.keys(extraction.cssVariables);
    if (varKeys.length > 0) {
      lines.push("### Active CSS Custom Properties (`:root`)");
      var varLines = [":root {"];
      for (var v = 0; v < Math.min(varKeys.length, 140); v++) {
        var k = varKeys[v];
        varLines.push("  " + k + ": " + extraction.cssVariables[k] + ";");
      }
      varLines.push("}");
      lines.push("```css\n" + varLines.join("\n") + "\n```");
    }

    if (extraction.stylesheets.fontFaces.length > 0 || extraction.stylesheets.keyframes.length > 0) {
      lines.push("");
      lines.push("### Extracted `@font-face` & `@keyframes` Definitions");
      lines.push(
        "```css\n" +
          extraction.stylesheets.fontFaces.concat(extraction.stylesheets.keyframes).join("\n\n") +
          "\n```"
      );
    }

    if (extraction.stylesheets.matchedRules.length > 0) {
      lines.push("");
      lines.push("### Matched Author CSS Rules");
      lines.push("```css\n" + extraction.stylesheets.matchedRules.slice(0, 140).join("\n") + "\n```");
    }

    lines.push("");
    lines.push("### Computed Layout, Typography & Pseudo-Element Baseline (`[data-em-id]`)");
    lines.push(
      "```css\n" +
        extraction.computedBaseline.elementStyles
          .slice(0, 95)
          .concat(extraction.computedBaseline.pseudoStyles.slice(0, 40))
          .join("\n\n") +
        "\n```"
    );

    // SECTION 7: CLEAN DOM & RESOLVED ASSETS
    lines.push("");
    lines.push("## 7. Clean Cloned DOM & Resolved Assets");
    if (extraction.dom.canvasSnapshots.length > 0) {
      lines.push("### `<canvas>` Elements Inside Section");
      lines.push(
        "This section includes live `<canvas>` elements. Recreate their procedural visual/shader/frame animation in JS matching the dimensions below:"
      );
      lines.push(
        formatJsonBlock(
          extraction.dom.canvasSnapshots.map(function (c) {
            return {
              emId: c.emId,
              width: c.width,
              height: c.height,
              cssWidth: c.cssWidth,
              cssHeight: c.cssHeight,
              hasCapturedPoster: c.hasSnapshot
            };
          })
        )
      );
    }

    var htmlStr = extraction.dom.html;
    if (htmlStr.length > 65000) {
      htmlStr = htmlStr.slice(0, 65000) + "\n<!-- [DOM truncated at 65KB for LLM context window] -->";
    }
    lines.push("```html\n" + htmlStr + "\n```");

    // SECTION 8: STRICT RECONSTRUCTION RULES
    lines.push("");
    lines.push("## 8. Strict 1:1 Copy-to-Copy Reconstruction Rules");
    lines.push(
      "1. **Single Standalone HTML File:** Output ONE complete, runnable `index.html` file containing all `<style>`, semantic HTML (preserving `data-em-id` hooks or clean semantic classes), inline `<svg>` vectors, and `<script>` motion logic. You may load Tailwind CDN or GSAP + ScrollTrigger CDN (`https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js` and `ScrollTrigger.min.js`) if helpful."
    );
    lines.push(
      "2. **Exact Scroll Fidelity:** Every element listed in **Section 2** MUST respond to real user scrolling (`wheel` / `scroll` / sticky pin / inner container scroll) matching the recorded `0% → 100%` keyframe table, reversible scrub direction, scroll-reveal thresholds, sibling staggers, and any Arc-List curved geometry."
    );
    lines.push(
      "3. **Exact Hover & Pointer Fidelity:** Every element listed in **Section 3** MUST implement the exact hover enter/exit property deltas, child cascade animations, 3D perspective tilt, magnetic cursor pull, and spotlight CSS variables."
    );
    lines.push(
      "4. **No Placeholders or Omissions:** Do NOT leave `// TODO` comments, simplified mockups, or missing items. Preserve exact colors, typography, spacing, border radii, shadows, and resolved image/SVG assets."
    );

    return lines.join("\n");
  }

  function buildStandaloneHtml(extraction, motion) {
    var env = extraction.dom.pageEnvironment;
    var fontLinksHtml = extraction.stylesheets.externalFontLinks
      .map(function (href) {
        return '  <link rel="stylesheet" href="' + href + '">';
      })
      .join("\n");

    var varKeys = Object.keys(extraction.cssVariables);
    var rootVarsCss = ":root {\n" + varKeys.map(function (k) { return "  " + k + ": " + extraction.cssVariables[k] + ";"; }).join("\n") + "\n}";

    var cssParts = [
      "*, *::before, *::after { box-sizing: border-box; }",
      "html, body { margin: 0; padding: 0; background: " +
        (env.bodyBackground || "#0a0a0c") +
        "; color: " +
        (env.bodyColor || "#ffffff") +
        "; font-family: " +
        (env.bodyFontFamily || "system-ui, sans-serif") +
        "; overflow-x: hidden; }",
      rootVarsCss,
      extraction.stylesheets.fontFaces.join("\n"),
      extraction.stylesheets.keyframes.join("\n"),
      extraction.computedBaseline.elementStyles.join("\n"),
      extraction.computedBaseline.pseudoStyles.join("\n"),
      extraction.stylesheets.matchedRules.join("\n"),
      extraction.stylesheets.hoverAndStateRules.join("\n")
    ].join("\n\n");

    // Embed lightweight replay runtime for recorded scroll-scrub & pointer-tilt physics
    var scrubDataJson = JSON.stringify(motion.scrollScrubAnimations || []);
    var tiltDataJson = JSON.stringify(motion.pointerReactiveEffects || []);
    var canvasDataJson = JSON.stringify(
      (extraction.dom.canvasSnapshots || []).filter(function (c) { return c.dataUrlPreview; })
    );

    return (
      "<!DOCTYPE html>\n" +
      '<html lang="en">\n' +
      "<head>\n" +
      '  <meta charset="UTF-8">\n' +
      '  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
      "  <title>ExactMotion Clone — " +
      (env.title || "Captured Section").replace(/</g, "&lt;") +
      "</title>\n" +
      (fontLinksHtml ? fontLinksHtml + "\n" : "") +
      "  <style>\n" +
      cssParts +
      "\n  </style>\n" +
      "</head>\n" +
      "<body>\n" +
      '  <div id="exactmotion-stage" style="min-height: 100vh;">\n' +
      extraction.dom.html +
      "\n  </div>\n" +
      "  <script>\n" +
      "    (function() {\n" +
      "      var scrubs = " + scrubDataJson + ";\n" +
      "      var tilts = " + tiltDataJson + ";\n" +
      "      var canvases = " + canvasDataJson + ";\n" +
      "      canvases.forEach(function(c) {\n" +
      '        var el = document.querySelector(\'[data-em-id="\' + c.emId + \'"]\');\n' +
      "        if (el && el.getContext && c.dataUrlPreview) {\n" +
      "          var img = new Image();\n" +
      "          img.onload = function() { var ctx = el.getContext('2d'); if (ctx) ctx.drawImage(img, 0, 0, el.width, el.height); };\n" +
      "          img.src = c.dataUrlPreview;\n" +
      "        }\n" +
      "      });\n" +
      "      function lerp(a, b, t) { return a + (b - a) * t; }\n" +
      "      function applyScrubs() {\n" +
      '        var root = document.querySelector(\'[data-em-root="true"]\');\n' +
      "        if (!root || !scrubs.length) return;\n" +
      "        var r = root.getBoundingClientRect();\n" +
      "        var vh = Math.max(1, window.innerHeight);\n" +
      "        var p = Math.max(0, Math.min(1, (vh - r.top) / Math.max(1, vh + r.height)));\n" +
      "        scrubs.forEach(function(item) {\n" +
      '          var node = document.querySelector(\'[data-em-id="\' + item.emId + \'"]\');\n' +
      "          if (!node || !item.keyframesByScroll || item.keyframesByScroll.length < 2) return;\n" +
      "          var kfs = item.keyframesByScroll;\n" +
      "          var pos = p * (kfs.length - 1);\n" +
      "          var i0 = Math.floor(pos), i1 = Math.min(kfs.length - 1, i0 + 1);\n" +
      "          var f = pos - i0;\n" +
      "          var k0 = kfs[i0], k1 = kfs[i1];\n" +
      "          var tx = lerp(k0.tx, k1.tx, f), ty = lerp(k0.ty, k1.ty, f);\n" +
      "          var sx = lerp(k0.scaleX, k1.scaleX, f), sy = lerp(k0.scaleY, k1.scaleY, f);\n" +
      "          var rz = lerp(k0.rotateZ, k1.rotateZ, f), op = lerp(k0.opacity, k1.opacity, f);\n" +
      "          node.style.transform = 'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ') rotate(' + rz.toFixed(2) + 'deg)';\n" +
      "          node.style.opacity = op.toFixed(3);\n" +
      "        });\n" +
      "      }\n" +
      "      if (scrubs.length) {\n" +
      "        window.addEventListener('scroll', function() { requestAnimationFrame(applyScrubs); }, { passive: true });\n" +
      "        applyScrubs();\n" +
      "      }\n" +
      "      tilts.forEach(function(ef) {\n" +
      '        var el = document.querySelector(\'[data-em-id="\' + ef.emId + \'"]\');\n' +
      "        if (!el) return;\n" +
      "        el.addEventListener('pointermove', function(e) {\n" +
      "          var b = el.getBoundingClientRect();\n" +
      "          var nx = ((e.clientX - b.left) / Math.max(1, b.width)) * 2 - 1;\n" +
      "          var ny = ((e.clientY - b.top) / Math.max(1, b.height)) * 2 - 1;\n" +
      "          if (ef.type === '3D_PERSPECTIVE_TILT') {\n" +
      "            el.style.transform = 'perspective(1000px) rotateX(' + (-ny * (ef.maxRotateXDeg || 10)).toFixed(2) + 'deg) rotateY(' + (nx * (ef.maxRotateYDeg || 10)).toFixed(2) + 'deg)';\n" +
      "          } else if (ef.type === 'MAGNETIC_CURSOR_PULL') {\n" +
      "            el.style.transform = 'translate3d(' + (nx * (ef.maxPullXPx || 12)).toFixed(2) + 'px,' + (ny * (ef.maxPullYPx || 12)).toFixed(2) + 'px,0)';\n" +
      "          }\n" +
      "        });\n" +
      "        el.addEventListener('pointerleave', function() { el.style.transform = ''; });\n" +
      "      });\n" +
      "    })();\n" +
      "  </script>\n" +
      "</body>\n" +
      "</html>"
    );
  }

  NS.PromptBuilder = {
    buildPrompt: buildPrompt,
    buildStandaloneHtml: buildStandaloneHtml
  };
})();
