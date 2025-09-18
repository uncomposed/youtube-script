const api = typeof chrome !== "undefined" ? chrome : (typeof browser !== "undefined" ? browser : null);
const out = document.getElementById("out");
const status = document.getElementById("status");
function setStatus(s) { status.textContent = s; }
function getDownloadsApi() {
  if (api && api.downloads) return api.downloads;
  return null;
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
  out.value = res.text;
  setStatus(`Captured ${res.count} segments.`);
}
async function doCopy() {
  if (!out.value.trim()) { setStatus("Nothing to copy."); return; }
  await navigator.clipboard.writeText(out.value).catch(()=>{});
  setStatus("Copied to clipboard.");
}
async function doDownload() {
  if (!out.value.trim()) { setStatus("Nothing to download."); return; }
  const fname = `youtube-transcript-${Date.now()}.txt`;
  const blobUrl = URL.createObjectURL(new Blob([out.value], { type: "text/plain" }));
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
  if (!out.value.trim()) { setStatus("Nothing to show."); return; }
  const w = window.open();
  if (w) {
    const esc = out.value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    w.document.write(`<pre style="font-family:ui-monospace,Menlo,monospace; white-space:pre-wrap;">${esc}</pre>`);
  }
}
document.getElementById("grab").addEventListener("click", sendGrab);
document.getElementById("copy").addEventListener("click", doCopy);
document.getElementById("download").addEventListener("click", doDownload);
document.getElementById("open").addEventListener("click", doOpen);
