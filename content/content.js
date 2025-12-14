(function () {
  // Skip internal chrome pages safely
  if (location.protocol === "chrome:" || location.protocol === "chrome-extension:") {
    return;
  }

  let DLP_POLICIES = {};
  let READY = false;
  const snapshots = new WeakMap();

  // Load policies (CSP safe)
  try {
    chrome.runtime.sendMessage({ type: "GET_POLICIES" }, (res) => {
      if (!chrome.runtime.lastError && res?.ok) {
        DLP_POLICIES = res.policies || {};
        READY = true;
      }
    });
  } catch {}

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

  function _forceResetInput(target, snap) {
    try {
      if (snap) restoreState(target, snap);
      else target.value = "";
    } catch {}
  }

  async function _blockNow(result, event, target, ctx) {
    // Log first
    logViolation(result.rule, "BLOCK", ctx);

    // Decision UI + prevent insertion
    await takeDecision({ ...result, action: "BLOCK" }, event, target);

    // Enforce removal
    const snap = snapshots.get(target);
    const tag = (target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea") {
      _forceResetInput(target, snap);
    } else if (target.isContentEditable) {
      setTimeout(() => _forceDeleteContentEditable(target), 0);
    }
  }

  // PRE: stops paste/typing before it lands (when browser provides data)
  async function handleBeforeInput(event) {
    if (!READY) return;

    const target = getEditableTarget(event);
    if (!target) return;

    const ctx = resolveContext();
    snapshots.set(target, snapshotState(target));

    const type = event.inputType || "";

    // PASTE
    if (type === "insertFromPaste") {
      const paste = getClipboardText(event);
      if (!paste) return;

      const tag = (target.tagName || "").toLowerCase();
      const nextText =
        tag === "input" || tag === "textarea"
          ? buildNextTextForInput(target, paste)
          : (getCurrentText(target) + paste);

      const result = evaluatePolicies(nextText, ctx, DLP_POLICIES);
      if (result.matched && result.action === "BLOCK") {
        await _blockNow(result, event, target, ctx);
      }
      return;
    }

    // TYPING (insertText)
    if (type === "insertText" && typeof event.data === "string" && event.data) {
      const ch = event.data;

      const tag = (target.tagName || "").toLowerCase();
      const nextText =
        tag === "input" || tag === "textarea"
          ? buildNextTextForInput(target, ch)
          : (getCurrentText(target) + ch);

      const result = evaluatePolicies(nextText, ctx, DLP_POLICIES);
      if (result.matched && result.action === "BLOCK") {
        await _blockNow(result, event, target, ctx);
      }
    }
  }

  // POST: catches editors that don’t expose data pre-insert (ChatGPT/DeepSeek)
  function handleInput(event) {
    if (!READY) return;

    const target = getEditableTarget(event);
    if (!target) return;

    const ctx = resolveContext();
    const text = getCurrentText(target);

    const result = evaluatePolicies(text, ctx, DLP_POLICIES);
    if (result.matched && result.action === "BLOCK") {
      // rollback/clean without needing event data
      const snap = snapshots.get(target);
      const tag = (target.tagName || "").toLowerCase();

      logViolation(result.rule, "BLOCK", ctx);

      if (tag === "input" || tag === "textarea") {
        _forceResetInput(target, snap);
      } else if (target.isContentEditable) {
        _forceDeleteContentEditable(target);
      }
    }
  }

  // FINAL guard: MutationObserver (React re-render safety)
  let obsScheduled = false;
  const observer = new MutationObserver(() => {
    if (!READY) return;
    if (obsScheduled) return;
    obsScheduled = true;

    requestAnimationFrame(() => {
      obsScheduled = false;

      // Only scan contenteditable nodes (AI tools mostly)
      const ctx = resolveContext();
      const nodes = document.querySelectorAll('[contenteditable="true"]');

      for (const el of nodes) {
        const text = el.innerText || el.textContent || "";
        if (!text) continue;

        const result = evaluatePolicies(text, ctx, DLP_POLICIES);
        if (result.matched && result.action === "BLOCK") {
          logViolation(result.rule, "BLOCK", ctx);
          _forceDeleteContentEditable(el);
        }
      }
    });
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true
  });

  document.addEventListener("beforeinput", handleBeforeInput, true);
  document.addEventListener("input", handleInput, true);
})();
