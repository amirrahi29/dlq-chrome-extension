(function () {
  // ===============================
  // 0. Skip internal chrome pages
  // ===============================
  if (
    location.protocol === "chrome:" ||
    location.protocol === "chrome-extension:"
  ) {
    return;
  }

  // ===============================
  // 1. State
  // ===============================
  let DLP_POLICIES = {};
  let READY = false;
  const snapshots = new WeakMap();

  // ===============================
  // 2. Load policies from background
  // ===============================
  try {
    chrome.runtime.sendMessage({ type: "GET_POLICIES" }, (res) => {
      if (!chrome.runtime.lastError && res?.ok) {
        DLP_POLICIES = res.policies || {};
        READY = true;
      }
    });
  } catch {}

  // ===============================
  // 3. Safe helpers
  // ===============================
  function _forceResetInput(target, snap) {
    try {
      if (!target) return;
      if (snap) restoreState(target, snap);
      else target.value = "";
    } catch {}
  }

  function _forceDeleteContentEditable(target) {
    try {
      if (!target || !target.isConnected) return;

      // React-safe hard clear
      target.innerText = "";
      target.textContent = "";

      // Optional selection cleanup (safe only)
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      if (!document.contains(target)) return;

      const range = document.createRange();
      range.selectNodeContents(target);
      sel.removeAllRanges();
      sel.addRange(range);

      document.execCommand("delete");
    } catch {
      // silent by design (enterprise)
    }
  }

  async function _blockNow(result, event, target, ctx) {
    // Audit first
    logViolation(result.rule, "BLOCK", ctx);

    // UI + cancel browser action
    await takeDecision(
      { ...result, action: "BLOCK" },
      event,
      target
    );

    // Enforce removal
    const snap = snapshots.get(target);
    const tag = (target.tagName || "").toLowerCase();

    if (tag === "input" || tag === "textarea") {
      _forceResetInput(target, snap);
    } else if (target.isContentEditable) {
      setTimeout(() => _forceDeleteContentEditable(target), 0);
    }
  }

  // ===============================
  // 4. PASTE (most reliable)
  // ===============================
  async function handlePaste(event) {
    if (!READY) return;

    const target = getEditableTarget(event);
    if (!target) return;

    const ctx = resolveContext();
    snapshots.set(target, snapshotState(target));

    const paste = getClipboardText(event);
    if (!paste) return;

    const tag = (target.tagName || "").toLowerCase();
    const nextText =
      tag === "input" || tag === "textarea"
        ? buildNextTextForInput(target, paste)
        : getCurrentText(target) + paste;

    const result = evaluatePolicies(nextText, ctx, DLP_POLICIES);

    if (result.matched && result.action === "BLOCK") {
      await _blockNow(result, event, target, ctx);
    }
  }

  // ===============================
  // 5. BEFOREINPUT (typing / some paste)
  // ===============================
  async function handleBeforeInput(event) {
    if (!READY) return;

    const target = getEditableTarget(event);
    if (!target) return;

    const ctx = resolveContext();
    snapshots.set(target, snapshotState(target));

    const type = event.inputType || "";

    // Paste (some browsers)
    if (type === "insertFromPaste") {
      const paste = getClipboardText(event);
      if (!paste) return;

      const tag = (target.tagName || "").toLowerCase();
      const nextText =
        tag === "input" || tag === "textarea"
          ? buildNextTextForInput(target, paste)
          : getCurrentText(target) + paste;

      const result = evaluatePolicies(nextText, ctx, DLP_POLICIES);
      if (result.matched && result.action === "BLOCK") {
        await _blockNow(result, event, target, ctx);
      }
      return;
    }

    // Typing
    if (type === "insertText" && typeof event.data === "string") {
      const ch = event.data;

      const tag = (target.tagName || "").toLowerCase();
      const nextText =
        tag === "input" || tag === "textarea"
          ? buildNextTextForInput(target, ch)
          : getCurrentText(target) + ch;

      const result = evaluatePolicies(nextText, ctx, DLP_POLICIES);
      if (result.matched && result.action === "BLOCK") {
        await _blockNow(result, event, target, ctx);
      }
    }
  }

  // ===============================
  // 6. INPUT (React editors fallback)
  // ===============================
  function handleInput(event) {
    if (!READY) return;

    const target = getEditableTarget(event);
    if (!target) return;

    const ctx = resolveContext();
    const text = getCurrentText(target);

    const result = evaluatePolicies(text, ctx, DLP_POLICIES);
    if (!result.matched || result.action !== "BLOCK") return;

    logViolation(result.rule, "BLOCK", ctx);

    const snap = snapshots.get(target);
    const tag = (target.tagName || "").toLowerCase();

    if (tag === "input" || tag === "textarea") {
      _forceResetInput(target, snap);
    } else if (target.isContentEditable) {
      _forceDeleteContentEditable(target);
    }
  }

  // ===============================
  // 7. MutationObserver (last guard)
  // ===============================
  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (!READY || scheduled) return;
    scheduled = true;

    requestAnimationFrame(() => {
      scheduled = false;
      const ctx = resolveContext();

      document
        .querySelectorAll('[contenteditable="true"]')
        .forEach((el) => {
          const text = el.innerText || el.textContent || "";
          if (!text) return;

          const result = evaluatePolicies(text, ctx, DLP_POLICIES);
          if (result.matched && result.action === "BLOCK") {
            logViolation(result.rule, "BLOCK", ctx);
            _forceDeleteContentEditable(el);
          }
        });
    });
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  // ===============================
  // 8. Register listeners
  // ===============================
  document.addEventListener("paste", handlePaste, true);
  document.addEventListener("beforeinput", handleBeforeInput, true);
  document.addEventListener("input", handleInput, true);
})();
