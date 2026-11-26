(function () {
  var NS = (globalThis.__ExactMotion = globalThis.__ExactMotion || {});
  if (NS.MotionRecorder) return;

  function round(n, digits) {
    if (!Number.isFinite(n)) return 0;
    var f = Math.pow(10, digits === undefined ? 2 : digits);
    var r = Math.round(n * f) / f;
    return Object.is(r, -0) ? 0 : r;
  }

  function extractFirstNumber(str) {
    if (!str || str === "none") return 0;
    var m = str.match(/-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : 0;
  }

  function diffMagnitude(base, cur) {
    if (!base || !cur) return 0;
    var score =
      Math.abs(cur.tx - base.tx) +
      Math.abs(cur.ty - base.ty) +
      Math.abs(cur.tz - base.tz) * 0.5 +
      Math.abs(cur.scaleX - base.scaleX) * 120 +
      Math.abs(cur.scaleY - base.scaleY) * 120 +
      Math.abs(cur.rotateX - base.rotateX) * 2 +
      Math.abs(cur.rotateY - base.rotateY) * 2 +
      Math.abs(cur.rotateZ - base.rotateZ) * 2 +
      Math.abs(cur.opacity - base.opacity) * 80;
    if (cur.clipPath !== base.clipPath) score += 25;
    if (cur.filter !== base.filter) score += 20;
    if (cur.backgroundColor !== base.backgroundColor) score += 15;
    if (cur.color !== base.color) score += 10;
    if (cur.borderColor !== base.borderColor) score += 8;
    if (cur.boxShadow !== base.boxShadow) score += 12;
    return score;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Decompose CSS matrix() and matrix3d() into physical transform values
  function decomposeTransform(transformStr) {
    var identity = {
      raw: "none",
      tx: 0,
      ty: 0,
      tz: 0,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
      rotateX: 0,
      rotateY: 0,
      rotateZ: 0,
      skewX: 0
    };
    if (!transformStr || transformStr === "none") return identity;

    var m2 = transformStr.match(/^matrix\(([^)]+)\)$/);
    if (m2) {
      var v = m2[1].split(",").map(Number);
      if (v.length === 6) {
        var a = v[0], b = v[1], c = v[2], d = v[3], tx = v[4], ty = v[5];
        var scaleX = Math.hypot(a, b);
        var rotateZ = Math.atan2(b, a) * (180 / Math.PI);
        var det = a * d - b * c;
        var scaleY = scaleX !== 0 ? det / scaleX : Math.hypot(c, d);
        var skewX = Math.atan2(a * c + b * d, scaleX * scaleX) * (180 / Math.PI);
        return {
          raw: transformStr,
          tx: round(tx, 2),
          ty: round(ty, 2),
          tz: 0,
          scaleX: round(scaleX, 4),
          scaleY: round(scaleY, 4),
          scaleZ: 1,
          rotateX: 0,
          rotateY: 0,
          rotateZ: round(rotateZ, 2),
          skewX: round(skewX, 2)
        };
      }
    }

    var m3 = transformStr.match(/^matrix3d\(([^)]+)\)$/);
    if (m3) {
      var m = m3[1].split(",").map(Number);
      if (m.length === 16) {
        var m11 = m[0], m12 = m[1], m13 = m[2];
        var m21 = m[4], m22 = m[5], m23 = m[6];
        var m31 = m[8], m32 = m[9], m33 = m[10];
        var tx3 = m[12], ty3 = m[13], tz3 = m[14];

        var sx = Math.hypot(m11, m12, m13) || 1;
        var sy = Math.hypot(m21, m22, m23) || 1;
        var sz = Math.hypot(m31, m32, m33) || 1;

        var r11 = m11 / sx, r12 = m12 / sx, r13 = m13 / sx;
        var r23 = m23 / sy;
        var r33 = m33 / sz;

        // Column-major CSS matrix3d Euler extraction
        var rotY = Math.asin(clamp(-r13, -1, 1)) * (180 / Math.PI);
        var rotX = Math.atan2(r23, r33) * (180 / Math.PI);
        var rotZ = Math.atan2(r12, r11) * (180 / Math.PI);

        return {
          raw: transformStr,
          tx: round(tx3, 2),
          ty: round(ty3, 2),
          tz: round(tz3, 2),
          scaleX: round(sx, 4),
          scaleY: round(sy, 4),
          scaleZ: round(sz, 4),
          rotateX: round(rotX, 2),
          rotateY: round(rotY, 2),
          rotateZ: round(rotZ, 2),
          skewX: 0
        };
      }
    }

    return {
      raw: transformStr,
      tx: 0,
      ty: 0,
      tz: 0,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
      rotateX: 0,
      rotateY: 0,
      rotateZ: 0,
      skewX: 0
    };
  }

  function snapshotVisualProps(el) {
    var cs = getComputedStyle(el);
    var tf = decomposeTransform(cs.transform);
    var opacity = parseFloat(cs.opacity);
    if (!Number.isFinite(opacity)) opacity = 1;

    var clipPathVal = cs.clipPath || cs.webkitClipPath || "none";
    var filterVal = cs.filter || "none";
    var dashVal = cs.strokeDashoffset || "0px";

    return {
      transform: cs.transform || "none",
      tx: tf.tx,
      ty: tf.ty,
      tz: tf.tz,
      scaleX: tf.scaleX,
      scaleY: tf.scaleY,
      rotateX: tf.rotateX,
      rotateY: tf.rotateY,
      rotateZ: tf.rotateZ,
      skewX: tf.skewX,
      opacity: round(opacity, 3),
      clipPath: clipPathVal,
      clipMetric: round(extractFirstNumber(clipPathVal), 2),
      filter: filterVal,
      filterMetric: round(extractFirstNumber(filterVal), 2),
      backdropFilter: cs.backdropFilter || cs.webkitBackdropFilter || "none",
      backgroundColor: cs.backgroundColor || "",
      color: cs.color || "",
      borderColor: cs.borderColor || "",
      boxShadow: cs.boxShadow || "none",
      backgroundPosition: cs.backgroundPosition || "",
      strokeDashoffset: dashVal,
      dashMetric: round(extractFirstNumber(dashVal), 2),
      transition: cs.transition || ""
    };
  }

  function hasVisualDiff(a, b) {
    if (!a || !b) return false;
    if (Math.abs(a.tx - b.tx) > 0.35) return true;
    if (Math.abs(a.ty - b.ty) > 0.35) return true;
    if (Math.abs(a.tz - b.tz) > 0.5) return true;
    if (Math.abs(a.scaleX - b.scaleX) > 0.004) return true;
    if (Math.abs(a.scaleY - b.scaleY) > 0.004) return true;
    if (Math.abs(a.rotateX - b.rotateX) > 0.25) return true;
    if (Math.abs(a.rotateY - b.rotateY) > 0.25) return true;
    if (Math.abs(a.rotateZ - b.rotateZ) > 0.25) return true;
    if (Math.abs(a.skewX - b.skewX) > 0.25) return true;
    if (Math.abs(a.opacity - b.opacity) > 0.01) return true;
    if (a.clipPath !== b.clipPath) return true;
    if (a.filter !== b.filter) return true;
    if (a.backgroundColor !== b.backgroundColor) return true;
    if (a.color !== b.color) return true;
    if (a.borderColor !== b.borderColor) return true;
    if (a.boxShadow !== b.boxShadow) return true;
    if (a.backgroundPosition !== b.backgroundPosition) return true;
    if (a.strokeDashoffset !== b.strokeDashoffset) return true;
    return false;
  }

  function summarizeDiff(fromSnap, toSnap) {
    var delta = {};
    if (Math.abs(toSnap.tx - fromSnap.tx) > 0.5) delta.translateX = fromSnap.tx + "px -> " + toSnap.tx + "px";
    if (Math.abs(toSnap.ty - fromSnap.ty) > 0.5) delta.translateY = fromSnap.ty + "px -> " + toSnap.ty + "px";
    if (Math.abs(toSnap.tz - fromSnap.tz) > 0.5) delta.translateZ = fromSnap.tz + "px -> " + toSnap.tz + "px";
    if (Math.abs(toSnap.scaleX - fromSnap.scaleX) > 0.005 || Math.abs(toSnap.scaleY - fromSnap.scaleY) > 0.005) {
      delta.scale = "(" + fromSnap.scaleX + ", " + fromSnap.scaleY + ") -> (" + toSnap.scaleX + ", " + toSnap.scaleY + ")";
    }
    if (Math.abs(toSnap.rotateX - fromSnap.rotateX) > 0.3) delta.rotateX = fromSnap.rotateX + "deg -> " + toSnap.rotateX + "deg";
    if (Math.abs(toSnap.rotateY - fromSnap.rotateY) > 0.3) delta.rotateY = fromSnap.rotateY + "deg -> " + toSnap.rotateY + "deg";
    if (Math.abs(toSnap.rotateZ - fromSnap.rotateZ) > 0.3) delta.rotateZ = fromSnap.rotateZ + "deg -> " + toSnap.rotateZ + "deg";
    if (Math.abs(toSnap.skewX - fromSnap.skewX) > 0.3) delta.skewX = fromSnap.skewX + "deg -> " + toSnap.skewX + "deg";
    if (Math.abs(toSnap.opacity - fromSnap.opacity) > 0.015) delta.opacity = fromSnap.opacity + " -> " + toSnap.opacity;
    if (toSnap.clipPath !== fromSnap.clipPath) delta.clipPath = fromSnap.clipPath + " -> " + toSnap.clipPath;
    if (toSnap.filter !== fromSnap.filter) delta.filter = fromSnap.filter + " -> " + toSnap.filter;
    if (toSnap.backgroundColor !== fromSnap.backgroundColor) delta.backgroundColor = fromSnap.backgroundColor + " -> " + toSnap.backgroundColor;
    if (toSnap.color !== fromSnap.color) delta.color = fromSnap.color + " -> " + toSnap.color;
    if (toSnap.borderColor !== fromSnap.borderColor) delta.borderColor = fromSnap.borderColor + " -> " + toSnap.borderColor;
    if (toSnap.boxShadow !== fromSnap.boxShadow) delta.boxShadow = fromSnap.boxShadow + " -> " + toSnap.boxShadow;
    if (toSnap.strokeDashoffset !== fromSnap.strokeDashoffset) delta.strokeDashoffset = fromSnap.strokeDashoffset + " -> " + toSnap.strokeDashoffset;
    return delta;
  }

  function pearsonCorrelation(xs, ys) {
    var n = xs.length;
    if (n < 5 || ys.length !== n) return 0;
    var sumX = 0, sumY = 0;
    for (var i = 0; i < n; i++) {
      sumX += xs[i];
      sumY += ys[i];
    }
    var meanX = sumX / n;
    var meanY = sumY / n;
    var num = 0, denX = 0, denY = 0;
    for (var j = 0; j < n; j++) {
      var dx = xs[j] - meanX;
      var dy = ys[j] - meanY;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    if (denX < 1e-9 || denY < 1e-9) return 0;
    return num / Math.sqrt(denX * denY);
  }

  // Estimate spring overshoot vs cubic-bezier easing from a normalized [0..1] curve
  function analyzeCurvePhysics(samples, propKey) {
    if (!samples || samples.length < 4) {
      return { type: "instant-or-short", durationMs: samples && samples.length > 1 ? round(samples[samples.length - 1].t - samples[0].t, 0) : 0 };
    }
    var firstVal = samples[0][propKey];
    var lastVal = samples[samples.length - 1][propKey];
    var totalDelta = lastVal - firstVal;
    var durationMs = round(samples[samples.length - 1].t - samples[0].t, 0);

    if (Math.abs(totalDelta) < 0.001) {
      // Check if it pulsed/returned (e.g. hover enter + exit or oscillation)
      var maxExcursion = 0;
      for (var k = 0; k < samples.length; k++) {
        maxExcursion = Math.max(maxExcursion, Math.abs(samples[k][propKey] - firstVal));
      }
      return {
        type: maxExcursion > 0.05 ? "oscillation-or-return" : "static",
        durationMs: durationMs,
        peakExcursion: round(maxExcursion, 3)
      };
    }

    var maxNorm = 0;
    var minNorm = 0;
    var tHalf = null;
    var t0 = samples[0].t;
    var spanT = Math.max(1, samples[samples.length - 1].t - t0);

    for (var i = 0; i < samples.length; i++) {
      var norm = (samples[i][propKey] - firstVal) / totalDelta;
      if (norm > maxNorm) maxNorm = norm;
      if (norm < minNorm) minNorm = norm;
      if (tHalf === null && norm >= 0.5) {
        tHalf = (samples[i].t - t0) / spanT;
      }
    }

    // Spring overshoot detection (> 3.5% overshoot past final target)
    if (maxNorm > 1.035) {
      var overshootRatio = maxNorm - 1;
      // Approximate damping ratio zeta from overshoot: MP = exp(-pi * zeta / sqrt(1 - zeta^2))
      var lnMp = Math.log(clamp(overshootRatio, 0.005, 0.85));
      var zeta = clamp(-lnMp / Math.sqrt(Math.PI * Math.PI + lnMp * lnMp), 0.18, 0.92);
      var omegaN = 4.0 / (zeta * Math.max(0.15, durationMs / 1000));
      var stiffness = round(clamp(omegaN * omegaN, 60, 600), 0);
      var damping = round(clamp(2 * zeta * omegaN, 8, 60), 1);
      return {
        type: "spring",
        durationMs: durationMs,
        overshootPercent: round(overshootRatio * 100, 1),
        estimatedSpring: {
          stiffness: stiffness,
          damping: damping,
          mass: 1
        },
        cssFallbackBezier: "cubic-bezier(0.34, " + round(1 + Math.min(0.65, overshootRatio * 2.2), 2) + ", 0.64, 1)"
      };
    }

    // Classify standard easing family based on normalized midpoint time tHalf
    var easing = "cubic-bezier(0.22, 1, 0.36, 1)"; // default smooth easeOutQuint/Expo
    if (tHalf !== null) {
      if (tHalf < 0.22) easing = "cubic-bezier(0.16, 1, 0.3, 1)"; // snappy expo out
      else if (tHalf < 0.36) easing = "cubic-bezier(0.25, 1, 0.5, 1)"; // ease-out quart
      else if (tHalf >= 0.36 && tHalf <= 0.58) easing = "cubic-bezier(0.4, 0, 0.2, 1)"; // ease-in-out standard
      else easing = "cubic-bezier(0.55, 0.05, 0.68, 0.19)"; // ease-in
    }

    return {
      type: "tween",
      durationMs: durationMs,
      estimatedBezier: easing
    };
  }

  function findAncestorScroller(root) {
    var curr = root.parentElement;
    while (curr && curr !== document.body && curr !== document.documentElement) {
      try {
        var cs = getComputedStyle(curr);
        if (
          (cs.overflowY === "auto" || cs.overflowY === "scroll" || cs.overflowY === "overlay") &&
          curr.scrollHeight > curr.clientHeight + 8
        ) {
          return curr;
        }
      } catch (_) {}
      curr = curr.parentElement;
    }
    return null;
  }

  function findInnerScrollers(root) {
    var list = [];
    var all = [root].concat(Array.prototype.slice.call(root.querySelectorAll("*"), 0, 220));
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      try {
        var cs = getComputedStyle(el);
        var vert = (cs.overflowY === "auto" || cs.overflowY === "scroll") && el.scrollHeight > el.clientHeight + 8;
        var horiz = (cs.overflowX === "auto" || cs.overflowX === "scroll") && el.scrollWidth > el.clientWidth + 8;
        if (vert || horiz) {
          list.push(el);
          if (list.length >= 5) break;
        }
      } catch (_) {}
    }
    return list;
  }

  function resolveInteractiveNode(node, root) {
    if (!node || node.nodeType !== 1) return null;
    if (!root.contains(node)) return null;
    var curr = node;
    while (curr && curr !== root) {
      var tag = curr.tagName;
      if (
        tag === "A" ||
        tag === "BUTTON" ||
        tag === "LI" ||
        tag === "SUMMARY" ||
        tag === "ARTICLE" ||
        curr.hasAttribute("role") ||
        curr.hasAttribute("tabindex") ||
        curr.hasAttribute("data-state") ||
        curr.hasAttribute("data-w-id")
      ) {
        return curr;
      }
      try {
        if (getComputedStyle(curr).cursor === "pointer") return curr;
      } catch (_) {}
      curr = curr.parentElement;
    }
    return node;
  }

  function createRecorder(root, options) {
    options = options || {};
    var onStatusUpdate = typeof options.onStatusUpdate === "function" ? options.onStatusUpdate : function () {};

    var extractor = NS.Extractor;
    extractor.tagSubtree(root);

    var isRecording = false;
    var rafId = null;
    var startTime = 0;
    var frameCount = 0;
    var fpsEstimate = 60;
    var lastFrameTime = 0;

    // Scroll sources
    var ancestorScroller = findAncestorScroller(root);
    var innerScrollers = findInnerScrollers(root);
    var activeInnerScroller = innerScrollers[0] || null;
    var virtualWheelAccumY = 0;
    var virtualWheelAccumX = 0;
    var minWheelY = 0;
    var maxWheelY = 0;
    var wheelEventsCount = 0;
    var scrollEventsCount = 0;

    var scrollHistory = [];
    var minScrollProg = 1;
    var maxScrollProg = 0;
    var lastScrollMetricY = window.scrollY;
    var lastScrollVelocity = 0;
    var scrollDirection = "idle";
    var lastScrollActivityTime = -9999;

    // Active 60fps candidate elements + baselines
    var activeElements = new Map(); // emId -> Element
    var baselineSnapshots = new Map(); // emId -> Snapshot
    var lastSnapshots = new Map(); // emId -> Snapshot
    var elementTrajectories = new Map(); // emId -> Array<{ t, scrollP, innerP, wheelY, hoverActive, ptrX, ptrY, snap }>

    // Web Animations API cache (deduplicated)
    var waapiCaptured = new Map();

    // Hover & Pointer state
    var currentHoverEl = null;
    var currentHoverSession = null;
    var hoverSessions = [];
    var pointerSamples = []; // { t, targetEmId, normX, normY, clientX, clientY, cssVars }
    var lastPointer = { normX: 0, normY: 0, inside: false, clientX: 0, clientY: 0 };

    // Click & Mutation state machine
    var interactionEvents = [];
    var mutationLog = [];
    var mutationObserver = null;

    function promoteElement(el, includeRelatives) {
      if (!el || el.nodeType !== 1 || !root.contains(el)) return;
      if (el.id === "__exactmotion-host" || (el.closest && el.closest("#__exactmotion-host"))) return;
      var emId = el.getAttribute("data-em-id");
      if (!emId) return;

      if (!activeElements.has(emId) && activeElements.size < 95) {
        activeElements.set(emId, el);
        try {
          var snap = snapshotVisualProps(el);
          if (!baselineSnapshots.has(emId)) baselineSnapshots.set(emId, snap);
          lastSnapshots.set(emId, snap);
          elementTrajectories.set(emId, [
            {
              t: round(performance.now() - startTime, 1),
              scrollP: computeCurrentScrollMetrics().primaryProgress,
              hoverActive: Boolean(currentHoverEl && (currentHoverEl === el || currentHoverEl.contains(el))),
              ptrX: lastPointer.normX,
              ptrY: lastPointer.normY,
              snap: snap
            }
          ]);
        } catch (_) {}
      }

      if (includeRelatives) {
        var kids = el.children || [];
        for (var i = 0; i < Math.min(kids.length, 8); i++) {
          promoteElement(kids[i], false);
        }
        if (el.parentElement && root.contains(el.parentElement)) {
          promoteElement(el.parentElement, false);
        }
      }
    }

    function seedInitialCandidates() {
      promoteElement(root, true);
      var all = root.querySelectorAll("[data-em-id]");
      for (var i = 0; i < all.length && activeElements.size < 68; i++) {
        var el = all[i];
        var inlineSt = el.getAttribute("style") || "";
        var shouldTrack = false;
        if (
          inlineSt.indexOf("transform") !== -1 ||
          inlineSt.indexOf("opacity") !== -1 ||
          inlineSt.indexOf("clip-path") !== -1 ||
          inlineSt.indexOf("--") !== -1 ||
          el.hasAttribute("data-w-id") ||
          el.hasAttribute("data-framer-appear-id") ||
          el.hasAttribute("data-projection-id") ||
          el.hasAttribute("data-scroll") ||
          el.hasAttribute("data-speed") ||
          el.tagName === "LI" ||
          el.tagName === "ARTICLE" ||
          el.tagName === "BUTTON" ||
          el.tagName === "A" ||
          el.tagName === "H1" ||
          el.tagName === "H2" ||
          el.tagName === "H3" ||
          el.tagName === "IMG" ||
          el.tagName === "SVG"
        ) {
          shouldTrack = true;
        } else {
          try {
            var cs = getComputedStyle(el);
            if (
              cs.transform !== "none" ||
              cs.willChange.indexOf("transform") !== -1 ||
              cs.willChange.indexOf("opacity") !== -1 ||
              (cs.transitionDuration && cs.transitionDuration !== "0s") ||
              (cs.animationName && cs.animationName !== "none")
            ) {
              shouldTrack = true;
            }
          } catch (_) {}
        }
        if (shouldTrack) {
          promoteElement(el, false);
        }
      }
    }

    function computeCurrentScrollMetrics() {
      var rect = root.getBoundingClientRect();
      var vh = Math.max(1, window.innerHeight);

      // 1. Viewport traversal progress: 0 when top enters bottom of viewport, 1 when bottom exits top
      var viewportProgress = clamp((vh - rect.top) / Math.max(1, vh + rect.height), 0, 1);

      // 2. Sticky-pin progress (for tall pinned scroll sections like santalarch.com/#philosophy)
      var isStickyPinCandidate = rect.height > vh * 1.18;
      var stickyPinProgress = isStickyPinCandidate
        ? clamp(-rect.top / Math.max(1, rect.height - vh), 0, 1)
        : viewportProgress;

      // 3. Ancestor scroller progress
      var ancestorProgress = null;
      if (ancestorScroller) {
        var maxAnc = Math.max(1, ancestorScroller.scrollHeight - ancestorScroller.clientHeight);
        ancestorProgress = clamp(ancestorScroller.scrollTop / maxAnc, 0, 1);
      }

      // 4. Inner descendant scroller progress (e.g. scrollable list / horizontal track)
      var innerProgress = null;
      if (activeInnerScroller) {
        var maxInnerY = activeInnerScroller.scrollHeight - activeInnerScroller.clientHeight;
        var maxInnerX = activeInnerScroller.scrollWidth - activeInnerScroller.clientWidth;
        if (maxInnerY > 4) {
          innerProgress = clamp(activeInnerScroller.scrollTop / maxInnerY, 0, 1);
        } else if (maxInnerX > 4) {
          innerProgress = clamp(activeInnerScroller.scrollLeft / maxInnerX, 0, 1);
        }
      }

      // Choose primary scroll metric intelligently
      var primarySource = "window-viewport";
      var primaryProgress = viewportProgress;

      if (innerProgress !== null && activeInnerScroller && (activeInnerScroller.scrollTop > 0 || activeInnerScroller.scrollLeft > 0)) {
        primarySource = "inner-scroll-container";
        primaryProgress = innerProgress;
      } else if (isStickyPinCandidate) {
        primarySource = "sticky-pin-section";
        primaryProgress = stickyPinProgress;
      } else if (ancestorProgress !== null) {
        primarySource = "ancestor-scroll-container";
        primaryProgress = ancestorProgress;
      }

      return {
        primarySource: primarySource,
        primaryProgress: round(primaryProgress, 4),
        viewportProgress: round(viewportProgress, 4),
        stickyPinProgress: round(stickyPinProgress, 4),
        innerProgress: innerProgress !== null ? round(innerProgress, 4) : null,
        windowScrollY: round(window.scrollY, 1),
        virtualWheelY: round(virtualWheelAccumY, 1),
        targetTop: round(rect.top, 1),
        targetHeight: round(rect.height, 1)
      };
    }

    function collectWAAPI(triggerLabel) {
      if (typeof root.getAnimations !== "function") return;
      try {
        var anims = root.getAnimations({ subtree: true });
        for (var i = 0; i < anims.length; i++) {
          var anim = anims[i];
          var effect = anim.effect;
          if (!effect || typeof effect.getKeyframes !== "function") continue;
          var targetEl = effect.target;
          if (!targetEl || targetEl.nodeType !== 1) continue;
          var emId = targetEl.getAttribute("data-em-id") || "root";
          var animName = anim.animationName || anim.id || "waapi";
          var timing = typeof effect.getComputedTiming === "function" ? effect.getComputedTiming() : {};
          var key = emId + "::" + animName + "::" + (timing.duration || 0);

          if (!waapiCaptured.has(key) && waapiCaptured.size < 50) {
            var rawKf = effect.getKeyframes().slice(0, 12).map(function (kf) {
              var clean = {};
              var keys = Object.keys(kf);
              for (var k = 0; k < keys.length; k++) {
                var prop = keys[k];
                if (prop === "computedOffset" && kf.offset !== null) continue;
                if (kf[prop] !== undefined && kf[prop] !== null && kf[prop] !== "") {
                  clean[prop] = kf[prop];
                }
              }
              return clean;
            });

            waapiCaptured.set(key, {
              targetSelector: extractor.describeElement(targetEl),
              emId: emId,
              type: anim.animationName ? "CSS @keyframes (" + anim.animationName + ")" : (anim.transitionProperty ? "CSS Transition (" + anim.transitionProperty + ")" : "Web Animations API"),
              capturedDuring: triggerLabel,
              timing: {
                duration: timing.duration,
                delay: timing.delay || 0,
                easing: timing.easing || "linear",
                iterations: timing.iterations === Infinity ? "infinite" : (timing.iterations || 1),
                direction: timing.direction || "normal",
                fill: timing.fill || "none"
              },
              keyframes: rawKf
            });
          }
        }
      } catch (_) {}
    }

    // Event Listeners during Live Capture
    function onAnyScroll(ev) {
      if (!isRecording) return;
      var tNow = performance.now() - startTime;
      lastScrollActivityTime = tNow;
      scrollEventsCount++;

      var scTarget = ev.target;
      if (scTarget && scTarget.nodeType === 1 && root.contains(scTarget)) {
        if (scTarget.scrollHeight > scTarget.clientHeight + 4 || scTarget.scrollWidth > scTarget.clientWidth + 4) {
          activeInnerScroller = scTarget;
        }
      }
      collectWAAPI("scroll");
    }

    function onWheel(ev) {
      if (!isRecording) return;
      if (ev.target && ev.target.closest && ev.target.closest("#__exactmotion-host")) return;
      var tNow = performance.now() - startTime;
      lastScrollActivityTime = tNow;
      wheelEventsCount++;
      virtualWheelAccumY += ev.deltaY || 0;
      virtualWheelAccumX += ev.deltaX || 0;
      if (virtualWheelAccumY < minWheelY) minWheelY = virtualWheelAccumY;
      if (virtualWheelAccumY > maxWheelY) maxWheelY = virtualWheelAccumY;

      // Promote hovered/targeted items under wheel (e.g. Arc-List items)
      if (ev.target && ev.target.nodeType === 1 && root.contains(ev.target)) {
        promoteElement(ev.target, true);
      }
      collectWAAPI("wheel");
    }

    function sampleActiveHoverPeak(session) {
      if (!session || !session.el || !session.el.isConnected) return;
      try {
        var curSnap = snapshotVisualProps(session.el);
        var curScore = diffMagnitude(session.enterBaseline, curSnap);
        if (curScore >= (session.peakScore || 0)) {
          session.peakScore = curScore;
          session.peakSnapshot = curSnap;
        }
        for (var i = 0; i < session.childBaselines.length; i++) {
          var cb = session.childBaselines[i];
          if (!cb.el || !cb.el.isConnected) continue;
          var cSnap = snapshotVisualProps(cb.el);
          var cScore = diffMagnitude(cb.snap, cSnap);
          if (cScore > (cb.peakScore || 0)) {
            cb.peakScore = cScore;
            cb.peakSnap = cSnap;
          }
        }
      } catch (_) {}
    }

    function finalizeHoverSession(tExit) {
      if (!currentHoverSession) return;
      var closedSession = currentHoverSession;
      closedSession.tLeave = round(tExit, 1);

      var childChanges = [];
      for (var i = 0; i < closedSession.childBaselines.length; i++) {
        var cb = closedSession.childBaselines[i];
        if (cb.peakSnap && hasVisualDiff(cb.snap, cb.peakSnap)) {
          childChanges.push({
            selector: extractor.describeElement(cb.el),
            emId: cb.emId,
            deltas: summarizeDiff(cb.snap, cb.peakSnap),
            transitionCss: cb.peakSnap.transition
          });
        }
      }
      closedSession.childCascades = childChanges;

      // Also verify resting baseline 260ms after leave in case instant :hover was already active at pointerover
      setTimeout(function () {
        try {
          if (closedSession.el && closedSession.el.isConnected && currentHoverEl !== closedSession.el) {
            var restSnap = snapshotVisualProps(closedSession.el);
            if (diffMagnitude(restSnap, closedSession.peakSnapshot) > diffMagnitude(closedSession.enterBaseline, closedSession.peakSnapshot)) {
              closedSession.enterBaseline = restSnap;
            }
          }
        } catch (_) {}
      }, 260);

      hoverSessions.push(closedSession);
      currentHoverSession = null;
    }

    function onPointerOver(ev) {
      if (!isRecording) return;
      var raw = ev.target;
      if (!raw || raw.nodeType !== 1) return;
      if (raw.id === "__exactmotion-host" || (raw.closest && raw.closest("#__exactmotion-host"))) return;
      if (!root.contains(raw)) return;

      var resolved = resolveInteractiveNode(raw, root);
      if (!resolved || resolved === currentHoverEl) return;

      var tNow = performance.now() - startTime;
      if (currentHoverSession) {
        finalizeHoverSession(tNow);
      }

      currentHoverEl = resolved;
      var resEmId = resolved.getAttribute("data-em-id");
      // Prefer pre-hover baseline if already captured before pointer entered!
      var preExistingBase = resEmId ? baselineSnapshots.get(resEmId) : null;
      promoteElement(resolved, true);

      var childBaselines = [];
      var descendants = resolved.querySelectorAll("[data-em-id]");
      for (var i = 0; i < Math.min(descendants.length, 14); i++) {
        var child = descendants[i];
        var cId = child.getAttribute("data-em-id");
        var preChildBase = cId ? baselineSnapshots.get(cId) : null;
        promoteElement(child, false);
        try {
          childBaselines.push({
            el: child,
            emId: cId,
            snap: preChildBase || snapshotVisualProps(child),
            peakSnap: null,
            peakScore: 0
          });
        } catch (_) {}
      }

      var baseSnap = preExistingBase;
      try {
        if (!baseSnap) baseSnap = snapshotVisualProps(resolved);
      } catch (_) {}

      var sessionRef = {
        el: resolved,
        emId: resEmId,
        selector: extractor.describeElement(resolved),
        label: (resolved.textContent || "").trim().replace(/\s+/g, " ").slice(0, 48),
        tEnter: round(tNow, 1),
        tLeave: null,
        enterBaseline: baseSnap,
        peakSnapshot: baseSnap,
        peakScore: 0,
        childBaselines: childBaselines,
        childCascades: []
      };
      currentHoverSession = sessionRef;

      // Sample immediate & settled hover states
      sampleActiveHoverPeak(sessionRef);
      setTimeout(function () {
        if (isRecording && currentHoverSession === sessionRef) {
          sampleActiveHoverPeak(sessionRef);
          collectWAAPI("hover:" + sessionRef.selector);
        }
      }, 45);
      setTimeout(function () {
        if (isRecording && currentHoverSession === sessionRef) {
          sampleActiveHoverPeak(sessionRef);
        }
      }, 220);
    }

    function onPointerOut(ev) {
      if (!isRecording || !currentHoverEl) return;
      var related = ev.relatedTarget;
      if (related && currentHoverEl.contains(related)) return;
      var tNow = performance.now() - startTime;
      finalizeHoverSession(tNow);
      currentHoverEl = null;
      setTimeout(function () {
        if (isRecording) collectWAAPI("hover-leave");
      }, 35);
    }

    function onPointerMove(ev) {
      if (!isRecording) return;
      if (ev.target && ev.target.closest && ev.target.closest("#__exactmotion-host")) return;

      var rootRect = root.getBoundingClientRect();
      var inside =
        ev.clientX >= rootRect.left &&
        ev.clientX <= rootRect.right &&
        ev.clientY >= rootRect.top &&
        ev.clientY <= rootRect.bottom;

      var normX = rootRect.width > 0 ? clamp(((ev.clientX - rootRect.left) / rootRect.width) * 2 - 1, -1, 1) : 0;
      var normY = rootRect.height > 0 ? clamp(((ev.clientY - rootRect.top) / rootRect.height) * 2 - 1, -1, 1) : 0;

      lastPointer = {
        normX: round(normX, 3),
        normY: round(normY, 3),
        inside: inside,
        clientX: round(ev.clientX, 1),
        clientY: round(ev.clientY, 1)
      };

      if (inside && pointerSamples.length < 450) {
        var hoverTarget = currentHoverEl || root;
        var localRect = hoverTarget.getBoundingClientRect();
        var localNormX = localRect.width > 0 ? clamp(((ev.clientX - localRect.left) / localRect.width) * 2 - 1, -1, 1) : normX;
        var localNormY = localRect.height > 0 ? clamp(((ev.clientY - localRect.top) / localRect.height) * 2 - 1, -1, 1) : normY;

        // Check pointer-driven inline CSS vars (--x, --y, --mouse-x, --mouse-y)
        var customPointerVars = {};
        var inlineStyle = hoverTarget.style;
        if (inlineStyle && inlineStyle.length > 0) {
          for (var s = 0; s < inlineStyle.length; s++) {
            var p = inlineStyle[s];
            if (p.indexOf("--") === 0 && /x|y|mouse|cursor|spot|angle|rot|tilt/i.test(p)) {
              customPointerVars[p] = inlineStyle.getPropertyValue(p).trim();
            }
          }
        }

        pointerSamples.push({
          t: round(performance.now() - startTime, 1),
          emId: hoverTarget.getAttribute("data-em-id") || "em-0",
          localX: round(localNormX, 3),
          localY: round(localNormY, 3),
          snap: snapshotVisualProps(hoverTarget),
          cssVars: customPointerVars
        });
      }
    }

    function onClick(ev) {
      if (!isRecording) return;
      var raw = ev.target;
      if (!raw || raw.nodeType !== 1) return;
      if (raw.id === "__exactmotion-host" || (raw.closest && raw.closest("#__exactmotion-host"))) return;
      if (!root.contains(raw)) return;

      var resolved = resolveInteractiveNode(raw, root) || raw;
      promoteElement(resolved, true);
      var tNow = round(performance.now() - startTime, 1);

      interactionEvents.push({
        type: "click",
        t: tNow,
        emId: resolved.getAttribute("data-em-id"),
        selector: extractor.describeElement(resolved),
        label: (resolved.textContent || "").trim().replace(/\s+/g, " ").slice(0, 48)
      });

      setTimeout(function () {
        if (isRecording) collectWAAPI("click:" + extractor.describeElement(resolved));
      }, 45);
    }

    function setupMutationObserver() {
      mutationObserver = new MutationObserver(function (mutations) {
        if (!isRecording) return;
        var tNow = round(performance.now() - startTime, 1);
        for (var i = 0; i < mutations.length; i++) {
          var m = mutations[i];
          var el = m.target;
          if (!el || el.nodeType !== 1) continue;
          if (el.id === "__exactmotion-host" || (el.closest && el.closest("#__exactmotion-host"))) continue;

          // Instantly promote mutated subtree element to 60fps sampler!
          promoteElement(el, false);

          if (m.type === "attributes" && m.attributeName !== "style" && m.attributeName !== "data-em-id") {
            if (mutationLog.length < 120) {
              mutationLog.push({
                t: tNow,
                emId: el.getAttribute("data-em-id"),
                selector: extractor.describeElement(el),
                attribute: m.attributeName,
                oldValue: m.oldValue,
                newValue: el.getAttribute(m.attributeName)
              });
            }
          } else if (m.type === "childList" && (m.addedNodes.length > 0 || m.removedNodes.length > 0)) {
            for (var a = 0; a < m.addedNodes.length; a++) {
              var added = m.addedNodes[a];
              if (added && added.nodeType === 1) {
                if (!added.hasAttribute("data-em-id")) {
                  added.setAttribute("data-em-id", "em-dyn-" + mutationLog.length + "-" + a);
                }
                promoteElement(added, true);
              }
            }
            if (mutationLog.length < 120) {
              mutationLog.push({
                t: tNow,
                emId: el.getAttribute("data-em-id"),
                selector: extractor.describeElement(el),
                childListChange: "+" + m.addedNodes.length + " / -" + m.removedNodes.length
              });
            }
          }
        }
      });

      mutationObserver.observe(root, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeOldValue: true,
        attributeFilter: [
          "style",
          "class",
          "data-state",
          "data-active",
          "data-open",
          "aria-expanded",
          "aria-selected",
          "aria-hidden",
          "open",
          "hidden"
        ]
      });
    }

    function tick(now) {
      if (!isRecording) return;
      var elapsed = now - startTime;
      frameCount++;

      if (lastFrameTime > 0) {
        var dt = now - lastFrameTime;
        if (dt > 0) {
          fpsEstimate = round(fpsEstimate * 0.9 + (1000 / dt) * 0.1, 0);
        }
      }
      var dtSec = lastFrameTime > 0 ? Math.max(0.001, (now - lastFrameTime) / 1000) : 0.016;
      lastFrameTime = now;

      // Sample scroll state
      var sc = computeCurrentScrollMetrics();
      var dyScroll = sc.windowScrollY - lastScrollMetricY;
      lastScrollMetricY = sc.windowScrollY;
      lastScrollVelocity = round(dyScroll / dtSec, 0);
      if (Math.abs(dyScroll) > 0.4) {
        scrollDirection = dyScroll > 0 ? "down" : "up";
      } else if (elapsed - lastScrollActivityTime > 220) {
        scrollDirection = "idle";
      }

      if (sc.primaryProgress < minScrollProg) minScrollProg = sc.primaryProgress;
      if (sc.primaryProgress > maxScrollProg) maxScrollProg = sc.primaryProgress;

      if (
        scrollHistory.length === 0 ||
        Math.abs(scrollHistory[scrollHistory.length - 1].primaryProgress - sc.primaryProgress) > 0.003 ||
        Math.abs(scrollHistory[scrollHistory.length - 1].virtualWheelY - sc.virtualWheelY) > 2
      ) {
        if (scrollHistory.length < 600) {
          scrollHistory.push({
            t: round(elapsed, 1),
            primaryProgress: sc.primaryProgress,
            viewportProgress: sc.viewportProgress,
            stickyPinProgress: sc.stickyPinProgress,
            innerProgress: sc.innerProgress,
            virtualWheelY: sc.virtualWheelY,
            velocity: lastScrollVelocity,
            direction: scrollDirection
          });
        }
      }

      // Sample every promoted subtree element at 60fps
      activeElements.forEach(function (el, emId) {
        if (!el.isConnected) return;
        var snap;
        try {
          snap = snapshotVisualProps(el);
        } catch (_) {
          return;
        }
        var prev = lastSnapshots.get(emId);
        if (!prev || hasVisualDiff(prev, snap)) {
          lastSnapshots.set(emId, snap);
          var traj = elementTrajectories.get(emId);
          if (traj && traj.length < 480) {
            traj.push({
              t: round(elapsed, 1),
              scrollP: sc.primaryProgress,
              viewportP: sc.viewportProgress,
              stickyP: sc.stickyPinProgress,
              innerP: sc.innerProgress,
              wheelY: sc.virtualWheelY,
              hoverActive: Boolean(currentHoverEl && (currentHoverEl === el || currentHoverEl.contains(el))),
              ptrX: lastPointer.normX,
              ptrY: lastPointer.normY,
              snap: snap
            });
          }
        }
      });

      if (currentHoverSession) {
        sampleActiveHoverPeak(currentHoverSession);
      }

      if (frameCount % 6 === 0) {
        var animatedCount = 0;
        elementTrajectories.forEach(function (traj) {
          if (traj.length > 1) animatedCount++;
        });
        onStatusUpdate({
          elapsedSec: round(elapsed / 1000, 1),
          fps: clamp(fpsEstimate, 15, 144),
          scrollProgress: sc.primaryProgress,
          scrollMin: minScrollProg === 1 ? sc.primaryProgress : minScrollProg,
          scrollMax: maxScrollProg === 0 ? sc.primaryProgress : maxScrollProg,
          scrollDirection: scrollDirection,
          scrollSource: sc.primarySource,
          wheelEvents: wheelEventsCount,
          hoverCount: hoverSessions.length + (currentHoverSession ? 1 : 0),
          clickCount: interactionEvents.length,
          animatedNodes: animatedCount,
          trackedNodes: activeElements.size
        });
      }

      rafId = requestAnimationFrame(tick);
    }

    // Analyze all recorded trajectories into Scroll-Scrub, Scroll-Reveal, Hover, Tilt/Magnetic, Arc-List, Stagger
    function compileMotionIntelligence() {
      if (currentHoverSession) {
        finalizeHoverSession(performance.now() - startTime);
      }
      collectWAAPI("final");

      var scrollScrubAnimations = [];
      var scrollRevealAnimations = [];
      var timeDrivenAnimations = [];
      var wheelRange = maxWheelY - minWheelY;
      var scrollSpan = Math.max(0, maxScrollProg - minScrollProg);

      elementTrajectories.forEach(function (traj, emId) {
        if (!traj || traj.length < 2) return;
        var el = activeElements.get(emId);
        if (!el) return;

        var firstSnap = traj[0].snap;
        var lastSnap = traj[traj.length - 1].snap;

        // Determine which numeric channels actually varied (including clip-path, blur filter, and SVG stroke-dashoffset!)
        var numericChannels = [
          "tx",
          "ty",
          "tz",
          "scaleX",
          "scaleY",
          "rotateX",
          "rotateY",
          "rotateZ",
          "skewX",
          "opacity",
          "clipMetric",
          "filterMetric",
          "dashMetric"
        ];
        var activeChannels = [];
        for (var c = 0; c < numericChannels.length; c++) {
          var ch = numericChannels[c];
          var lo = Infinity, hi = -Infinity;
          for (var s = 0; s < traj.length; s++) {
            var v = traj[s].snap[ch];
            if (v < lo) lo = v;
            if (v > hi) hi = v;
          }
          var threshold = (ch === "scaleX" || ch === "scaleY" || ch === "opacity") ? 0.015 : 0.8;
          if (hi - lo > threshold) {
            activeChannels.push({ name: ch, min: round(lo, 3), max: round(hi, 3), span: round(hi - lo, 3) });
          }
        }

        // Non-numeric style changes (clipPath, filter, colors, boxShadow)
        var styleChanges = summarizeDiff(firstSnap, lastSnap);
        if (activeChannels.length === 0 && Object.keys(styleChanges).length === 0) return;

        // Check correlation with scroll progress OR wheel accumulation
        var bestScrollCorr = 0;
        var scrollDriverType = "viewport-scroll";
        var primaryChan = activeChannels.length > 0 ? activeChannels[0].name : null;

        if (primaryChan && traj.length >= 5) {
          var vals = traj.map(function (pt) { return pt.snap[primaryChan]; });
          var scrollPs = traj.map(function (pt) { return pt.scrollP; });
          var wheelYs = traj.map(function (pt) { return pt.wheelY; });

          var rScroll = Math.abs(pearsonCorrelation(scrollPs, vals));
          var rWheel = wheelRange > 30 ? Math.abs(pearsonCorrelation(wheelYs, vals)) : 0;

          if (rWheel > rScroll && rWheel >= 0.7) {
            bestScrollCorr = rWheel;
            scrollDriverType = "wheel-virtual-scroll";
          } else {
            bestScrollCorr = rScroll;
            scrollDriverType = scrollHistory.length > 0 && activeInnerScroller ? "inner-container-scroll" : "viewport-scroll";
          }
        }

        var mostlyHover = traj.filter(function (pt) { return pt.hoverActive; }).length > traj.length * 0.55;

        // Classify: SCROLL_SCRUB vs SCROLL_REVEAL vs HOVER/TIMELINE
        if (!mostlyHover && bestScrollCorr >= 0.72 && (scrollSpan >= 0.06 || wheelRange > 40)) {
          // Build 7-stop Scroll Keyframe Table across observed progress
          var useWheel = scrollDriverType === "wheel-virtual-scroll";
          var pMin = useWheel ? minWheelY : minScrollProg;
          var pMax = useWheel ? maxWheelY : maxScrollProg;
          var pSpan = Math.max(0.0001, pMax - pMin);

          var stops = [0, 0.16, 0.33, 0.5, 0.67, 0.84, 1.0];
          var scrollKeyframes = [];
          for (var stIdx = 0; stIdx < stops.length; stIdx++) {
            var targetVal = pMin + stops[stIdx] * pSpan;
            var nearest = traj[0];
            var bestDist = Infinity;
            for (var ti = 0; ti < traj.length; ti++) {
              var curMetric = useWheel ? traj[ti].wheelY : traj[ti].scrollP;
              var dist = Math.abs(curMetric - targetVal);
              if (dist < bestDist) {
                bestDist = dist;
                nearest = traj[ti];
              }
            }
            scrollKeyframes.push({
              scrollProgressPercent: Math.round((useWheel ? stops[stIdx] : nearest.scrollP) * 100) + "%",
              tx: nearest.snap.tx,
              ty: nearest.snap.ty,
              scaleX: nearest.snap.scaleX,
              scaleY: nearest.snap.scaleY,
              rotateX: nearest.snap.rotateX,
              rotateY: nearest.snap.rotateY,
              rotateZ: nearest.snap.rotateZ,
              skewX: nearest.snap.skewX,
              opacity: nearest.snap.opacity,
              clipPath: nearest.snap.clipPath !== "none" ? nearest.snap.clipPath : undefined,
              filter: nearest.snap.filter !== "none" ? nearest.snap.filter : undefined
            });
          }

          scrollScrubAnimations.push({
            emId: emId,
            selector: extractor.describeElement(el),
            driver: scrollDriverType,
            correlationR: round(bestScrollCorr, 3),
            channels: activeChannels,
            keyframesByScroll: scrollKeyframes
          });
        } else if (!mostlyHover && (scrollEventsCount > 0 || wheelEventsCount > 0) && traj[0].t > 120) {
          // Scroll-Triggered Reveal (fired once threshold crossed)
          var curveSamples = primaryChan
            ? traj.map(function (pt) {
                var o = { t: pt.t };
                o[primaryChan] = pt.snap[primaryChan];
                return o;
              })
            : [];
          scrollRevealAnimations.push({
            emId: emId,
            selector: extractor.describeElement(el),
            triggerScrollProgress: round(traj[0].scrollP, 3),
            startTimeMs: traj[0].t,
            endTimeMs: traj[traj.length - 1].t,
            deltas: summarizeDiff(firstSnap, lastSnap),
            physics: primaryChan ? analyzeCurvePhysics(curveSamples, primaryChan) : { durationMs: round(traj[traj.length - 1].t - traj[0].t, 0) }
          });
        } else if (!mostlyHover) {
          var tSamples = primaryChan
            ? traj.map(function (pt) {
                var o2 = { t: pt.t };
                o2[primaryChan] = pt.snap[primaryChan];
                return o2;
              })
            : [];
          timeDrivenAnimations.push({
            emId: emId,
            selector: extractor.describeElement(el),
            startTimeMs: traj[0].t,
            endTimeMs: traj[traj.length - 1].t,
            sampleCount: traj.length,
            deltas: summarizeDiff(firstSnap, lastSnap),
            physics: primaryChan ? analyzeCurvePhysics(tSamples, primaryChan) : { durationMs: round(traj[traj.length - 1].t - traj[0].t, 0) }
          });
        }
      });

      // Detect Sibling Stagger Groups in Scroll Reveals or Entrance Animations
      var staggerGroups = [];
      var revealPool = scrollRevealAnimations.concat(timeDrivenAnimations);
      if (revealPool.length >= 2) {
        var byParent = new Map();
        for (var r = 0; r < revealPool.length; r++) {
          var item = revealPool[r];
          var domNode = activeElements.get(item.emId);
          var parentKey = domNode && domNode.parentElement ? (domNode.parentElement.getAttribute("data-em-id") || "root") : "root";
          if (!byParent.has(parentKey)) byParent.set(parentKey, []);
          byParent.get(parentKey).push(item);
        }
        byParent.forEach(function (siblings, pKey) {
          if (siblings.length >= 2) {
            siblings.sort(function (a, b) { return a.startTimeMs - b.startTimeMs; });
            var diffs = [];
            for (var k = 1; k < siblings.length; k++) {
              var dt = siblings[k].startTimeMs - siblings[k - 1].startTimeMs;
              if (dt >= 15 && dt <= 450) diffs.push(dt);
            }
            if (diffs.length >= 1) {
              var avgStagger = round(diffs.reduce(function (a, b) { return a + b; }, 0) / diffs.length, 0);
              staggerGroups.push({
                parentContainerEmId: pKey,
                itemCount: siblings.length,
                staggerDelayMs: avgStagger,
                items: siblings.map(function (s) { return s.selector; }).slice(0, 8)
              });
            }
          }
        });
      }

      // Detect Arc / Curved Path Mechanics (like pro.reactbits.dev/docs/components/arc-list!)
      var arcMechanics = null;
      if (scrollScrubAnimations.length >= 3) {
        var arcCandidates = scrollScrubAnimations.filter(function (scAnim) {
          var hasX = scAnim.channels.some(function (c) { return c.name === "tx" && c.span > 6; });
          var hasYOrRot = scAnim.channels.some(function (c) { return (c.name === "ty" && c.span > 10) || (c.name === "rotateZ" && c.span > 2); });
          return hasX && hasYOrRot;
        });
        if (arcCandidates.length >= 3) {
          var maxRot = 0;
          var maxArcX = 0;
          arcCandidates.forEach(function (ac) {
            ac.channels.forEach(function (c) {
              if (c.name === "rotateZ") maxRot = Math.max(maxRot, c.span / 2);
              if (c.name === "tx") maxArcX = Math.max(maxArcX, c.span);
            });
          });
          arcMechanics = {
            detected: true,
            itemCount: arcCandidates.length,
            estimatedMaxRotationDeg: round(maxRot, 1),
            horizontalArcDisplacementPx: round(maxArcX, 1),
            formulaHint: "Items travel along a circular arc: angle = offsetFromCenter * angleStep; x = radius * (1 - Math.cos(angle)); y = radius * Math.sin(angle); rotateZ = angleDeg;"
          };
        }
      }

      // Compile Hover Interactions + 3D Tilt / Magnetic Pointer Physics
      var compiledHovers = [];
      var seenHoverSelectors = new Set();
      for (var h = 0; h < hoverSessions.length; h++) {
        var hs = hoverSessions[h];
        if (!hs.enterBaseline || !hs.peakSnapshot) continue;
        var selfDiff = summarizeDiff(hs.enterBaseline, hs.peakSnapshot);
        var hasSelfChange = Object.keys(selfDiff).length > 0;
        var hasChildCascade = hs.childCascades && hs.childCascades.length > 0;

        if ((hasSelfChange || hasChildCascade) && !seenHoverSelectors.has(hs.selector)) {
          seenHoverSelectors.add(hs.selector);
          // Check trajectory during hover window for physics estimation
          var hTraj = (elementTrajectories.get(hs.emId) || []).filter(function (pt) {
            return pt.t >= hs.tEnter - 10 && (hs.tLeave === null || pt.t <= hs.tLeave + 20);
          });
          var hoverProp = Math.abs(hs.peakSnapshot.scaleX - hs.enterBaseline.scaleX) > 0.008 ? "scaleX" : "ty";
          var hoverPhysics = hTraj.length >= 3
            ? analyzeCurvePhysics(
                hTraj.map(function (pt) {
                  var obj = { t: pt.t };
                  obj[hoverProp] = pt.snap[hoverProp];
                  return obj;
                }),
                hoverProp
              )
            : { type: "css-transition", cssTransition: hs.peakSnapshot.transition };

          compiledHovers.push({
            selector: hs.selector,
            emId: hs.emId,
            label: hs.label,
            hoverDurationObservedMs: hs.tLeave ? round(hs.tLeave - hs.tEnter, 0) : null,
            selfDeltas: selfDiff,
            cssTransitionProperty: hs.peakSnapshot.transition !== "all 0s ease 0s" ? hs.peakSnapshot.transition : null,
            physics: hoverPhysics,
            childCascades: hs.childCascades
          });
        }
      }

      // Analyze Pointer-Move Reactive Effects (3D Perspective Tilt / Magnetic Button / Spotlight Vars)
      var pointerReactiveEffects = [];
      if (pointerSamples.length >= 8) {
        var byEm = new Map();
        for (var psIdx = 0; psIdx < pointerSamples.length; psIdx++) {
          var ps = pointerSamples[psIdx];
          if (!byEm.has(ps.emId)) byEm.set(ps.emId, []);
          byEm.get(ps.emId).push(ps);
        }
        byEm.forEach(function (samples, pEmId) {
          if (samples.length < 6) return;
          var xs = samples.map(function (s) { return s.localX; });
          var ys = samples.map(function (s) { return s.localY; });
          var rotYs = samples.map(function (s) { return s.snap.rotateY; });
          var rotXs = samples.map(function (s) { return s.snap.rotateX; });
          var txs = samples.map(function (s) { return s.snap.tx; });
          var tys = samples.map(function (s) { return s.snap.ty; });

          var corrTiltY = pearsonCorrelation(xs, rotYs);
          var corrTiltX = pearsonCorrelation(ys, rotXs);
          var corrMagX = pearsonCorrelation(xs, txs);
          var corrMagY = pearsonCorrelation(ys, tys);

          var maxRotY = Math.max.apply(null, rotYs.map(Math.abs));
          var maxRotX = Math.max.apply(null, rotXs.map(Math.abs));
          var maxTx = Math.max.apply(null, txs.map(Math.abs));
          var maxTy = Math.max.apply(null, tys.map(Math.abs));

          var targetEl = activeElements.get(pEmId) || root;

          if ((Math.abs(corrTiltY) > 0.65 || Math.abs(corrTiltX) > 0.65) && (maxRotY > 1.2 || maxRotX > 1.2)) {
            pointerReactiveEffects.push({
              type: "3D_PERSPECTIVE_TILT",
              emId: pEmId,
              selector: extractor.describeElement(targetEl),
              maxRotateXDeg: round(maxRotX, 1),
              maxRotateYDeg: round(maxRotY, 1),
              invertX: corrTiltX < 0,
              equation: "rotateY = normX * " + round(maxRotY * (corrTiltY >= 0 ? 1 : -1), 1) + "deg; rotateX = normY * " + round(maxRotX * (corrTiltX >= 0 ? 1 : -1), 1) + "deg;"
            });
          } else if (Math.abs(corrMagX) > 0.68 && Math.abs(corrMagY) > 0.68 && (maxTx > 2 || maxTy > 2)) {
            pointerReactiveEffects.push({
              type: "MAGNETIC_CURSOR_PULL",
              emId: pEmId,
              selector: extractor.describeElement(targetEl),
              maxPullXPx: round(maxTx, 1),
              maxPullYPx: round(maxTy, 1),
              equation: "translateX = normX * " + round(maxTx, 1) + "px; translateY = normY * " + round(maxTy, 1) + "px (with spring return on pointerleave);"
            });
          }

          // Check custom CSS spotlight vars
          var sampleWithVars = samples.find(function (s) { return Object.keys(s.cssVars).length > 0; });
          if (sampleWithVars) {
            pointerReactiveEffects.push({
              type: "CURSOR_CSS_VARIABLES_SPOTLIGHT",
              emId: pEmId,
              selector: extractor.describeElement(targetEl),
              cssVariablesUpdatedOnMove: Object.keys(sampleWithVars.cssVars),
              sampleValues: sampleWithVars.cssVars
            });
          }
        });
      }

      return {
        recordingSummary: {
          durationSec: round((performance.now() - startTime) / 1000, 2),
          totalFramesSampled: frameCount,
          averageFps: fpsEstimate,
          scrollCoverageMin: minScrollProg === 1 ? 0 : round(minScrollProg, 3),
          scrollCoverageMax: round(maxScrollProg, 3),
          scrollEventsRecorded: scrollEventsCount,
          wheelEventsRecorded: wheelEventsCount,
          hoverInteractionsRecorded: compiledHovers.length,
          rawHoverCount: hoverSessions.length,
          clickEventsRecorded: interactionEvents.length,
          domMutationsRecorded: mutationLog.length
        },
        scrollScrubAnimations: scrollScrubAnimations,
        scrollRevealAnimations: scrollRevealAnimations,
        arcMechanics: arcMechanics,
        staggerGroups: staggerGroups,
        hoverInteractions: compiledHovers,
        pointerReactiveEffects: pointerReactiveEffects,
        waapiAnimations: Array.from(waapiCaptured.values()),
        timeDrivenAnimations: timeDrivenAnimations,
        interactiveStateMachine: {
          clicks: interactionEvents,
          mutations: mutationLog.slice(0, 60)
        }
      };
    }

    // Automated Smooth Scroll Sweep (works alongside or instead of manual scroll!)
    function runAutoScrollSweep(onDone) {
      if (!isRecording) {
        if (onDone) onDone();
        return;
      }

      // If an inner scrollable container exists inside root, sweep it first!
      if (activeInnerScroller && activeInnerScroller.scrollHeight > activeInnerScroller.clientHeight + 12) {
        var startInner = activeInnerScroller.scrollTop;
        var maxInner = activeInnerScroller.scrollHeight - activeInnerScroller.clientHeight;
        var steps = 45;
        var idx = 0;
        var timer = setInterval(function () {
          if (!isRecording || idx > steps) {
            clearInterval(timer);
            activeInnerScroller.scrollTop = startInner;
            if (onDone) onDone();
            return;
          }
          var p = idx / steps;
          activeInnerScroller.scrollTop = p <= 0.8 ? (p / 0.8) * maxInner : (1 - (p - 0.8) / 0.2) * maxInner;
          // Also dispatch wheel event for wheel-listeners like ArcList
          activeInnerScroller.dispatchEvent(new WheelEvent("wheel", { deltaY: 36, bubbles: true }));
          idx++;
        }, 32);
        return;
      }

      // Otherwise sweep window scroll across the target section's full viewport/sticky range
      var origY = window.scrollY;
      var rect = root.getBoundingClientRect();
      var absTop = rect.top + origY;
      var vh = window.innerHeight;
      var sweepStart = Math.max(0, absTop - vh * 0.85);
      var sweepEnd = Math.min(
        Math.max(0, document.documentElement.scrollHeight - vh),
        absTop + rect.height - vh * 0.15
      );

      if (Math.abs(sweepEnd - sweepStart) < 20) {
        // Dispatch synthetic wheel sweep directly onto root (for wheel-hijacked components!)
        var wStep = 0;
        var wTimer = setInterval(function () {
          if (!isRecording || wStep >= 24) {
            clearInterval(wTimer);
            if (onDone) onDone();
            return;
          }
          var delta = wStep < 16 ? 55 : -55;
          root.dispatchEvent(new WheelEvent("wheel", { deltaY: delta, bubbles: true, cancelable: true }));
          wStep++;
        }, 45);
        return;
      }

      var totalMs = 2400;
      var t0 = performance.now();
      function stepSweep(now) {
        if (!isRecording) {
          window.scrollTo(0, origY);
          if (onDone) onDone();
          return;
        }
        var u = clamp((now - t0) / totalMs, 0, 1);
        // Smooth ease through sweepStart -> sweepEnd (0..0.82), then return to origY (0.82..1.0)
        var targetY;
        if (u <= 0.82) {
          var k = u / 0.82;
          var eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          targetY = sweepStart + (sweepEnd - sweepStart) * eased;
        } else {
          var r = (u - 0.82) / 0.18;
          targetY = sweepEnd + (origY - sweepEnd) * r;
        }
        window.scrollTo(0, targetY);
        if (u < 1) {
          requestAnimationFrame(stepSweep);
        } else {
          window.scrollTo(0, origY);
          if (onDone) onDone();
        }
      }
      requestAnimationFrame(stepSweep);
    }

    // Automated Hover Probe across interactive child elements inside root
    function runAutoHoverProbe(onDone) {
      if (!isRecording) {
        if (onDone) onDone();
        return;
      }
      var targets = Array.prototype.slice.call(
        root.querySelectorAll('a, button, li, [role="button"], [tabindex], article, [data-w-id]'),
        0,
        8
      );
      if (targets.length === 0) {
        targets = Array.prototype.slice.call(root.children || [], 0, 5);
      }

      var idx = 0;
      function probeNext() {
        if (!isRecording || idx >= targets.length) {
          if (onDone) onDone();
          return;
        }
        var el = targets[idx++];
        var r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) {
          probeNext();
          return;
        }
        var cx = r.left + r.width * 0.5;
        var cy = r.top + r.height * 0.5;
        el.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, clientX: cx, clientY: cy }));
        el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, clientX: cx, clientY: cy }));
        el.dispatchEvent(new MouseEvent("mouseenter", { bubbles: false, clientX: cx, clientY: cy }));
        el.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: cx + r.width * 0.25, clientY: cy - r.height * 0.2 }));

        setTimeout(function () {
          el.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, clientX: 0, clientY: 0 }));
          el.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, clientX: 0, clientY: 0 }));
          el.dispatchEvent(new MouseEvent("mouseleave", { bubbles: false, clientX: 0, clientY: 0 }));
          setTimeout(probeNext, 90);
        }, 210);
      }
      probeNext();
    }

    function start() {
      if (isRecording) return;
      isRecording = true;
      startTime = performance.now();
      lastFrameTime = startTime;
      frameCount = 0;

      seedInitialCandidates();
      collectWAAPI("initial-mount");
      setupMutationObserver();

      document.addEventListener("scroll", onAnyScroll, { capture: true, passive: true });
      window.addEventListener("scroll", onAnyScroll, { passive: true });
      document.addEventListener("wheel", onWheel, { capture: true, passive: true });
      document.addEventListener("pointerover", onPointerOver, { capture: true, passive: true });
      document.addEventListener("pointerout", onPointerOut, { capture: true, passive: true });
      document.addEventListener("pointermove", onPointerMove, { capture: true, passive: true });
      document.addEventListener("click", onClick, { capture: true, passive: true });

      rafId = requestAnimationFrame(tick);
    }

    function stop() {
      if (!isRecording) return compileMotionIntelligence();
      isRecording = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (mutationObserver) mutationObserver.disconnect();

      document.removeEventListener("scroll", onAnyScroll, { capture: true });
      window.removeEventListener("scroll", onAnyScroll);
      document.removeEventListener("wheel", onWheel, { capture: true });
      document.removeEventListener("pointerover", onPointerOver, { capture: true });
      document.removeEventListener("pointerout", onPointerOut, { capture: true });
      document.removeEventListener("pointermove", onPointerMove, { capture: true });
      document.removeEventListener("click", onClick, { capture: true });

      return compileMotionIntelligence();
    }

    return {
      start: start,
      stop: stop,
      runAutoScrollSweep: runAutoScrollSweep,
      runAutoHoverProbe: runAutoHoverProbe,
      isRecording: function () { return isRecording; }
    };
  }

  NS.MotionRecorder = {
    createRecorder: createRecorder,
    decomposeTransform: decomposeTransform
  };
})();
