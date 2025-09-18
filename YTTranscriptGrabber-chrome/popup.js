const out = document.getElementById("out");
const status = document.getElementById("status");
function setStatus(s) { status.textContent = s; }
async function sendGrab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/^https?:\/\/(www\.)?youtube\.com\//.test(tab.url || "")) {
    setStatus("Open a YouTube video page with the transcript panel visible.");
    return;
  }
  const res = await chrome.tabs.sendMessage(tab.id, { type: "YT_GRAB_TRANSCRIPT" }).catch(e => ({ ok: false, error: String(e) }));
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
  const url = URL.createObjectURL(new Blob([out.value], { type: "text/plain" }));
  await chrome.downloads.download({ url, filename: fname, saveAs: true }).catch(()=>{});
  setStatus(`Download started: ${fname}`);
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
