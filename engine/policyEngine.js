function _normalizeText(raw) {
  const s = String(raw || "");

  // Normalize unicode + remove common zero-width bypass chars
  const nfkc = s.normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g, "");

  // Collapse whitespace
  const collapsed = nfkc.replace(/\s+/g, " ").trim();

  // Uppercase for case-bypass defense
  return collapsed.toUpperCase();
}

function _compactText(raw) {
  // Keep only A-Z0-9 to catch separators/dashes/spaces bypass
  return _normalizeText(raw).replace(/[^A-Z0-9]/g, "");
}

function evaluatePolicies(text, context, policies) {
  if (!text || !policies) {
    return { matched: false, action: "ALLOW" };
  }

  const normalized = _normalizeText(text);
  const compacted = _compactText(text);

  for (const ruleName in policies) {
    const rule = policies[ruleName];
    let regex;

    try {
      regex = new RegExp(rule.regex);
    } catch (e) {
      // Bad regex in config should never crash content scripts
      console.warn("Q-DLP: Invalid regex for rule:", ruleName, e);
      continue;
    }

    const hit = regex.test(normalized) || regex.test(compacted);
    if (hit) {
      const action =
        rule.actions?.[context.hostname] ||
        rule.actions?.["*"] ||
        "ALLOW";

      return {
        matched: true,
        rule: ruleName,
        action,
        severity: rule.severity
      };
    }
  }

  return { matched: false, action: "ALLOW" };
}
