function esc(s) {
  return String(s || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  }[c]));
}

chrome.storage.local.get(["dlpLogs"], (res) => {
  const logs = Array.isArray(res.dlpLogs) ? res.dlpLogs : [];
  const el = document.getElementById("logs");

  if (!logs.length) {
    el.textContent = "No violations yet.";
    return;
  }

  el.innerHTML = logs.slice(0, 8).map((x) => `
    <div class="logItem">
      <div><b>${esc(x.rule)}</b> (${esc(x.action)})</div>
      <div>${esc(x.site)}</div>
      <div style="opacity:.8">${esc(x.time)}</div>
    </div>
  `).join("");
});
