import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const LcarsUI = require("../doxtr_html_layout_lcars/static/doxtr-lcars.js");

test("redalert sequence detector matches outside editable inputs", () => {
  let t = 1000;
  const det = LcarsUI.createSequenceDetector({ word: "redalert", timeoutMs: 1800, now: () => t });

  for (const ch of ["r", "e", "d", "a", "l", "e", "r"]) {
    t += 50;
    const res = det.feedKey(ch);
    assert.equal(res.matched, false);
  }
  t += 50;
  const finalRes = det.feedKey("t");
  assert.equal(finalRes.matched, true);
  assert.equal(det.getBuffer(), "");
});

test("sequence detector resets on timeout or non-matching key", () => {
  let t = 1000;
  const det = LcarsUI.createSequenceDetector({ word: "redalert", timeoutMs: 500, now: () => t });
  det.feedKey("r");
  det.feedKey("e");
  t += 900; // exceed timeout
  det.feedKey("d");
  assert.equal(det.getBuffer(), "");

  det.feedKey("r");
  det.feedKey("x");
  assert.equal(det.getBuffer(), "");
});

test("applyRedAlertState updates html attribute, button state, and status label", () => {
  const attrs = new Map();
  const btnAttrs = new Map();
  const btn = {
    textContent: "Alert",
    setAttribute: (k, v) => btnAttrs.set(k, v),
  };
  const statusEl = { textContent: "NOMINAL" };
  const store = new Map();
  const doc = {
    documentElement: {
      setAttribute: (k, v) => attrs.set(k, v),
      removeAttribute: (k) => attrs.delete(k),
      getAttribute: (k) => attrs.get(k) || null,
    },
    querySelector: (sel) => {
      if (sel === "[data-doxtr-lcars-alert-toggle]") return btn;
      if (sel === "[data-doxtr-lcars-status]") return statusEl;
      return null;
    },
  };
  const win = {
    localStorage: {
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
  };

  LcarsUI.applyRedAlertState(doc, win, true);
  assert.equal(attrs.get("data-lcars-alert"), "red");
  assert.equal(btnAttrs.get("aria-pressed"), "true");
  assert.equal(btn.textContent, "Alert: Red");
  assert.equal(statusEl.textContent, "RED ALERT");
  assert.equal(store.get("doxtr-lcars-alert"), "red");

  LcarsUI.applyRedAlertState(doc, win, false);
  assert.equal(attrs.has("data-lcars-alert"), false);
  assert.equal(btnAttrs.get("aria-pressed"), "false");
  assert.equal(btn.textContent, "Alert");
  assert.equal(statusEl.textContent, "NOMINAL");
  assert.equal(store.has("doxtr-lcars-alert"), false);
});
