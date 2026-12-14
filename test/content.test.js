// Runs content.js against a fake DOM: node test/content.test.js
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const video = { muted: false, playbackRate: 1.5 };
let ad = false;
let clicks = 0;
const button = { click: () => clicks++ };
let tick, onChanged;

const indicator = {
  textContent: "0:15",
  getBoundingClientRect: () => ({ width: 10, height: 10 }),
};

vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../ext/content.js"), "utf8"), {
  document: {
    querySelectorAll: (s) =>
      s.startsWith("video") ? [video] : s.startsWith(".adSkipButton") ? (ad ? [button] : []) : ad ? [indicator] : [],
  },
  getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }),
  setInterval: (fn) => (tick = fn),
  browser: {
    storage: {
      local: { get: async (d) => d },
      onChanged: { addListener: (fn) => (onChanged = fn) },
    },
  },
});

setImmediate(() => {
  tick();
  assert.deepStrictEqual(video, { muted: false, playbackRate: 1.5 }, "no ad: untouched");
  ad = true;
  tick();
  tick();
  assert.deepStrictEqual(video, { muted: true, playbackRate: 8 }, "ad: muted and fast");
  assert.strictEqual(clicks, 1, "skip button clicked once");
  ad = false;
  tick();
  assert.deepStrictEqual(video, { muted: false, playbackRate: 1.5 }, "after ad: restored");
  ad = true;
  tick();
  onChanged({ enabled: { newValue: false } }, "local");
  assert.deepStrictEqual(video, { muted: false, playbackRate: 1.5 }, "switched off mid-ad: restored");
  console.log("all checks passed");
});
