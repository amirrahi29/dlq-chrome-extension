(function () {
  if (location.protocol === "chrome:" || location.protocol === "chrome-extension:") return;

  let DLP_POLICIES = {};
  let READY = false;
  const snapshots = new WeakMap();

  // Proceed-once (enterprise coach) for WARN rules
  const warnExceptions = new Map(); // key -> expireAt(ms)
  const WARN_TTL_MS = 60 * 60 * 1000; // 1 hour

  // Debounce to avoid popup spam on every keystroke
  const timers = new WeakMap();
  const lastSig = new WeakMap();
  const DEBOUNCE_MS = 650;
  let lastPromptAt = 0;
  const PROMPT_COOLDOWN_MS = 1500;

  try {
    chrome.runtime.sendMessage({ type: "GET_POLICIES" }, (res) => {
      if (!chrome.runtime.lastError && res?.ok) {
        DLP_POLICIES = res.policies || {};
        READY = true;
      }
    });
  } catch {}

  function _now() { return Date.now(); }

  function _canPrompt() {
    const t = _now();
    if (t - lastPromptAt < PROMPT_COOLDOWN_MS) return false;
    lastPromptAt = t;
    return true;
  }

  function _isWarnExceptionActive(key) {
    const exp = warnExceptions.get(key);
    if (!exp) return false;
    if (_now() > exp) { warnExceptions.delete(key); return false; }
    return true;
  }

  function _setWarnException(key) {
    warnExceptions.set(key, _now() + WARN_TTL_MS);
  }

  function _emailDomainFromValue(val) {
    try {
      const m = String(val || "").match(/@([^\s>]+)$/);
      if (!m) return "";
      return String(m[1]).toLowerCase().replace(/[^a-z0-9.-]/g, "");
    } catch {
      return "";
    }
  }

  function _policyListPersonalDomains() {
    const list = DLP_POLICIES.personalEmailDomains;
    return Array.isArray(list) ? list.map((d) => String(d).toLowerCase()) : [];
  }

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
      target.innerText = "";
      target.textContent = "";
      document.execCommand("delete");
    } catch {}
  }

  function _makeSig(ctx, text) {
    const sample = String(text || "").slice(0, 220);
    return `${ctx.hostname}::${ctx.url}::${sample}`;
  }

  async function _handleDecision(result, event, target, ctx) {
    if (result.action === "WARN") {
      let exceptionKey = `${ctx.hostname}::${result.rule}`;

      // Gmail-like: treat personal domains specially
      if (result.rule === "EMAIL") {
        const dom = _emailDomainFromValue(result.value);
        const personal = _policyListPersonalDomains();
        if (dom && personal.includes(dom)) {
          exceptionKey = `${ctx.hostname}::PERSONAL_EMAIL::${dom}`;
        } else if (dom) {
          exceptionKey = `${ctx.hostname}::EMAIL::${dom}`;
        }
      }

      if (_isWarnExceptionActive(exceptionKey)) return;
      if (!_canPrompt()) return;

      logViolation(result.rule, result.action, ctx);

      const decision = await takeDecision(result, event);

      if (decision?.proceeded) {
        _setWarnException(exceptionKey);
        return;
      }

      // WARN cancelled => rollback
      const snap = snapshots.get(target);
      const tag = (target.tagName || "").toLowerCase();

      if (tag === "input" || tag === "textarea") _forceResetInput(target, snap);
      else if (target.isContentEditable) _forceDeleteContentEditable(target);
      return;
    }

    // BLOCK rules
    if (!_canPrompt()) {
      const snap = snapshots.get(target);
      const tag = (target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") _forceResetInput(target, snap);
      else if (target.isContentEditable) _forceDeleteContentEditable(target);
      return;
    }

    logViolation(result.rule, result.action, ctx);

    const decision = await takeDecision(result, event);

    if (decision?.blocked) {
      const snap = snapshots.get(target);
      const tag = (target.tagName || "").toLowerCase();

      if (tag === "input" || tag === "textarea") _forceResetInput(target, snap);
      else if (target.isContentEditable) _forceDeleteContentEditable(target);
    }
  }

  function _scheduleEval(target, event, nextText, ctx) {
    if (!target) return;

    const sig = _makeSig(ctx, nextText);
    if (lastSig.get(target) === sig) return;
    lastSig.set(target, sig);

    const prev = timers.get(target);
    if (prev) clearTimeout(prev);

    const t = setTimeout(async () => {
      if (!READY) return;
      const result = evaluatePolicies(nextText, ctx, DLP_POLICIES);
      if (result.matched) await _handleDecision(result, event, target, ctx);
    }, DEBOUNCE_MS);

    timers.set(target, t);
  }

  function handlePaste(event) {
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

    _scheduleEval(target, event, nextText, ctx);
  }

  function handleBeforeInput(event) {
    if (!READY) return;

    const target = getEditableTarget(event);
    if (!target) return;

    const ctx = resolveContext();
    snapshots.set(target, snapshotState(target));

    const type = event.inputType || "";

    if (type === "insertFromPaste") {
      const paste = getClipboardText(event);
      if (!paste) return;

      const tag = (target.tagName || "").toLowerCase();
      const nextText =
        tag === "input" || tag === "textarea"
          ? buildNextTextForInput(target, paste)
          : getCurrentText(target) + paste;

      _scheduleEval(target, event, nextText, ctx);
      return;
    }

    if (type === "insertText" && typeof event.data === "string") {
      const tag = (target.tagName || "").toLowerCase();
      const nextText =
        tag === "input" || tag === "textarea"
          ? buildNextTextForInput(target, event.data)
          : getCurrentText(target) + event.data;

      _scheduleEval(target, event, nextText, ctx);
    }
  }

  function handleInput(event) {
    if (!READY) return;

    const target = getEditableTarget(event);
    if (!target) return;

    const ctx = resolveContext();
    const text = getCurrentText(target);
    if (!text || text.length < 3) return;

    snapshots.set(target, snapshotState(target));
    _scheduleEval(target, event, text, ctx);
  }

  let scheduled = false;
  let moTimer = null;

  const observer = new MutationObserver(() => {
    if (!READY) return;

    clearTimeout(moTimer);
    moTimer = setTimeout(() => {
      if (scheduled) return;
      scheduled = true;

      requestAnimationFrame(() => {
        scheduled = false;
        const ctx = resolveContext();

        document.querySelectorAll('[contenteditable="true"]').forEach((el) => {
          const text = el.innerText || "";
          if (!text) return;

          const result = evaluatePolicies(text, ctx, DLP_POLICIES);
          if (result.matched && result.action === "BLOCK") {
            logViolation(result.rule, "BLOCK", ctx);
            _forceDeleteContentEditable(el);
          }
        });
      });
    }, 350);
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true
  });

  document.addEventListener("paste", handlePaste, true);
  document.addEventListener("beforeinput", handleBeforeInput, true);
  document.addEventListener("input", handleInput, true);
})();
