/* ===============================
   Q-DLP Decision & Popup Engine
   =============================== */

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
      font-weight: 700;
      color: #b91c1c;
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
    #qdlp-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .qdlp-btn {
      border: none;
      padding: 9px 18px;
      border-radius: 10px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
    }
    .qdlp-primary {
      background: #dc2626;
      color: #fff;
    }
    .qdlp-secondary {
      background: #e5e7eb;
      color: #111827;
    }
  `;
  document.documentElement.appendChild(style);
}

function _isSkippable(severity) {
  return severity === "LOW" || severity === "MEDIUM";
}

/**
 * Enterprise behavior:
 * - LOW/MEDIUM: Cancel + Proceed (NO "Understood")
 * - HIGH/CRITICAL: Understood only (no proceed)
 */
function showPolicyPopup({ rule, site, severity }) {
  return new Promise((resolve) => {
    _ensureModalStyles();

    if (document.getElementById("qdlp-overlay")) {
      resolve("BLOCK");
      return;
    }

    const skippable = _isSkippable(severity);

    const overlay = document.createElement("div");
    overlay.id = "qdlp-overlay";

    overlay.innerHTML = `
      <div id="qdlp-modal" role="dialog" aria-modal="true">
        <div id="qdlp-title">🔒 Data Protection Policy</div>

        <div id="qdlp-desc">
          ${
            skippable
              ? "This content may contain sensitive information. Proceed only if you are authorized."
              : "This action violates your organization’s data protection policy and cannot be skipped."
          }
        </div>

        <div id="qdlp-card">
          <div><strong>Data Type:</strong> ${rule}</div>
          <div><strong>Risk Level:</strong> ${severity}</div>
          <div><strong>Website:</strong> ${site}</div>
        </div>

        <div id="qdlp-actions">
          ${
            skippable
              ? `
                  <button class="qdlp-btn qdlp-secondary" id="qdlp-cancel">Cancel</button>
                  <button class="qdlp-btn qdlp-primary" id="qdlp-proceed">Proceed</button>
                `
              : `<button class="qdlp-btn qdlp-primary" id="qdlp-understood">Understood</button>`
          }
        </div>
      </div>
    `;

    if (skippable) {
      overlay.querySelector("#qdlp-cancel").onclick = () => {
        overlay.remove();
        resolve("BLOCK");
      };
      overlay.querySelector("#qdlp-proceed").onclick = () => {
        overlay.remove();
        resolve("PROCEED");
      };
    } else {
      overlay.querySelector("#qdlp-understood").onclick = () => {
        overlay.remove();
        resolve("BLOCK");
      };
    }

    document.body.appendChild(overlay);
  });
}

/**
 * takeDecision returns:
 * - { blocked: boolean, proceeded: boolean }
 * WARN:
 * - PROCEED => not blocked
 * - CANCEL  => blocked (so caller can rollback)
 */
async function takeDecision(result, event) {
  const choice = await showPolicyPopup({
    rule: result.rule,
    site: location.hostname,
    severity: result.severity || "HIGH",
  });

  const proceeded = choice === "PROCEED";

  if (result.action === "WARN") {
    if (proceeded) return { blocked: false, proceeded: true };
    try { event.preventDefault(); } catch {}
    try { event.stopImmediatePropagation(); } catch {}
    return { blocked: true, proceeded: false };
  }

  // BLOCK
  if (!proceeded) {
    try { event.preventDefault(); } catch {}
    try { event.stopImmediatePropagation(); } catch {}
    return { blocked: true, proceeded: false };
  }

  return { blocked: false, proceeded: true };
}
