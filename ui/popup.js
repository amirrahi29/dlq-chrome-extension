function fmtTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleString();
  } catch {
    return iso;
  }
}

chrome.storage.local.get(["dlpLogs"], (res) => {
  const logs = Array.isArray(res.dlpLogs) ? res.dlpLogs : [];
  const el = document.getElementById("logs");

  if (!logs.length) {
    el.innerHTML = `<div class="small">No violations yet.</div>`;
    return;
  }

  el.innerHTML = logs
    .slice(0, 10)
    .map((l) => {
      return `
        <div class="logRow">
          <div><strong>${l.rule}</strong> <span class="small">(${l.action})</span></div>
          <div class="small">${l.site}</div>
          <div class="small">${fmtTime(l.time)}</div>
        </div>
      `;
    })
    .join("");
});
