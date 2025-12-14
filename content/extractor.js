function isEditable(el) {
  if (!el) return false;
  if (el.isContentEditable) return true;

  const tag = (el.tagName || "").toLowerCase();
  if (tag === "textarea") return true;

  if (tag === "input") {
    const type = (el.type || "text").toLowerCase();
    return ["text", "search", "email", "tel", "url", "password", "number"].includes(type);
  }

  return false;
}

function getEditableTarget(event) {
  const path = typeof event.composedPath === "function" ? event.composedPath() : [];
  for (const n of path) {
    if (n && n.nodeType === 1 && isEditable(n)) return n;
  }
  return isEditable(event.target) ? event.target : null;
}

function getClipboardText(event) {
  try {
    return event.clipboardData?.getData("text") || "";
  } catch {
    return "";
  }
}

function getCurrentText(target) {
  if (!target) return "";
  const tag = (target.tagName || "").toLowerCase();

  if (tag === "input" || tag === "textarea") {
    return target.value || "";
  }
  return target.innerText || target.textContent || "";
}

function snapshotState(target) {
  if (!target) return null;
  const tag = (target.tagName || "").toLowerCase();

  if (tag === "input" || tag === "textarea") {
    return {
      kind: "value",
      value: target.value || "",
      s: typeof target.selectionStart === "number" ? target.selectionStart : null,
      e: typeof target.selectionEnd === "number" ? target.selectionEnd : null
    };
  }

  return {
    kind: "html",
    html: target.innerHTML
  };
}

function restoreState(target, snap) {
  if (!target || !snap) return;
  const tag = (target.tagName || "").toLowerCase();

  if (snap.kind === "value" && (tag === "input" || tag === "textarea")) {
    target.value = snap.value || "";
    try {
      if (typeof snap.s === "number" && typeof snap.e === "number") {
        target.setSelectionRange(snap.s, snap.e);
      }
    } catch {}
    return;
  }

  if (snap.kind === "html") {
    target.innerHTML = snap.html || "";
  }
}

function buildNextTextForInput(target, insertText) {
  const value = target.value || "";
  const s = typeof target.selectionStart === "number" ? target.selectionStart : value.length;
  const e = typeof target.selectionEnd === "number" ? target.selectionEnd : value.length;
  return value.slice(0, s) + (insertText || "") + value.slice(e);
}
