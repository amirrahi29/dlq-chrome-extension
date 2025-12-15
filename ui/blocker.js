/**
 * Legacy blocker popup (overlay).
 * Primary popup is in engine/decisionManager.js.
 */
function showBlockPopup({ rule, site, action }) {
  return new Promise((resolve) => {
    if (document.getElementById("dlp-overlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "dlp-overlay";

    overlay.style.position = "fixed";
    overlay.style.inset = "0";
    overlay.style.zIndex = "2147483647";
    overlay.style.background = "rgba(15, 23, 42, 0.60)";
    overlay.style.display = "flex";
    overlay.style.alignItems = "center";
    overlay.style.justifyContent = "center";
    overlay.style.fontFamily = "system-ui, -apple-system, Segoe UI, Roboto, Arial";

    const modal = document.createElement("div");
    modal.id = "dlp-modal";
    modal.style.width = "min(520px, 92vw)";
    modal.style.background = "#fff";
    modal.style.borderRadius = "14px";
    modal.style.padding = "16px";
    modal.style.boxShadow = "0 12px 40px rgba(0,0,0,0.25)";

    const h = document.createElement("h2");
    h.textContent = "⚠ Sensitive data policy";
    h.style.margin = "0 0 10px 0";
    h.style.fontSize = "18px";

    const p = document.createElement("p");
    p.textContent = "Sharing sensitive information on this website may be restricted by policy.";
    p.style.margin = "0 0 12px 0";
    p.style.fontSize = "13px";
    p.style.opacity = "0.85";

    const card = document.createElement("div");
    card.className = "dlp-rule";
    card.style.background = "#f8fafc";
    card.style.border = "1px solid #e2e8f0";
    card.style.borderRadius = "12px";
    card.style.padding = "10px";
    card.style.fontSize = "12px";
    card.style.whiteSpace = "pre-wrap";
    card.innerHTML = `<strong>Detected:</strong> ${rule}<br/><strong>Website:</strong> ${site}`;

    const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.justifyContent = "flex-end";
    actions.style.gap = "10px";
    actions.style.marginTop = "14px";

    const cancelBtn = document.createElement("button");
    cancelBtn.id = "dlp-remove";
    cancelBtn.textContent = "Cancel";
    cancelBtn.style.padding = "10px 12px";
    cancelBtn.style.border = "1px solid #e2e8f0";
    cancelBtn.style.borderRadius = "12px";
    cancelBtn.style.background = "#fff";
    cancelBtn.style.cursor = "pointer";
    cancelBtn.style.fontWeight = "700";

    actions.appendChild(cancelBtn);

    if (String(action).toUpperCase() === "WARN") {
      const allowBtn = document.createElement("button");
      allowBtn.id = "dlp-allow";
      allowBtn.textContent = "Proceed";
      allowBtn.style.padding = "10px 12px";
      allowBtn.style.border = "1px solid #2563eb";
      allowBtn.style.borderRadius = "12px";
      allowBtn.style.background = "#2563eb";
      allowBtn.style.cursor = "pointer";
      allowBtn.style.fontWeight = "800";
      allowBtn.style.color = "#fff";
      actions.appendChild(allowBtn);

      allowBtn.onclick = () => {
        overlay.remove();
        resolve(true);
      };
    }

    cancelBtn.onclick = () => {
      overlay.remove();
      resolve(false);
    };

    modal.appendChild(h);
    modal.appendChild(p);
    modal.appendChild(card);
    modal.appendChild(actions);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
  });
}
