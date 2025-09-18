const api = typeof chrome !== "undefined" ? chrome : (typeof browser !== "undefined" ? browser : null);
const out = document.getElementById("out");
const status = document.getElementById("status");
const captureState = { markdown: "", raw: "", metadata: null, count: 0, segments: [] };
function setStatus(s) { status.textContent = s; }
function getDownloadsApi() {
  if (api && api.downloads) return api.downloads;
  return null;
}
function makeFileSafeName(title) {
  const base = (title || "youtube-transcript").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const safe = base || "youtube-transcript";
  return `${safe}-${Date.now()}.md`;
}
function buildMarkdown(payload) {
  const metadata = payload.metadata || {};
  const title = metadata.title || "YouTube Transcript";
  const creator = metadata.channel || "Unknown Creator";
  const wikiCreator = creator ? `[[${creator}]]` : "Unknown Creator";
  const source = metadata.url || "";
  const captured = new Date().toISOString();
  const headerLines = [
    `# ${title}`,
    "",
    `- Creator: ${wikiCreator}`,
    source ? `- Source: ${source}` : "",
    `- Captured: ${captured}`,
    "",
    "## Transcript",
    ""
  ].filter(Boolean);
  const body = (payload.segments || []).map(seg => `- ${seg.timestamp} ${seg.text}`).join("\n");
  return `${headerLines.join("\n")}${body}${body ? "\n" : ""}`;
}
async function sendGrab() {
  if (!api || !api.tabs) {
    setStatus("Browser tabs API unavailable.");
    return;
  }
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/^https?:\/\/(www\.)?youtube\.com\//.test(tab.url || "")) {
    setStatus("Open a YouTube video page with the transcript panel visible.");
    return;
  }
  const res = await api.tabs.sendMessage(tab.id, { type: "YT_GRAB_TRANSCRIPT" }).catch(e => ({ ok: false, error: String(e) }));
  if (!res || !res.ok) {
    setStatus(res && res.error ? res.error : "Failed to grab transcript.");
    return;
  }
  captureState.raw = res.text;
  captureState.segments = res.segments || [];
  captureState.metadata = res.metadata || null;
  captureState.count = res.count || captureState.segments.length || 0;
  captureState.markdown = buildMarkdown({
    segments: captureState.segments,
    metadata: captureState.metadata
  });
  out.value = captureState.markdown;
  const title = captureState.metadata && captureState.metadata.title ? captureState.metadata.title : "video";
  setStatus(`Captured ${captureState.count} segments from ${title}.`);
}
async function doCopy() {
  if (!captureState.markdown.trim()) { setStatus("Nothing to copy."); return; }
  await navigator.clipboard.writeText(captureState.markdown).catch(()=>{});
  setStatus("Copied Markdown transcript.");
}
async function doDownload() {
  if (!captureState.markdown.trim()) { setStatus("Nothing to download."); return; }
  const fname = makeFileSafeName(captureState.metadata && captureState.metadata.title);
  const blobUrl = URL.createObjectURL(new Blob([captureState.markdown], { type: "text/markdown" }));
  const downloads = getDownloadsApi();
  if (downloads && typeof downloads.download === "function") {
    try {
      await downloads.download({ url: blobUrl, filename: fname, saveAs: true });
      setStatus(`Download started: ${fname}`);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      return;
    } catch (err) {
      console.warn("Download API unavailable", err);
    }
  }
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = fname;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 0);
  setStatus(`Saved transcript via fallback: ${fname}`);
}
function doOpen() {
  if (!captureState.markdown.trim()) { setStatus("Nothing to show."); return; }
  const w = window.open();
  if (w) {
    const esc = captureState.markdown.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    w.document.write(`<pre style="font-family:ui-monospace,Menlo,monospace; white-space:pre-wrap;">${esc}</pre>`);
  }
}
document.getElementById("grab").addEventListener("click", sendGrab);
document.getElementById("copy").addEventListener("click", doCopy);
document.getElementById("download").addEventListener("click", doDownload);
document.getElementById("open").addEventListener("click", doOpen);
