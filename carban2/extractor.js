(function () {
  var NS = (globalThis.__ExactMotion = globalThis.__ExactMotion || {});
  if (NS.Extractor) return;

  var ESSENTIAL_PROPS = [
    "display",
    "position",
    "top",
    "right",
    "bottom",
    "left",
    "z-index",
    "width",
    "height",
    "min-width",
    "min-height",
    "max-width",
    "max-height",
    "aspect-ratio",
    "box-sizing",
    "margin",
    "padding",
    "overflow",
    "overflow-x",
    "overflow-y",
    "flex-direction",
    "flex-wrap",
    "flex",
    "flex-grow",
    "flex-shrink",
    "justify-content",
    "align-items",
    "align-content",
    "align-self",
    "gap",
    "row-gap",
    "column-gap",
    "grid-template-columns",
    "grid-template-rows",
    "grid-column",
    "grid-row",
    "place-items",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "line-height",
    "letter-spacing",
    "text-align",
    "text-transform",
    "text-decoration",
    "white-space",
    "color",
    "background-color",
    "background-image",
    "background-size",
    "background-position",
    "background-repeat",
    "background-clip",
    "-webkit-background-clip",
    "-webkit-text-fill-color",
    "border",
    "border-top",
    "border-right",
    "border-bottom",
    "border-left",
    "border-radius",
    "outline",
    "box-shadow",
    "opacity",
    "visibility",
    "pointer-events",
    "cursor",
    "transform",
    "transform-origin",
    "transform-style",
    "perspective",
    "perspective-origin",
    "backface-visibility",
    "filter",
    "backdrop-filter",
    "-webkit-backdrop-filter",
    "mix-blend-mode",
    "clip-path",
    "mask-image",
    "-webkit-mask-image",
    "object-fit",
    "object-position",
    "transition",
    "animation",
    "will-change"
  ];

  var DEFAULT_SKIP_VALUES = {
    "position": "static",
    "top": "auto",
    "right": "auto",
    "bottom": "auto",
    "left": "auto",
    "z-index": "auto",
    "min-width": "0px",
    "min-height": "0px",
    "max-width": "none",
    "max-height": "none",
    "aspect-ratio": "auto",
    "margin": "0px",
    "padding": "0px",
    "overflow": "visible",
    "overflow-x": "visible",
    "overflow-y": "visible",
    "flex-direction": "row",
    "flex-wrap": "nowrap",
    "flex-grow": "0",
    "flex-shrink": "1",
    "justify-content": "normal",
    "align-items": "normal",
    "align-content": "normal",
    "align-self": "auto",
    "gap": "normal",
    "row-gap": "normal",
    "column-gap": "normal",
    "grid-template-columns": "none",
    "grid-template-rows": "none",
    "place-items": "normal",
    "font-style": "normal",
    "letter-spacing": "normal",
    "text-transform": "none",
    "white-space": "normal",
    "background-color": "rgba(0, 0, 0, 0)",
    "background-image": "none",
    "border-radius": "0px",
    "box-shadow": "none",
    "opacity": "1",
    "visibility": "visible",
    "pointer-events": "auto",
    "cursor": "auto",
    "transform": "none",
    "transform-style": "flat",
    "perspective": "none",
    "backface-visibility": "visible",
    "filter": "none",
    "backdrop-filter": "none",
    "-webkit-backdrop-filter": "none",
    "mix-blend-mode": "normal",
    "clip-path": "none",
    "mask-image": "none",
    "-webkit-mask-image": "none",
    "object-fit": "fill",
    "will-change": "auto"
  };

  function toAbsUrl(raw, baseHref) {
    if (!raw || typeof raw !== "string") return raw;
    var trimmed = raw.trim();
    if (
      !trimmed ||
      trimmed.indexOf("data:") === 0 ||
      trimmed.indexOf("blob:") === 0 ||
      trimmed.indexOf("mailto:") === 0 ||
      trimmed.indexOf("tel:") === 0 ||
      trimmed.indexOf("javascript:") === 0 ||
      trimmed.indexOf("#") === 0
    ) {
      return trimmed;
    }
    try {
      return new URL(trimmed, baseHref || document.baseURI || location.href).href;
    } catch (_) {
      return trimmed;
    }
  }

  function resolveCssUrls(cssText, baseHref) {
    if (!cssText || cssText.indexOf("url(") === -1) return cssText;
    return cssText.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, function (match, quote, urlPart) {
      var u = urlPart.trim();
      if (!u || u.indexOf("data:") === 0 || u.indexOf("#") === 0) return match;
      var abs = toAbsUrl(u, baseHref);
      return 'url("' + abs + '")';
    });
  }

  function resolveSrcset(srcset, baseHref) {
    if (!srcset) return srcset;
    return srcset
      .split(",")
      .map(function (entry) {
        var parts = entry.trim().split(/\s+/);
        if (!parts[0]) return entry;
        parts[0] = toAbsUrl(parts[0], baseHref);
        return parts.join(" ");
      })
      .join(", ");
  }

  function tagSubtree(root) {
    if (!root || root.nodeType !== 1) return [];
    // Clear any stale root tag elsewhere
    var prevRoots = document.querySelectorAll('[data-em-root="true"]');
    for (var p = 0; p < prevRoots.length; p++) {
      prevRoots[p].removeAttribute("data-em-root");
    }

    root.setAttribute("data-em-root", "true");
    var all = [root].concat(Array.prototype.slice.call(root.querySelectorAll("*")));
    var tagged = [];
    var idx = 0;
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.id === "__exactmotion-host" || el.closest && el.closest("#__exactmotion-host")) continue;
      var id = "em-" + idx++;
      el.setAttribute("data-em-id", id);
      tagged.push(el);
    }
    return tagged;
  }

  function untagSubtree(root) {
    if (!root || root.nodeType !== 1) return;
    root.removeAttribute("data-em-root");
    var nodes = [root].concat(Array.prototype.slice.call(root.querySelectorAll("[data-em-id]")));
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].removeAttribute("data-em-id");
    }
  }

  function describeElement(el) {
    if (!el || el.nodeType !== 1) return "unknown";
    var emId = el.getAttribute("data-em-id");
    var tag = el.tagName.toLowerCase();
    var idPart = el.id ? "#" + el.id : "";
    var cls = "";
    if (typeof el.className === "string" && el.className.trim()) {
      cls =
        "." +
        el.className
          .trim()
          .split(/\s+/)
          .filter(function (c) {
            return c && c.length < 36 && c.indexOf("__exactmotion") === -1;
          })
          .slice(0, 2)
          .join(".");
      if (cls === ".") cls = "";
    }
    var base = tag + idPart + cls;
    return emId ? base + ' [data-em-id="' + emId + '"]' : base;
  }

  function fingerprintTech(root) {
    var badges = [];
    var details = {
      tailwind: false,
      radixOrShadcn: false,
      framerMotion: false,
      gsapHints: false,
      cssScrollDriven: false,
      webflow: false,
      threeOrCanvas: false,
      svgMotion: false,
      stickyPinArchitecture: false,
      innerScrollContainers: []
    };

    var all = [root].concat(Array.prototype.slice.call(root.querySelectorAll("*"), 0, 300));
    var twRegex = /(?:^|\s)(?:flex|grid|items-center|justify-between|rounded-(?:sm|md|lg|xl|2xl|full)|px-\d|py-\d|text-(?:xs|sm|base|lg|xl|\dxl)|bg-\[|tracking-|backdrop-blur)/;

    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      var cls = typeof el.className === "string" ? el.className : "";
      if (!details.tailwind && twRegex.test(cls)) details.tailwind = true;

      var attrs = el.attributes || [];
      for (var a = 0; a < attrs.length; a++) {
        var an = attrs[a].name;
        if (an.indexOf("data-radix-") === 0 || an === "data-state" || an === "data-slot") {
          details.radixOrShadcn = true;
        }
        if (an.indexOf("data-framer-") === 0 || an === "data-projection-id") {
          details.framerMotion = true;
        }
        if (an === "data-w-id") {
          details.webflow = true;
        }
        if (an.indexOf("data-gsap") === 0 || an === "data-speed" || an === "data-lag") {
          details.gsapHints = true;
        }
      }

      if (el.tagName === "CANVAS") details.threeOrCanvas = true;
      if (el.tagName === "svg" || el.tagName === "path") {
        var st = el.getAttribute("style") || "";
        if (st.indexOf("stroke-dashoffset") !== -1 || el.hasAttribute("stroke-dasharray")) {
          details.svgMotion = true;
        }
      }

      try {
        var cs = getComputedStyle(el);
        if (cs.position === "sticky") details.stickyPinArchitecture = true;
        if (cs.animationTimeline && cs.animationTimeline !== "auto" && cs.animationTimeline !== "none") {
          details.cssScrollDriven = true;
        }
        if (
          (cs.overflowY === "auto" || cs.overflowY === "scroll" || cs.overflowX === "auto" || cs.overflowX === "scroll") &&
          (el.scrollHeight > el.clientHeight + 8 || el.scrollWidth > el.clientWidth + 8)
        ) {
          if (details.innerScrollContainers.length < 6) {
            details.innerScrollContainers.push({
              selector: describeElement(el),
              emId: el.getAttribute("data-em-id"),
              scrollHeight: el.scrollHeight,
              clientHeight: el.clientHeight,
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth
            });
          }
        }
      } catch (_) {}
    }

    if (details.tailwind) badges.push("Tailwind CSS");
    if (details.radixOrShadcn) badges.push("Radix / Shadcn UI");
    if (details.framerMotion) badges.push("Framer Motion");
    if (details.gsapHints) badges.push("GSAP / ScrollTrigger");
    if (details.cssScrollDriven) badges.push("CSS Scroll-Driven");
    if (details.webflow) badges.push("Webflow IX2");
    if (details.stickyPinArchitecture) badges.push("Sticky Scroll-Pin");
    if (details.innerScrollContainers.length > 0) badges.push("Inner Scroll Container");
    if (details.threeOrCanvas) badges.push("Canvas / WebGL");
    if (details.svgMotion) badges.push("SVG Vector Motion");

    return {
      badges: badges,
      details: details
    };
  }

  function extractCssVariables(root) {
    var vars = {};
    // Collect ancestors from documentElement down to root
    var chain = [];
    var curr = root;
    while (curr && curr.nodeType === 1) {
      chain.unshift(curr);
      curr = curr.parentElement;
    }

    // 1. Scan accessible styleSheets for :root, html, body, [data-theme], .dark custom properties
    for (var s = 0; s < document.styleSheets.length; s++) {
      var sheet = document.styleSheets[s];
      var rules;
      try {
        rules = sheet.cssRules;
      } catch (_) {
        continue;
      }
      if (!rules) continue;
      for (var r = 0; r < rules.length; r++) {
        var rule = rules[r];
        if (rule.type === 1 && rule.style) {
          var sel = rule.selectorText || "";
          var appliesToRoot = false;
          if (/^(:root|html|body|\*|:where\(:root\))/i.test(sel)) {
            appliesToRoot = true;
          } else {
            try {
              appliesToRoot = root.matches(sel) || Boolean(root.closest(sel));
            } catch (_) {}
          }
          if (appliesToRoot) {
            for (var i = 0; i < rule.style.length; i++) {
              var prop = rule.style[i];
              if (prop.indexOf("--") === 0) {
                var val = getComputedStyle(root).getPropertyValue(prop).trim() || rule.style.getPropertyValue(prop).trim();
                if (val) vars[prop] = val;
              }
            }
          }
        }
      }
    }

    // 2. Also inspect inline styles on ancestors & root
    for (var c = 0; c < chain.length; c++) {
      var inlineStyle = chain[c].style;
      if (!inlineStyle) continue;
      for (var k = 0; k < inlineStyle.length; k++) {
        var pName = inlineStyle[k];
        if (pName.indexOf("--") === 0) {
          vars[pName] = inlineStyle.getPropertyValue(pName).trim();
        }
      }
    }

    return vars;
  }

  function stripInteractivePseudos(selector) {
    // Strip :hover, :focus, :active, :focus-visible, :focus-within, ::before, ::after, etc.
    return selector
      .replace(/::?(?:before|after|placeholder|selection|backdrop|marker|first-line|first-letter)/gi, "")
      .replace(/:(?:hover|focus-visible|focus-within|focus|active|visited|checked|disabled|target)/gi, "")
      .trim();
  }

  function selectorMatchesSubtree(selectorText, root) {
    if (!selectorText) return false;
    var parts = selectorText.split(",");
    for (var i = 0; i < parts.length; i++) {
      var raw = parts[i].trim();
      if (!raw || raw === "*" || raw === ":root" || raw === "html" || raw === "body") continue;
      var base = stripInteractivePseudos(raw);
      if (!base) continue;
      try {
        if (root.matches(base) || root.querySelector(base)) {
          return true;
        }
      } catch (_) {
        // Fallback if complex pseudo selector remains
      }
    }
    return false;
  }

  function extractStylesheetsAndKeyframes(root) {
    var matchedRules = [];
    var hoverAndStateRules = [];
    var keyframesMap = {};
    var fontFaces = [];
    var externalFontLinks = [];
    var inaccessibleSheets = 0;

    // External Google Fonts / Fontshare links
    var links = document.querySelectorAll('link[rel="stylesheet"]');
    for (var l = 0; l < links.length; l++) {
      var href = links[l].href || "";
      if (/fonts\.googleapis\.com|use\.typekit\.net|api\.fontshare\.com|cdn\.fonts/i.test(href)) {
        externalFontLinks.push(href);
      }
    }

    function walkRules(ruleList, baseHref, mediaWrapper) {
      for (var i = 0; i < ruleList.length; i++) {
        var rule = ruleList[i];
        if (rule.type === 1) {
          // CSSStyleRule
          var sel = rule.selectorText || "";
          if (selectorMatchesSubtree(sel, root)) {
            var resolvedCss = resolveCssUrls(rule.cssText, baseHref);
            if (mediaWrapper) {
              resolvedCss = "@media " + mediaWrapper + " {\n  " + resolvedCss + "\n}";
            }
            if (/:hover|:focus|:active|data-state|aria-expanded|aria-selected|\.active|\.open|\.is-/i.test(sel)) {
              if (hoverAndStateRules.length < 160) hoverAndStateRules.push(resolvedCss);
            } else {
              if (matchedRules.length < 260) matchedRules.push(resolvedCss);
            }
          }
        } else if (rule.type === 7 || rule.type === 8) {
          // CSSKeyframesRule
          if (rule.name && !keyframesMap[rule.name]) {
            keyframesMap[rule.name] = rule.cssText;
          }
        } else if (rule.type === 5) {
          // CSSFontFaceRule
          if (fontFaces.length < 24) {
            fontFaces.push(resolveCssUrls(rule.cssText, baseHref));
          }
        } else if (rule.type === 4 && rule.cssRules) {
          // CSSMediaRule
          walkRules(rule.cssRules, baseHref, rule.conditionText || (rule.media && rule.media.mediaText) || "");
        } else if (rule.type === 12 && rule.cssRules) {
          // CSSSupportsRule
          walkRules(rule.cssRules, baseHref, mediaWrapper);
        }
      }
    }

    for (var s = 0; s < document.styleSheets.length; s++) {
      var sheet = document.styleSheets[s];
      var baseHref = sheet.href || document.baseURI;
      try {
        if (sheet.cssRules) {
          walkRules(sheet.cssRules, baseHref, "");
        }
      } catch (_) {
        inaccessibleSheets++;
      }
    }

    return {
      matchedRules: matchedRules,
      hoverAndStateRules: hoverAndStateRules,
      keyframes: Object.keys(keyframesMap).slice(0, 40).map(function (k) { return keyframesMap[k]; }),
      fontFaces: fontFaces,
      externalFontLinks: externalFontLinks,
      inaccessibleSheets: inaccessibleSheets
    };
  }

  function extractBaselineComputedStyles(root) {
    var nodes = [root].concat(Array.prototype.slice.call(root.querySelectorAll("[data-em-id]"), 0, 140));
    var seen = new Set();
    var styleBlocks = [];
    var pseudoBlocks = [];

    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var emId = el.getAttribute("data-em-id");
      if (!emId || seen.has(emId)) continue;
      seen.add(emId);

      var cs;
      try {
        cs = getComputedStyle(el);
      } catch (_) {
        continue;
      }

      var decls = [];
      for (var p = 0; p < ESSENTIAL_PROPS.length; p++) {
        var prop = ESSENTIAL_PROPS[p];
        var val = cs.getPropertyValue(prop);
        if (!val) continue;
        val = val.trim();
        if (!val) continue;
        if (DEFAULT_SKIP_VALUES[prop] === val) continue;
        if (prop === "transition" && (val === "all 0s ease 0s" || val === "all")) continue;
        if (prop === "animation" && val.indexOf("none") === 0) continue;
        if (prop === "border" && val.indexOf("0px none") === 0) continue;
        if ((prop === "border-top" || prop === "border-right" || prop === "border-bottom" || prop === "border-left") && val.indexOf("0px none") === 0) {
          continue;
        }
        if (prop === "outline" && val.indexOf("0px") !== -1 && val.indexOf("none") !== -1) continue;
        // Skip fixed pixel width/height on inline text spans unless positioned/flex
        if ((prop === "width" || prop === "height") && cs.display === "inline") continue;

        decls.push("  " + prop + ": " + resolveCssUrls(val, document.baseURI) + ";");
      }

      if (decls.length > 0) {
        styleBlocks.push('[data-em-id="' + emId + '"] {\n' + decls.join("\n") + "\n}");
      }

      // Pseudo elements ::before and ::after
      var pseudos = ["::before", "::after"];
      for (var ps = 0; ps < pseudos.length; ps++) {
        var pType = pseudos[ps];
        try {
          var pcs = getComputedStyle(el, pType);
          var content = pcs.getPropertyValue("content");
          if (content && content !== "none" && content !== "normal") {
            var pDecls = ["  content: " + content + ";"];
            for (var pp = 0; pp < ESSENTIAL_PROPS.length; pp++) {
              var kProp = ESSENTIAL_PROPS[pp];
              var kVal = pcs.getPropertyValue(kProp);
              if (!kVal || DEFAULT_SKIP_VALUES[kProp] === kVal) continue;
              if (kProp === "transition" && kVal.indexOf("0s") !== -1) continue;
              if (kProp === "animation" && kVal.indexOf("none") === 0) continue;
              if (kProp.indexOf("border") === 0 && kVal.indexOf("0px none") === 0) continue;
              pDecls.push("  " + kProp + ": " + resolveCssUrls(kVal, document.baseURI) + ";");
            }
            pseudoBlocks.push('[data-em-id="' + emId + '"]' + pType + " {\n" + pDecls.join("\n") + "\n}");
          }
        } catch (_) {}
      }
    }

    return {
      elementStyles: styleBlocks,
      pseudoStyles: pseudoBlocks
    };
  }

  function cloneAndResolveDOM(root) {
    var clone = root.cloneNode(true);
    var baseHref = document.baseURI || location.href;

    // Strip any extension artifacts or executable script tags
    var junk = clone.querySelectorAll("script, noscript, #__exactmotion-host, [data-exactmotion-ui]");
    for (var j = 0; j < junk.length; j++) {
      junk[j].remove();
    }

    // Resolve URLs across subtree
    var allClone = [clone].concat(Array.prototype.slice.call(clone.querySelectorAll("*")));
    var svgSymbolsNeeded = [];

    for (var i = 0; i < allClone.length; i++) {
      var el = allClone[i];
      if (el.hasAttribute("src")) {
        el.setAttribute("src", toAbsUrl(el.getAttribute("src"), baseHref));
      }
      if (el.hasAttribute("poster")) {
        el.setAttribute("poster", toAbsUrl(el.getAttribute("poster"), baseHref));
      }
      if (el.hasAttribute("srcset")) {
        el.setAttribute("srcset", resolveSrcset(el.getAttribute("srcset"), baseHref));
      }
      if (el.tagName === "A" && el.hasAttribute("href")) {
        el.setAttribute("href", toAbsUrl(el.getAttribute("href"), baseHref));
      }
      if (el.hasAttribute("style")) {
        el.setAttribute("style", resolveCssUrls(el.getAttribute("style"), baseHref));
      }

      // Check <use href="#symbol">
      if (el.tagName && el.tagName.toLowerCase() === "use") {
        var uHref = el.getAttribute("href") || el.getAttribute("xlink:href") || "";
        if (uHref.indexOf("#") === 0) {
          svgSymbolsNeeded.push(uHref.slice(1));
        }
      }
    }

    // Inline referenced SVG <symbol> defs if outside cloned root
    if (svgSymbolsNeeded.length > 0) {
      var defsSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      defsSvg.setAttribute("aria-hidden", "true");
      defsSvg.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden;");
      var defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
      var addedSymbol = false;

      for (var s = 0; s < svgSymbolsNeeded.length; s++) {
        var symId = svgSymbolsNeeded[s];
        if (!clone.querySelector("#" + CSS.escape(symId))) {
          var docSym = document.getElementById(symId);
          if (docSym) {
            defs.appendChild(docSym.cloneNode(true));
            addedSymbol = true;
          }
        }
      }
      if (addedSymbol) {
        defsSvg.appendChild(defs);
        clone.insertBefore(defsSvg, clone.firstChild);
      }
    }

    // Capture canvas snapshots & dimensions
    var canvasSnapshots = [];
    var liveCanvases = [root].concat(Array.prototype.slice.call(root.querySelectorAll("canvas"))).filter(function (n) {
      return n.tagName === "CANVAS";
    });
    for (var c = 0; c < liveCanvases.length; c++) {
      var liveC = liveCanvases[c];
      var emId = liveC.getAttribute("data-em-id");
      var rect = liveC.getBoundingClientRect();
      var snapUrl = null;
      try {
        if (liveC.width > 0 && liveC.height > 0) {
          snapUrl = liveC.toDataURL("image/webp", 0.65);
          if (snapUrl && snapUrl.length > 180000) {
            snapUrl = liveC.toDataURL("image/jpeg", 0.5);
          }
        }
      } catch (_) {
        snapUrl = null;
      }
      canvasSnapshots.push({
        emId: emId,
        width: liveC.width,
        height: liveC.height,
        cssWidth: Math.round(rect.width),
        cssHeight: Math.round(rect.height),
        hasSnapshot: Boolean(snapUrl),
        dataUrlPreview: snapUrl && snapUrl.length < 120000 ? snapUrl : null
      });

      if (snapUrl && emId) {
        var clonedCanvas = clone.querySelector('[data-em-id="' + emId + '"]');
        if (clonedCanvas) {
          clonedCanvas.setAttribute("data-canvas-poster", "captured");
        }
      }
    }

    var rootRect = root.getBoundingClientRect();
    var bodyCs = getComputedStyle(document.body);
    var htmlCs = getComputedStyle(document.documentElement);

    return {
      html: clone.outerHTML,
      canvasSnapshots: canvasSnapshots,
      boundingBox: {
        width: Math.round(rootRect.width),
        height: Math.round(rootRect.height),
        top: Math.round(rootRect.top + window.scrollY),
        left: Math.round(rootRect.left + window.scrollX),
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight
      },
      pageEnvironment: {
        url: location.href,
        title: document.title,
        bodyBackground: bodyCs.backgroundColor !== "rgba(0, 0, 0, 0)" ? bodyCs.backgroundColor : htmlCs.backgroundColor,
        bodyColor: bodyCs.color,
        bodyFontFamily: bodyCs.fontFamily
      }
    };
  }

  function extractAll(root) {
    tagSubtree(root);
    var fingerprint = fingerprintTech(root);
    var cssVars = extractCssVariables(root);
    var sheets = extractStylesheetsAndKeyframes(root);
    var computed = extractBaselineComputedStyles(root);
    var domData = cloneAndResolveDOM(root);

    return {
      targetDescriptor: describeElement(root),
      fingerprint: fingerprint,
      cssVariables: cssVars,
      stylesheets: sheets,
      computedBaseline: computed,
      dom: domData
    };
  }

  NS.Extractor = {
    tagSubtree: tagSubtree,
    untagSubtree: untagSubtree,
    describeElement: describeElement,
    fingerprintTech: fingerprintTech,
    extractAll: extractAll
  };
})();
