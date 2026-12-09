/* LCARS Red Alert toggle, 'redalert' keyboard Easter egg, and hardware status indicator */
((root, factory) => {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DoxtrLcarsUI = api;
  }
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", () => {
      api.attachLcarsControls(document, typeof window !== "undefined" ? window : globalThis);
    });
  }
})(typeof window !== "undefined" ? window : globalThis, () => {
  "use strict";

  const ALERT_STORAGE_KEY = "doxtr-lcars-alert";

  function isEditableTarget(target) {
    if (!target) return false;
    if (target.isContentEditable) return true;
    const tag = String(target.tagName || "").toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  function createSequenceDetector(options = {}) {
    const word = String(options.word || "redalert").toLowerCase();
    const timeoutMs = Number(options.timeoutMs || 1800);
    const nowFn = typeof options.now === "function" ? options.now : () => Date.now();
    let buffer = "";
    let lastTs = 0;

    function reset() {
      buffer = "";
      lastTs = 0;
    }

    function feedKey(key, ctx = {}) {
      if (ctx.ctrlKey || ctx.metaKey || ctx.altKey || ctx.disabled) {
        return { matched: false, buffer };
      }
      const ch = String(key || "").toLowerCase();
      if (ch.length !== 1 || ch < "a" || ch > "z") {
        reset();
        return { matched: false, buffer };
      }
      const now = nowFn();
      if (lastTs && now - lastTs > timeoutMs) {
        buffer = "";
      }
      lastTs = now;
      const candidate = buffer + ch;
      if (word.startsWith(candidate)) {
        buffer = candidate;
      } else if (word.startsWith(ch)) {
        buffer = ch;
      } else {
        buffer = "";
        return { matched: false, buffer };
      }
      if (buffer === word) {
        reset();
        return { matched: true, buffer: "" };
      }
      return { matched: false, buffer };
    }

    return { feedKey, reset, getBuffer: () => buffer };
  }

  function applyRedAlertState(doc, win, active) {
    const html = doc.documentElement;
    if (!html) return;
    if (active) {
      html.setAttribute("data-lcars-alert", "red");
    } else {
      html.removeAttribute("data-lcars-alert");
    }
    const toggleBtn = doc.querySelector("[data-doxtr-lcars-alert-toggle]");
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", active ? "true" : "false");
      toggleBtn.textContent = active ? "Alert: Red" : "Alert";
    }
    const statusEl = doc.querySelector("[data-doxtr-lcars-status]");
    if (statusEl) {
      statusEl.textContent = active ? "RED ALERT" : "NOMINAL";
    }
    try {
      if (win && win.localStorage) {
        if (active) win.localStorage.setItem(ALERT_STORAGE_KEY, "red");
        else win.localStorage.removeItem(ALERT_STORAGE_KEY);
      }
    } catch (_) {}
  }

  function attachLcarsControls(doc, win) {
    const body = doc.body;
    const redAlertEnabled = !body || body.getAttribute("data-lcars-red-alert") !== "false";

    try {
      if (redAlertEnabled && win && win.localStorage && win.localStorage.getItem(ALERT_STORAGE_KEY) === "red") {
        applyRedAlertState(doc, win, true);
      }
    } catch (_) {}

    const toggleBtn = doc.querySelector("[data-doxtr-lcars-alert-toggle]");
    if (toggleBtn && !toggleBtn.__doxtrLcarsBound) {
      toggleBtn.__doxtrLcarsBound = true;
      toggleBtn.addEventListener("click", () => {
        const isRed = doc.documentElement.getAttribute("data-lcars-alert") === "red";
        applyRedAlertState(doc, win, !isRed);
      });
    }

    if (redAlertEnabled && !doc.__doxtrLcarsKeyBound) {
      doc.__doxtrLcarsKeyBound = true;
      const detector = createSequenceDetector({ word: "redalert", timeoutMs: 1800 });
      doc.addEventListener("keydown", (ev) => {
        if (isEditableTarget(ev.target)) {
          detector.reset();
          return;
        }
        const res = detector.feedKey(ev.key, {
          ctrlKey: ev.ctrlKey,
          metaKey: ev.metaKey,
          altKey: ev.altKey,
        });
        if (res.matched) {
          const isRed = doc.documentElement.getAttribute("data-lcars-alert") === "red";
          applyRedAlertState(doc, win, !isRed);
        }
      });
    }
  }

  return {
    createSequenceDetector,
    applyRedAlertState,
    attachLcarsControls,
    isEditableTarget,
  };
});
