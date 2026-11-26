(function () {
  if (window.__ExactMotionPageBridgeInstalled) return;
  window.__ExactMotionPageBridgeInstalled = true;

  function safeSerialize(val, depth) {
    if (depth === undefined) depth = 0;
    if (depth > 4) return undefined;
    if (val === null || val === undefined) return val;
    var t = typeof val;
    if (t === "string") return val.length > 260 ? val.slice(0, 260) + "..." : val;
    if (t === "number") return Number.isFinite(val) ? Math.round(val * 10000) / 10000 : undefined;
    if (t === "boolean") return val;
    if (t === "function" || t === "symbol") return undefined;

    // Detect MotionValue-like objects (Framer Motion / Motion)
    if (t === "object") {
      if (val instanceof Node || val instanceof Window || val instanceof Event) {
        return undefined;
      }
      if (typeof val.get === "function" && ("current" in val || "prev" in val || "velocity" in val)) {
        try {
          return { __motionValue: safeSerialize(val.get(), depth + 1) };
        } catch (_) {
          return "[MotionValue]";
        }
      }
      if (Array.isArray(val)) {
        if (val.length > 16) return val.slice(0, 16).map(function (x) { return safeSerialize(x, depth + 1); });
        return val.map(function (x) { return safeSerialize(x, depth + 1); });
      }
      var out = {};
      var keys = Object.keys(val);
      var count = 0;
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (k.startsWith("_") || k.startsWith("$") || k === "children" || k === "ref" || k === "ownerDocument") continue;
        try {
          var sv = safeSerialize(val[k], depth + 1);
          if (sv !== undefined) {
            out[k] = sv;
            count++;
            if (count >= 24) break;
          }
        } catch (_) {}
      }
      return count > 0 ? out : undefined;
    }
    return undefined;
  }

  function getEmSelector(el) {
    if (!el || el.nodeType !== 1) return "unknown";
    var emId = el.getAttribute("data-em-id");
    if (emId) return '[data-em-id="' + emId + '"]';
    if (el.id) return "#" + el.id;
    var cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
    return el.tagName.toLowerCase() + (cls ? "." + cls : "");
  }

  function inspectReactAndMotion(root) {
    var motionConfigs = [];
    var componentSignature = [];
    var seenComp = new Set();

    var nodes = [root].concat(Array.prototype.slice.call(root.querySelectorAll("*"), 0, 140));
    var motionKeys = [
      "initial",
      "animate",
      "exit",
      "whileHover",
      "whileTap",
      "whileFocus",
      "whileDrag",
      "whileInView",
      "viewport",
      "transition",
      "variants",
      "layout",
      "layoutId",
      "drag",
      "dragConstraints",
      "dragElastic"
    ];

    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var keys = Object.keys(el);
      var propsKey = null;
      var fiberKey = null;
      for (var k = 0; k < keys.length; k++) {
        if (keys[k].indexOf("__reactProps$") === 0) propsKey = keys[k];
        if (keys[k].indexOf("__reactFiber$") === 0 || keys[k].indexOf("__reactInternalInstance$") === 0) {
          fiberKey = keys[k];
        }
      }

      if (propsKey && el[propsKey]) {
        var rProps = el[propsKey];
        var foundMotion = {};
        var hasMotion = false;
        for (var m = 0; m < motionKeys.length; m++) {
          var mk = motionKeys[m];
          if (rProps[mk] !== undefined) {
            var serialized = safeSerialize(rProps[mk], 0);
            if (serialized !== undefined) {
              foundMotion[mk] = serialized;
              hasMotion = true;
            }
          }
        }
        if (hasMotion && motionConfigs.length < 25) {
          motionConfigs.push({
            selector: getEmSelector(el),
            props: foundMotion
          });
        }
      }

      if (fiberKey && el[fiberKey] && componentSignature.length < 15) {
        var curr = el[fiberKey];
        var hops = 0;
        while (curr && hops < 6) {
          var type = curr.elementType || curr.type;
          var name = type && (type.displayName || type.name);
          if (name && typeof name === "string" && name.length > 1 && !/^(div|span|p|a|button|Primitive|Slot|MotionComponent)$/i.test(name)) {
            if (!seenComp.has(name)) {
              seenComp.add(name);
              var memoProps = safeSerialize(curr.memoizedProps, 1);
              componentSignature.push({
                componentName: name,
                props: memoProps
              });
            }
          }
          curr = curr.return;
          hops++;
        }
      }
    }

    return {
      hasReact: seenComp.size > 0 || motionConfigs.length > 0,
      components: componentSignature,
      framerMotionNodes: motionConfigs
    };
  }

  function inspectGSAP(root) {
    var result = {
      detected: false,
      version: null,
      scrollTriggers: [],
      activeTweens: []
    };

    var gsap = window.gsap || window.GreenSockGlobals && window.GreenSockGlobals.gsap;
    if (!gsap) return result;

    result.detected = true;
    result.version = gsap.version || "3.x";

    var ST = window.ScrollTrigger || (gsap.core && gsap.core.globals && gsap.core.globals().ScrollTrigger);
    if (ST && typeof ST.getAll === "function") {
      try {
        var triggers = ST.getAll();
        for (var i = 0; i < triggers.length; i++) {
          var st = triggers[i];
          var trigEl = st.trigger || st.pin;
          var relevant = false;
          if (trigEl && trigEl.nodeType === 1) {
            relevant = root.contains(trigEl) || trigEl.contains(root);
          }
          if (!relevant && st.animation && typeof st.animation.targets === "function") {
            var targs = st.animation.targets();
            for (var j = 0; j < targs.length; j++) {
              if (targs[j] && targs[j].nodeType === 1 && (root.contains(targs[j]) || targs[j].contains(root))) {
                relevant = true;
                break;
              }
            }
          }
          if (relevant && result.scrollTriggers.length < 20) {
            var vars = st.vars || {};
            var animTargets = [];
            if (st.animation && typeof st.animation.targets === "function") {
              animTargets = st.animation.targets()
                .filter(function (n) { return n && n.nodeType === 1; })
                .slice(0, 8)
                .map(getEmSelector);
            }
            result.scrollTriggers.push({
              trigger: trigEl ? getEmSelector(trigEl) : null,
              pin: st.pin ? (st.pin === true ? true : getEmSelector(st.pin)) : false,
              scrub: vars.scrub !== undefined ? vars.scrub : false,
              start: typeof vars.start === "string" || typeof vars.start === "number" ? vars.start : String(st.start || ""),
              end: typeof vars.end === "string" || typeof vars.end === "number" ? vars.end : String(st.end || ""),
              toggleActions: vars.toggleActions || null,
              snap: vars.snap !== undefined ? safeSerialize(vars.snap, 1) : null,
              progress: typeof st.progress === "number" ? Math.round(st.progress * 1000) / 1000 : null,
              targets: animTargets
            });
          }
        }
      } catch (_) {}
    }

    if (gsap.globalTimeline && typeof gsap.globalTimeline.getChildren === "function") {
      try {
        var children = gsap.globalTimeline.getChildren(true, true, false);
        for (var c = 0; c < children.length && result.activeTweens.length < 20; c++) {
          var tw = children[c];
          if (typeof tw.targets !== "function") continue;
          var twTargets = tw.targets().filter(function (n) {
            return n && n.nodeType === 1 && root.contains(n);
          });
          if (twTargets.length > 0) {
            result.activeTweens.push({
              targets: twTargets.slice(0, 4).map(getEmSelector),
              duration: typeof tw.duration === "function" ? Math.round(tw.duration() * 1000) / 1000 : null,
              vars: safeSerialize(tw.vars, 1)
            });
          }
        }
      } catch (_) {}
    }

    return result;
  }

  function inspectSmoothScrollAndLibraries(root) {
    var libs = [];
    var smoothScroll = {
      type: "native",
      details: {}
    };

    // Lenis detection
    var htmlCl = document.documentElement.className || "";
    var lenisInst = window.lenis || window.__lenis;
    if (lenisInst || /lenis/i.test(htmlCl)) {
      libs.push("Lenis Smooth Scroll");
      smoothScroll.type = "lenis";
      if (lenisInst && lenisInst.options) {
        smoothScroll.details = safeSerialize({
          lerp: lenisInst.options.lerp,
          duration: lenisInst.options.duration,
          smoothWheel: lenisInst.options.smoothWheel,
          orientation: lenisInst.options.orientation
        }, 1) || {};
      }
    }

    // Locomotive Scroll detection
    var locoNodes = root.querySelectorAll("[data-scroll], [data-scroll-speed], [data-scroll-direction]");
    if (locoNodes.length > 0 || document.querySelector("[data-scroll-container]")) {
      libs.push("Locomotive Scroll");
      if (smoothScroll.type === "native") smoothScroll.type = "locomotive";
      smoothScroll.details.parallaxAttributes = Array.prototype.slice.call(locoNodes, 0, 15).map(function (n) {
        return {
          selector: getEmSelector(n),
          speed: n.getAttribute("data-scroll-speed"),
          direction: n.getAttribute("data-scroll-direction"),
          delay: n.getAttribute("data-scroll-delay")
        };
      });
    }

    // GSAP ScrollSmoother
    if (window.ScrollSmoother && typeof window.ScrollSmoother.get === "function" && window.ScrollSmoother.get()) {
      libs.push("GSAP ScrollSmoother");
      smoothScroll.type = "gsap-scrollsmoother";
    }

    // Webflow IX2
    var wfNodes = root.querySelectorAll("[data-w-id]");
    if (window.Webflow || wfNodes.length > 0 || document.documentElement.hasAttribute("data-wf-site")) {
      libs.push("Webflow IX2 (" + wfNodes.length + " data-w-id triggers)");
    }

    // Swiper
    var swiperEls = [];
    if (root.classList && root.classList.contains("swiper")) swiperEls.push(root);
    swiperEls = swiperEls.concat(Array.prototype.slice.call(root.querySelectorAll(".swiper, .swiper-container")));
    var swiperConfigs = [];
    for (var s = 0; s < swiperEls.length; s++) {
      var sw = swiperEls[s].swiper;
      if (sw && sw.params) {
        swiperConfigs.push({
          selector: getEmSelector(swiperEls[s]),
          slidesPerView: sw.params.slidesPerView,
          spaceBetween: sw.params.spaceBetween,
          speed: sw.params.speed,
          loop: sw.params.loop,
          effect: sw.params.effect,
          freeMode: sw.params.freeMode,
          mousewheel: Boolean(sw.params.mousewheel)
        });
      }
    }
    if (swiperEls.length > 0) libs.push("Swiper.js");

    // Three.js / Canvas / WebGL
    var canvases = [];
    if (root.tagName === "CANVAS") canvases.push(root);
    canvases = canvases.concat(Array.prototype.slice.call(root.querySelectorAll("canvas")));
    var canvasMeta = canvases.map(function (c) {
      return {
        selector: getEmSelector(c),
        width: c.width,
        height: c.height,
        dataEngine: c.getAttribute("data-engine") || null
      };
    });
    if (window.THREE) libs.push("Three.js (r" + (window.THREE.REVISION || "?") + ")");
    if (window.barba) libs.push("Barba.js");
    if (window.lottie || root.querySelector("lottie-player")) libs.push("Lottie");

    // Vue / Nuxt / Next / Astro / Svelte signatures
    if (window.__NUXT__ || root.querySelector("[data-v-app]") || Array.prototype.some.call(root.attributes || [], function (a) { return a.name.indexOf("data-v-") === 0; })) {
      libs.push("Vue / Nuxt");
    }
    if (window.__NEXT_DATA__ || document.querySelector("script[src*='/_next/']")) {
      libs.push("Next.js / React");
    }

    return {
      detectedLibraries: libs,
      smoothScroll: smoothScroll,
      swiperConfigs: swiperConfigs,
      canvases: canvasMeta
    };
  }

  window.addEventListener("__exactmotion_bridge_req__", function (ev) {
    var detail = ev && ev.detail ? ev.detail : {};
    var requestId = detail.requestId || "default";
    var root = document.querySelector('[data-em-root="true"]');

    var payload = {
      requestId: requestId,
      ok: Boolean(root),
      gsap: root ? inspectGSAP(root) : null,
      reactAndMotion: root ? inspectReactAndMotion(root) : null,
      runtime: root ? inspectSmoothScrollAndLibraries(root) : null
    };

    window.dispatchEvent(
      new CustomEvent("__exactmotion_bridge_res__", {
        detail: JSON.stringify(payload)
      })
    );
  });
})();
