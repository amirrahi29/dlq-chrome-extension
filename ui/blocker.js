function showBlockPopup({ rule, site, action }) {
  return new Promise((resolve) => {
    if (document.getElementById("dlp-overlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "dlp-overlay";

    overlay.innerHTML = `
      <div id="dlp-modal">
        <h2>⚠ Sensitive data blocked</h2>
        <p>Sharing sensitive information on this website is restricted.</p>

        <div class="dlp-rule">
          <strong>Detected:</strong> ${rule}<br/>
          <strong>Website:</strong> ${site}
        </div>

        <div class="dlp-actions">
          ${
            action === "WARN"
              ? `<button class="dlp-btn dlp-btn-secondary" id="dlp-allow">Allow once</button>`
              : ""
          }
          <button class="dlp-btn dlp-btn-danger" id="dlp-remove">
            Remove & Continue
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector("#dlp-remove").onclick = () => {
      overlay.remove();
      resolve(false);
    };

    if (action === "WARN") {
      overlay.querySelector("#dlp-allow").onclick = () => {
        overlay.remove();
        resolve(true);
      };
    }
  });
}
