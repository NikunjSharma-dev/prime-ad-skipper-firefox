"use strict";

const RATE = 8;
const POLL_MS = 500;

// Elements the player only shows while an ad is running.
const AD_INDICATORS = [
  ".atv-player-ad-time-remaining",
  ".atvwebplayersdk-ad-timer-remaining-time",
  ".atvwebplayersdk-ad-timer-text",
  ".atvwebplayersdk-adtimeindicator-text",
  ".atvwebplayersdk-ad-resume-message",
].join(",");

const SKIP_BUTTONS = [
  ".adSkipButton.skippable",
  ".fu4rd6c.f1cw2swo:not(.atvwebplayersdk-nexttitle-button)",
].join(",");

let enabled = true;
const changed = new Map(); // video -> settings it had before the ad
const clicked = new WeakSet();

function isVisible(el) {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  const style = getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
  return el.textContent.trim() !== "";
}

function adPlaying() {
  return Array.from(document.querySelectorAll(AD_INDICATORS)).some(isVisible);
}

function fastForward() {
  for (const video of document.querySelectorAll('video:not([class*="tst"])')) {
    if (!changed.has(video)) {
      changed.set(video, { muted: video.muted, rate: video.playbackRate });
    }
    video.muted = true;
    // The player resets the rate between ads in a pod, so set it every tick.
    if (video.playbackRate !== RATE) video.playbackRate = RATE;
  }
}

function restore() {
  for (const [video, before] of changed) {
    video.muted = before.muted;
    video.playbackRate = before.rate;
  }
  changed.clear();
}

function tick() {
  if (!enabled) return restore();
  for (const button of document.querySelectorAll(SKIP_BUTTONS)) {
    if (!clicked.has(button)) {
      clicked.add(button);
      button.click();
    }
  }
  if (adPlaying()) fastForward();
  else restore();
}

browser.storage.local.get({ enabled: true }).then((stored) => {
  enabled = stored.enabled;
  setInterval(tick, POLL_MS);
});

browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.enabled) {
    enabled = changes.enabled.newValue;
    tick();
  }
});
