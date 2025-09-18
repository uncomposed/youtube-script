const extensionApi = typeof chrome !== "undefined" ? chrome : (typeof browser !== "undefined" ? browser : null);
const state = { lastTranscript: null, lastError: null };
function timeFromSeconds(s) {
  const n = Number(s);
  if (!isFinite(n) || n < 0) return null;
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const sec = Math.floor(n % 60);
  return h > 0 ? [h, m, sec].map(x => String(x).padStart(2, "0")).join(":") : [m, sec].map(x => String(x).padStart(2, "0")).join(":");
}
function extractFromAriaLabel(label) {
  if (!label) return null;
  const m = /^(\d+)\s+seconds\s+([\s\S]+)$/i.exec(label.trim());
  if (!m) return null;
  const t = timeFromSeconds(m[1]);
  const text = m[2].replace(/\s+/g, " ").trim();
  if (!t || !text) return null;
  return { timestamp: t, text };
}
function scrapeSegments(root) {
  const out = [];
  let segs = root.querySelectorAll("ytd-transcript-segment-renderer");
  if (!segs.length) segs = root.querySelectorAll("div.segment[role='button']");
  const seen = new Set();
  segs.forEach(seg => {
    let timestamp = null;
    let text = null;
    const tsEl = seg.querySelector(".segment-timestamp");
    if (tsEl) timestamp = tsEl.textContent.replace(/\s+/g, " ").trim();
    const txEl = seg.querySelector(".segment-text");
    if (txEl) text = txEl.textContent.replace(/\s+/g, " ").trim();
    if ((!timestamp || !text) && seg.getAttribute) {
      const aria = seg.getAttribute("aria-label");
      const parsed = extractFromAriaLabel(aria);
      if (parsed) {
        timestamp = timestamp || parsed.timestamp;
        text = text || parsed.text;
      }
    }
    if (timestamp && text) {
      const key = `${timestamp}||${text}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ timestamp, text });
      }
    }
  });
  return out;
}
function findTranscriptContainer() {
  const idMatch = document.querySelector("#segments-container");
  if (idMatch) return idMatch;
  const any = Array.from(document.querySelectorAll("ytd-transcript-segment-list-renderer, tp-yt-paper-dialog, ytd-engagement-panel-section-list-renderer")).find(node => node.querySelector && node.querySelector("[id='segments-container'], ytd-transcript-segment-renderer, .segment-text, .segment-timestamp"));
  return any || null;
}
function buildPlainText(items) {
  return items.map(x => `${x.timestamp} ${x.text}`).join("\n");
}
function getVideoMetadata() {
  const docTitle = (document.title || "").replace(/\s+-\s+YouTube$/i, "").trim();
  const titleElement = document.querySelector("h1.ytd-watch-metadata, h1.title") || null;
  const title = titleElement ? titleElement.textContent.trim() : docTitle;
  const channelLink = document.querySelector("ytd-channel-name a, #channel-name a, .ytd-video-owner-renderer a") || null;
  const channelName = channelLink ? channelLink.textContent.trim() : null;
  return {
    title: title || docTitle || null,
    channel: channelName || null,
    url: window.location.href
  };
}
async function getTranscriptNow() {
  try {
    const container = findTranscriptContainer();
    if (!container) throw new Error("Transcript panel not detected. Click the three dots > Show transcript.");
    const items = scrapeSegments(container);
    if (!items.length) throw new Error("No transcript segments found. Make sure the transcript is visible.");
    const text = buildPlainText(items);
    const metadata = getVideoMetadata();
    state.lastTranscript = text;
    state.lastError = null;
    return { ok: true, text, count: items.length, segments: items, metadata };
  } catch (e) {
    state.lastTranscript = null;
    state.lastError = String(e && e.message ? e.message : e);
    return { ok: false, error: state.lastError };
  }
}
const mo = new MutationObserver(() => {});
mo.observe(document.documentElement, { childList: true, subtree: true });
if (extensionApi && extensionApi.runtime && extensionApi.runtime.onMessage) {
  extensionApi.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg && msg.type === "YT_GRAB_TRANSCRIPT") {
      getTranscriptNow().then(sendResponse);
      return true;
    }
  });
} else {
  console.warn("Extension messaging API is unavailable in this context.");
}
