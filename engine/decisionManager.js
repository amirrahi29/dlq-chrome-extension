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
      width: 460px;
      background: #ffffff;
      border-radius: 16px;
      box-shadow: 0 30px 80px rgba(0,0,0,.35);
      padding: 24px;
      animation: qdlpIn .14s ease-out;
    }
    @keyframes qdlpIn {
      from { opacity: 0; transform: translateY(6px) scale(.99); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }
    #qdlp-title {
      margin: 0 0 10px;
      font-size: 16px;
      color: #b91c1c;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    #qdlp-desc {
      font-size: 13px;
      color: #334155;
      line-height: 1.5;
      margin-bottom: 16px;
    }
    #qdlp-card {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #7f1d1d;
      border-radius: 12px;
      padding: 12px;
      font-size: 12.5px;
      margin-bottom: 18px;
    }
    #qdlp-card div {
      margin-bottom: 4px;
    }
    #qdlp-actions {
      display: flex;
      justify-content: flex-end;
    }
    .qdlp-btn {
      border: none;
      padding: 9px 18px;
      border-radius: 10px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
      background: #dc2626;
      color: #ffffff;
    }
  `;
  document.documentElement.appendChild(style);
}

function showBlockPopup({ rule, site, severity }) {
  return new Promise((resolve) => {
    _ensureModalStyles();

    if (document.getElementById("qdlp-overlay")) {
      resolve();
      return;
    }

    const overlay = document.createElement("div");
    overlay.id = "qdlp-overlay";

    overlay.innerHTML = `
      <div id="qdlp-modal" role="dialog" aria-modal="true">
        <div id="qdlp-title">🔒 Data Loss Prevention Policy Applied</div>

        <div id="qdlp-desc">
          To protect sensitive information, this action has been blocked in
          accordance with your organization’s data security policy.
        </div>

        <div id="qdlp-card">
          <div><strong>Data Type:</strong> ${rule}</div>
          <div><strong>Risk Level:</strong> ${severity || "High"}</div>
          <div><strong>Website:</strong> ${site}</div>
        </div>

        <div id="qdlp-actions">
          <button class="qdlp-btn" id="qdlp-ok">Understood</button>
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

async function takeDecision(result, event, target) {
  try { event.preventDefault(); } catch {}
  try { event.stopImmediatePropagation(); } catch {}

  await showBlockPopup({
    rule: result.rule,
    site: location.hostname,
    severity: result.severity
  });

  if (target?.isContentEditable) {
    setTimeout(() => {
      try {
        target.focus();
        const sel = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(target);
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand("delete");
      } catch {}
    }, 0);
  }

  return { blocked: true };
}
