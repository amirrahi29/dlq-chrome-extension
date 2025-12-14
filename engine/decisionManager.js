function _ensureModalStyles() {
  if (document.getElementById("qdlp-style")) return;

  const style = document.createElement("style");
  style.id = "qdlp-style";
  style.textContent = `
    #qdlp-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.60);
      z-index: 2147483647;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif;
    }
    #qdlp-modal {
      width: 440px;
      background: #ffffff;
      border-radius: 16px;
      box-shadow: 0 30px 80px rgba(0,0,0,.35);
      padding: 22px;
      transform: translateY(0);
      animation: qdlpIn .14s ease-out;
    }
    @keyframes qdlpIn {
      from { opacity: .0; transform: translateY(6px) scale(.99); }
      to   { opacity: 1;  transform: translateY(0) scale(1); }
    }
    #qdlp-title {
      margin: 0 0 8px;
      font-size: 16px;
      color: #b91c1c;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    #qdlp-msg {
      margin: 0 0 14px;
      font-size: 13px;
      color: #334155;
      line-height: 1.45;
    }
    #qdlp-card {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #7f1d1d;
      border-radius: 12px;
      padding: 10px 12px;
      font-size: 12px;
      margin-bottom: 16px;
    }
    #qdlp-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .qdlp-btn {
      border: none;
      padding: 9px 14px;
      border-radius: 10px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
    }
    .qdlp-danger { background: #dc2626; color: #fff; }
  `;
  document.documentElement.appendChild(style);
}

function showBlockPopup({ rule, site, severity }) {
  return new Promise((resolve) => {
    _ensureModalStyles();

    // One popup at a time
    if (document.getElementById("qdlp-overlay")) {
      resolve();
      return;
    }

    const overlay = document.createElement("div");
    overlay.id = "qdlp-overlay";

    const sev = severity ? String(severity) : "HIGH";

    overlay.innerHTML = `
      <div id="qdlp-modal" role="dialog" aria-modal="true">
        <div id="qdlp-title">⛔ Data Loss Prevention</div>
        <p id="qdlp-msg">
          Sensitive information was detected and blocked. This helps prevent accidental sharing
          on websites and AI tools.
        </p>
        <div id="qdlp-card">
          <div><b>Detected:</b> ${rule}</div>
          <div><b>Severity:</b> ${sev}</div>
          <div><b>Website:</b> ${site}</div>
        </div>
        <div id="qdlp-actions">
          <button class="qdlp-btn qdlp-danger" id="qdlp-ok">OK</button>
        </div>
      </div>
    `;

    overlay.querySelector("#qdlp-ok").onclick = () => {
      overlay.remove();
      resolve();
    };

    document.body.appendChild(overlay);
  });
}

function _forceDeleteContentEditable(target) {
  try {
    target.focus();
    const sel = window.getSelection();
    if (!sel) return;
    const range = document.createRange();
    range.selectNodeContents(target);
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand("delete");
  } catch {}
}

async function takeDecision(result, event, target) {
  // Always stop the input when BLOCK matched
  try { event.preventDefault(); } catch {}
  try { event.stopImmediatePropagation(); } catch {}

  await showBlockPopup({
    rule: result.rule,
    site: location.hostname,
    severity: result.severity
  });

  // Enforce removal in rich editors (AI tools)
  if (target?.isContentEditable) {
    setTimeout(() => _forceDeleteContentEditable(target), 0);
  }

  return { blocked: true };
}
