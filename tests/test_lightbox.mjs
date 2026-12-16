import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const DoxtrLightbox = require("../doxtr_html_layout_lcars/static/doxtr-lightbox.js");

test("parsePixelDimension extracts positive pixel sizes and rejects percentages/keywords", () => {
  assert.equal(DoxtrLightbox.parsePixelDimension("2400px"), 2400);
  assert.equal(DoxtrLightbox.parsePixelDimension("500.5px"), 500.5);
  assert.equal(DoxtrLightbox.parsePixelDimension("800"), 800);
  assert.equal(DoxtrLightbox.parsePixelDimension(640), 640);
  assert.equal(DoxtrLightbox.parsePixelDimension("100%"), 0);
  assert.equal(DoxtrLightbox.parsePixelDimension("auto"), 0);
  assert.equal(DoxtrLightbox.parsePixelDimension(""), 0);
  assert.equal(DoxtrLightbox.parsePixelDimension(null), 0);
});

test("parseMaxZoomFactor normalizes percent strings, integers, multipliers, and invalid inputs", () => {
  assert.equal(DoxtrLightbox.DEFAULT_MAX_ZOOM_FACTOR, 8);
  assert.equal(DoxtrLightbox.parseMaxZoomFactor(800), 8);
  assert.equal(DoxtrLightbox.parseMaxZoomFactor("800%"), 8);
  assert.equal(DoxtrLightbox.parseMaxZoomFactor("1200%"), 12);
  assert.equal(DoxtrLightbox.parseMaxZoomFactor(1200), 12);
  assert.equal(DoxtrLightbox.parseMaxZoomFactor(16), 16);
  assert.equal(DoxtrLightbox.parseMaxZoomFactor("50%"), 8);
  assert.equal(DoxtrLightbox.parseMaxZoomFactor(0), 8);
  assert.equal(DoxtrLightbox.parseMaxZoomFactor("bogus"), 8);
  assert.equal(DoxtrLightbox.parseMaxZoomFactor(null), 8);
});

test("computeFitDimensions scales both large and small images/vectors to truly fill stage without shrinking", () => {
  // Very wide roadmap (4000x500) in 1200x700 stage
  const wide = DoxtrLightbox.computeFitDimensions(4000, 500, 1200, 700, { isVector: false });
  assert.equal(wide.fitWidth, 1200);
  assert.equal(wide.fitHeight, 150);
  assert.equal(wide.maxZoomFactor, 8);

  // Very tall portrait diagram (600x2400) in 1200x700 stage
  const tall = DoxtrLightbox.computeFitDimensions(600, 2400, 1200, 700, { isVector: false });
  assert.equal(tall.fitHeight, 700);
  assert.equal(tall.fitWidth, 175);

  // Small raster (300x200) scales up to fill 1200x700 stage (1050x700, not stuck at 300x200)
  const smallRaster = DoxtrLightbox.computeFitDimensions(300, 200, 1200, 700, { isVector: false });
  assert.equal(smallRaster.fitWidth, 1050);
  assert.equal(smallRaster.fitHeight, 700);

  // Vector SVG whose img naturalWidth reported as 300x60 scales all the way to 1200x240 (never capped at 600px)
  const vec300 = DoxtrLightbox.computeFitDimensions(300, 60, 1200, 700, { isVector: true });
  assert.equal(vec300.fitWidth, 1200);
  assert.equal(vec300.fitHeight, 240);

  // Configurable maxZoomFactor overrides default 800%
  const customMax = DoxtrLightbox.computeFitDimensions(3066, 618, 1200, 700, {
    isVector: true,
    maxZoomFactor: "1200%",
  });
  assert.equal(customMax.fitWidth, 1200);
  assert.equal(customMax.maxZoomFactor, 12);
});

test("stepZoom and formatZoomLabel handle zooming in past 400% up to 800%, out, and snap-to-fit reset", () => {
  assert.equal(DoxtrLightbox.formatZoomLabel(1), "Fit");
  assert.equal(DoxtrLightbox.formatZoomLabel(1.25), "125%");

  let z = 1;
  for (let i = 0; i < 12; i += 1) {
    z = DoxtrLightbox.stepZoom(z, 1, 0.25, 8, 1.25);
  }
  assert.equal(z, 8);
  assert.equal(DoxtrLightbox.formatZoomLabel(z), "800%");

  const zBack = DoxtrLightbox.stepZoom(DoxtrLightbox.stepZoom(1, 1, 0.25, 8, 1.25), -1, 0.25, 8, 1.25);
  assert.equal(zBack, 1);
  assert.equal(DoxtrLightbox.formatZoomLabel(zBack), "Fit");

  assert.equal(DoxtrLightbox.stepZoom(0.25, -1, 0.25, 8, 1.25), 0.25);
  assert.equal(DoxtrLightbox.stepZoom(8, 1, 0.25, 8, 1.25), 8);
  assert.equal(DoxtrLightbox.stepZoom(2.5, 0, 0.25, 8, 1.25), 1);
});

function makeClassList(initial = []) {
  const set = new Set(initial);
  return {
    add: (...cls) => cls.forEach((c) => set.add(c)),
    remove: (...cls) => cls.forEach((c) => set.delete(c)),
    toggle: (c, force) => {
      if (force === undefined) {
        if (set.has(c)) set.delete(c);
        else set.add(c);
      } else if (force) set.add(c);
      else set.delete(c);
    },
    contains: (c) => set.has(c),
  };
}

function makeFakeElement(tagName, attrs = {}, classes = [], extra = {}) {
  const listeners = {};
  const dataset = {};
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("data-")) {
      const camel = k
        .slice(5)
        .replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      dataset[camel] = String(v);
    }
  }
  const el = {
    tagName: String(tagName).toUpperCase(),
    attrs: { ...attrs },
    dataset,
    children: [],
    parentNode: null,
    style: { ...(extra.style || {}) },
    classList: makeClassList(classes),
    textContent: extra.textContent || "",
    clientWidth: extra.clientWidth || 0,
    clientHeight: extra.clientHeight || 0,
    scrollLeft: 0,
    scrollTop: 0,
    naturalWidth: extra.naturalWidth || 0,
    naturalHeight: extra.naturalHeight || 0,
    open: Boolean(extra.open),
    isConnected: true,
    disabled: false,
    set className(val) {
      el.classList = makeClassList(String(val || "").split(/\s+/).filter(Boolean));
    },
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k.startsWith("data-")) {
        const camel = k
          .slice(5)
          .replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = String(v);
      }
    },
    getAttribute(k) {
      return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null;
    },
    hasAttribute(k) {
      return Object.prototype.hasOwnProperty.call(this.attrs, k);
    },
    appendChild(child) {
      if (child.parentNode) {
        const idx = child.parentNode.children.indexOf(child);
        if (idx >= 0) child.parentNode.children.splice(idx, 1);
      }
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    insertBefore(newNode, refNode) {
      const idx = this.children.indexOf(refNode);
      if (newNode.parentNode) {
        const oldIdx = newNode.parentNode.children.indexOf(newNode);
        if (oldIdx >= 0) newNode.parentNode.children.splice(oldIdx, 1);
      }
      newNode.parentNode = this;
      if (idx >= 0) this.children.splice(idx, 0, newNode);
      else this.children.push(newNode);
      return newNode;
    },
    closest(selector) {
      const tokens = selector.split(",").map((s) => s.trim());
      let cur = this;
      while (cur) {
        for (const tok of tokens) {
          if (tok === "a" && cur.tagName === "A") return cur;
          if ((tok === "figure" || tok === ".figure") && (cur.tagName === "FIGURE" || cur.classList.contains("figure"))) {
            return cur;
          }
          if (tok === "object" && cur.tagName === "OBJECT") return cur;
          if (tok.startsWith(".") && cur.classList.contains(tok.slice(1))) return cur;
          if (tok.startsWith("[") && tok.endsWith("]") && cur.hasAttribute(tok.slice(1, -1))) return cur;
        }
        cur = cur.parentNode;
      }
      return null;
    },
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    },
    querySelectorAll(selector) {
      const parts = selector.split(",").map((s) => s.trim());
      const out = [];
      const matchesOne = (node, sel) => {
        if (sel.includes(" ")) {
          const [anc, desc] = sel.split(/\s+/, 2);
          return matchesOne(node, desc) && Boolean(node.parentNode && node.parentNode.closest(anc));
        }
        if (sel.startsWith("[") && sel.endsWith("]")) return node.hasAttribute(sel.slice(1, -1));
        if (sel.startsWith(".")) return node.classList.contains(sel.slice(1));
        return node.tagName === sel.toUpperCase();
      };
      const walk = (node) => {
        for (const child of node.children) {
          if (parts.some((p) => matchesOne(child, p))) out.push(child);
          walk(child);
        }
      };
      walk(this);
      return out;
    },
    addEventListener(type, fn) {
      (listeners[type] = listeners[type] || []).push(fn);
    },
    dispatch(type, evExtra = {}) {
      const ev = {
        type,
        target: this,
        defaultPrevented: false,
        preventDefault() {
          this.defaultPrevented = true;
        },
        stopPropagation() {},
        ...evExtra,
      };
      for (const fn of listeners[type] || []) fn(ev);
      return ev;
    },
    getBoundingClientRect() {
      return extra.rect || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
    },
  };
  return el;
}

test("applyObjectNaturalRatio preserves percentage widths on wrapper and bounds pixel widths with min(100%, ...)", () => {
  const wrapA = makeFakeElement("div", {}, ["doxtr-media-zoom-wrap"]);
  const pctObj = makeFakeElement(
    "object",
    { type: "image/svg+xml", data: "_images/d2-arch.svg" },
    [],
    { style: { width: "80%" } }
  );
  wrapA.appendChild(pctObj);
  DoxtrLightbox.applyObjectNaturalRatio(pctObj, 3066, 618);
  assert.equal(pctObj.style.aspectRatio, "3066 / 618");
  assert.equal(wrapA.style.width, "80%");
  assert.equal(wrapA.style.maxWidth, "100%");
  assert.equal(pctObj.style.width, "100%");
  assert.equal(pctObj.style.maxWidth, "100%");

  const wrapB = makeFakeElement("div", {}, ["doxtr-media-zoom-wrap"]);
  const rawObj = makeFakeElement("object", { type: "image/svg+xml", data: "_images/d2-wide.svg" });
  wrapB.appendChild(rawObj);
  DoxtrLightbox.applyObjectNaturalRatio(rawObj, 2400, 500);
  assert.equal(rawObj.style.width, "min(100%, 2400px)");
  assert.equal(wrapB.style.width, "min(100%, 2400px)");
  assert.equal(wrapB.style.maxWidth, "100%");
});

test("isZoomableMedia distinguishes diagrams and image references from logos, icons, and web links", () => {
  const articleImg = makeFakeElement("img", { src: "_images/roadmap.png" }, [], {
    naturalWidth: 2400,
    naturalHeight: 500,
  });
  assert.equal(DoxtrLightbox.isZoomableMedia(articleImg), true);

  const imgRefLink = makeFakeElement("a", { href: "_images/roadmap.png" }, ["image-reference"]);
  const nestedImg = makeFakeElement("img", { src: "_images/roadmap.png" }, [], {
    naturalWidth: 1600,
    naturalHeight: 400,
  });
  imgRefLink.appendChild(nestedImg);
  assert.equal(DoxtrLightbox.isZoomableMedia(nestedImg), true);

  const plantumlLink = makeFakeElement("a", { href: "_images/plantuml-123.png" });
  const plantumlImg = makeFakeElement("img", { src: "_images/plantuml-123.png" }, [], {
    naturalWidth: 2200,
    naturalHeight: 450,
  });
  plantumlLink.appendChild(plantumlImg);
  assert.equal(DoxtrLightbox.isZoomableMedia(plantumlImg), true);

  const extLink = makeFakeElement("a", { href: "https://example.com/docs" });
  const linkedImg = makeFakeElement("img", { src: "_images/banner.png" }, [], {
    naturalWidth: 800,
    naturalHeight: 200,
  });
  extLink.appendChild(linkedImg);
  assert.equal(DoxtrLightbox.isZoomableMedia(linkedImg), false);

  const brandLogo = makeFakeElement("img", { src: "_static/logo.png" }, ["doxtr-brand-logo"], {
    naturalWidth: 200,
    naturalHeight: 40,
  });
  assert.equal(DoxtrLightbox.isZoomableMedia(brandLogo), false);

  const optedOut = makeFakeElement("img", { src: "_images/pic.png" }, ["no-lightbox"], {
    naturalWidth: 1200,
    naturalHeight: 600,
  });
  assert.equal(DoxtrLightbox.isZoomableMedia(optedOut), false);

  const smallIcon = makeFakeElement("img", { src: "_static/icon.png" }, [], {
    naturalWidth: 24,
    naturalHeight: 24,
  });
  assert.equal(DoxtrLightbox.isZoomableMedia(smallIcon), false);

  const svgObj = makeFakeElement("object", { type: "image/svg+xml", data: "_images/roadmap.svg" });
  assert.equal(DoxtrLightbox.isZoomableMedia(svgObj), true);
});

function buildFakeLightboxHarness(maxZoomAttr = "800") {
  const focusState = { current: null };
  const winListeners = {};
  const fakeWindow = {
    HTMLDialogElement: { prototype: { closedBy: "any" } },
    addEventListener: (type, fn) => {
      (winListeners[type] = winListeners[type] || []).push(fn);
    },
    removeEventListener() {},
    requestAnimationFrame: (fn) => fn(),
  };

  const doc = makeFakeElement("document");
  doc.activeElement = null;
  doc.getElementById = (id) => doc.querySelectorAll("*").find((n) => n.attrs && n.attrs.id === id) || null;
  doc.createElement = (tag) => makeFakeElement(tag);
  const origQSA = doc.querySelectorAll.bind(doc);
  doc.querySelectorAll = (sel) => {
    if (sel === "*") {
      const all = [];
      const walk = (n) => {
        for (const c of n.children) {
          all.push(c);
          walk(c);
        }
      };
      walk(doc);
      return all;
    }
    return origQSA(sel);
  };

  const article = makeFakeElement("article", {}, ["doxtr-article"]);
  const figure = makeFakeElement("figure");
  const wideImg = makeFakeElement(
    "img",
    {
      src: "_images/wide-roadmap-light.png",
      "data-doxtr-light-src": "_images/wide-roadmap-light.png",
      "data-doxtr-dark-src": "_images/wide-roadmap-dark.png",
      alt: "Roadmap alt",
    },
    [],
    { naturalWidth: 3200, naturalHeight: 600 }
  );
  wideImg.focus = () => {
    focusState.current = wideImg;
  };
  const figcaption = makeFakeElement("figcaption", {}, [], { textContent: "Long Running Roadmap" });
  figure.appendChild(wideImg);
  figure.appendChild(figcaption);
  article.appendChild(figure);

  const plantumlP = makeFakeElement("p", {}, ["plantuml"]);
  const svgObj = makeFakeElement(
    "object",
    {
      type: "image/svg+xml",
      data: "_images/plantuml-roadmap.svg",
      "data-doxtr-natural-width": "2400",
      "data-doxtr-natural-height": "500",
    },
    [],
    { style: { width: "2400px", height: "500px" } }
  );
  plantumlP.appendChild(svgObj);
  article.appendChild(plantumlP);
  doc.appendChild(article);

  const dialog = makeFakeElement(
    "dialog",
    { id: "doxtr-lightbox", "data-doxtr-lightbox-max-zoom": String(maxZoomAttr) },
    ["doxtr-lightbox"]
  );
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
    dialog.dispatch("close");
  };
  const captionEl = makeFakeElement("p", { "data-doxtr-lightbox-caption": "" });
  const zoomOutBtn = makeFakeElement("button", { "data-doxtr-lightbox-zoom-out": "" });
  const zoomResetBtn = makeFakeElement("button", { "data-doxtr-lightbox-zoom-reset": "" });
  const zoomLabelEl = makeFakeElement("span", { "data-doxtr-lightbox-zoom-label": "" }, [], { textContent: "Fit" });
  zoomResetBtn.appendChild(zoomLabelEl);
  const zoomInBtn = makeFakeElement("button", { "data-doxtr-lightbox-zoom-in": "" });
  zoomInBtn.focus = () => {
    focusState.current = zoomInBtn;
  };
  const closeBtn = makeFakeElement("button", { "data-doxtr-lightbox-close": "" });
  const stageEl = makeFakeElement("div", { "data-doxtr-lightbox-stage": "" }, [], {
    clientWidth: 1000,
    clientHeight: 600,
    rect: { left: 100, top: 80, right: 1100, bottom: 680, width: 1000, height: 600 },
  });
  const lightboxImg = makeFakeElement("img", { "data-doxtr-lightbox-img": "" });
  stageEl.appendChild(lightboxImg);
  dialog.appendChild(captionEl);
  dialog.appendChild(zoomOutBtn);
  dialog.appendChild(zoomResetBtn);
  dialog.appendChild(zoomInBtn);
  dialog.appendChild(closeBtn);
  dialog.appendChild(stageEl);
  doc.appendChild(dialog);

  const ctrl = DoxtrLightbox.attachLightbox(doc, {
    window: fakeWindow,
    measureStage: () => ({ width: 1000, height: 600 }),
  });

  return {
    doc,
    dialog,
    captionEl,
    zoomOutBtn,
    zoomResetBtn,
    zoomLabelEl,
    zoomInBtn,
    closeBtn,
    stageEl,
    lightboxImg,
    wideImg,
    plantumlP,
    svgObj,
    ctrl,
    winListeners,
  };
}

test("attachLightbox zooms to fit, supports plain wheel + trackpad zoom, honors 800%/1200% max zoom, and reacts to themechange", () => {
  const h = buildFakeLightboxHarness("800");
  assert.ok(h.ctrl);
  assert.equal(h.ctrl.getMaxZoomFactor(), 8);

  // SVG <object> bounded inside container
  assert.equal(h.svgObj.style.aspectRatio, "2400 / 500");
  assert.equal(h.svgObj.style.width, "min(100%, 2400px)");
  const zoomWrapBtn = h.plantumlP.querySelector(".doxtr-media-zoom-btn");
  assert.ok(zoomWrapBtn);

  // Open wide image -> scaled to fit 1000x600 stage (1000x188)
  h.wideImg.dispatch("click");
  assert.equal(h.dialog.open, true);
  assert.equal(h.captionEl.textContent, "Long Running Roadmap");
  assert.equal(h.lightboxImg.getAttribute("src"), "_images/wide-roadmap-light.png");
  assert.equal(h.lightboxImg.style.width, "1000px");
  assert.equal(h.lightboxImg.style.height, "188px");
  assert.equal(h.zoomLabelEl.textContent, "Fit");

  // Plain wheel up zooms in without requiring Ctrl/Meta
  const wheelUp = h.stageEl.dispatch("wheel", { deltaY: -120, deltaMode: 0, clientX: 600, clientY: 380 });
  assert.equal(wheelUp.defaultPrevented, true);
  assert.equal(h.zoomLabelEl.textContent, "125%");
  assert.equal(h.lightboxImg.style.width, "1250px");
  assert.equal(h.stageEl.dataset.pannable, "true");

  // Horizontal wheel without vertical delta does not zoom or preventDefault
  const horizWheel = h.stageEl.dispatch("wheel", { deltaX: 50, deltaY: 0, deltaMode: 0 });
  assert.equal(horizWheel.defaultPrevented, false);
  assert.equal(h.zoomLabelEl.textContent, "125%");

  // Fine trackpad deltas accumulate until threshold (40px)
  const fine1 = h.stageEl.dispatch("wheel", { deltaY: -15, deltaMode: 0 });
  assert.equal(fine1.defaultPrevented, true);
  assert.equal(h.zoomLabelEl.textContent, "125%");
  const fine2 = h.stageEl.dispatch("wheel", { deltaY: -15, deltaMode: 0 });
  assert.equal(h.zoomLabelEl.textContent, "125%");
  const fine3 = h.stageEl.dispatch("wheel", { deltaY: -15, deltaMode: 0 });
  assert.equal(h.zoomLabelEl.textContent, "156%");
  assert.equal(fine2.defaultPrevented, true);
  assert.equal(fine3.defaultPrevented, true);

  // Plain wheel can zoom past 400% all the way to 800% default cap
  for (let i = 0; i < 12; i += 1) {
    h.stageEl.dispatch("wheel", { deltaY: -120, deltaMode: 0 });
  }
  assert.equal(h.zoomLabelEl.textContent, "800%");
  assert.equal(h.zoomInBtn.disabled, true);

  // Wheel down zooms back down
  h.stageEl.dispatch("wheel", { deltaY: 120, deltaMode: 0 });
  assert.equal(h.zoomLabelEl.textContent, "640%");
  assert.equal(h.zoomInBtn.disabled, false);

  // Keyboard '0' resets to Fit
  h.doc.dispatch("keydown", { key: "0" });
  assert.equal(h.zoomLabelEl.textContent, "Fit");
  assert.equal(h.lightboxImg.style.width, "1000px");

  // Theme switch updates active lightbox image if source has dark variant
  h.wideImg.setAttribute("src", "_images/wide-roadmap-dark.png");
  for (const fn of h.winListeners["doxtr:themechange"] || []) fn({});
  assert.equal(h.lightboxImg.getAttribute("src"), "_images/wide-roadmap-dark.png");

  h.closeBtn.dispatch("click");
  assert.equal(h.dialog.open, false);

  // SVG <object> with Chromium 300x60 img fallback still keeps true 2400x500 intrinsic ratio when opened
  zoomWrapBtn.dispatch("click");
  h.lightboxImg.naturalWidth = 300;
  h.lightboxImg.naturalHeight = 60;
  h.lightboxImg.dispatch("load");
  assert.equal(h.dialog.open, true);
  assert.equal(h.lightboxImg.getAttribute("src"), "_images/plantuml-roadmap.svg");
  assert.equal(h.lightboxImg.style.width, "1000px");
  assert.equal(h.lightboxImg.style.height, "208px");

  // Custom configured max zoom (1200%) via data-doxtr-lightbox-max-zoom
  const custom = buildFakeLightboxHarness("1200");
  assert.equal(custom.ctrl.getMaxZoomFactor(), 12);
  custom.wideImg.dispatch("click");
  for (let i = 0; i < 16; i += 1) {
    custom.stageEl.dispatch("wheel", { deltaY: -120, ctrlKey: true, deltaMode: 0 });
  }
  assert.equal(custom.zoomLabelEl.textContent, "1200%");
  assert.equal(custom.zoomInBtn.disabled, true);
});
