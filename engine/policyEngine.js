// =======================================
// Q-DLP Policy Engine (Enterprise Grade)
// =======================================

function evaluatePolicies(text, context, policies) {
  if (!text || !policies) {
    return { matched: false };
  }

  let bestMatch = null;

  for (const [ruleName, rule] of Object.entries(policies)) {
    // ✅ IMPORTANT: skip non-rule keys like enabled/blockedWebsites/personalEmailDomains
    if (!rule || typeof rule !== "object" || !rule.regex) continue;

    let sourceText = text;

    if (rule.match_mode === "UPPER") {
      sourceText = sourceText.toUpperCase();
    }

    if (rule.match_mode === "COMPACT_D") {
      sourceText = sourceText.replace(/\D+/g, "");
    }

    if (rule.match_mode === "COMPACT_AN" || rule.match_mode === "COMPACT_AN") {
      sourceText = sourceText.replace(/[^a-zA-Z0-9]/g, "");
    }

    let regex;
    try {
      regex = new RegExp(rule.regex, rule.flags || "");
    } catch (e) {
      console.error("Q-DLP: Invalid regex for rule:", ruleName, e);
      continue;
    }

    const match = regex.exec(sourceText);
    if (!match) continue;

    const matchedValue =
      rule.match_group != null ? match[rule.match_group] : match[0];

    if (rule.validator) {
      const isValid = runValidator(rule.validator, matchedValue);
      if (!isValid) continue;
    }

    const action =
      rule.actions?.[context.site] ||
      rule.actions?.[context.hostname] ||
      rule.actions?.["*"] ||
      "BLOCK";

    const severity = rule.severity || "HIGH";

    const current = {
      matched: true,
      rule: ruleName,
      value: matchedValue,
      severity,
      action
    };

    if (!bestMatch || compareSeverity(current.severity, bestMatch.severity) > 0) {
      bestMatch = current;
    }
  }

  return bestMatch || { matched: false };
}

const SEVERITY_ORDER = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };

function compareSeverity(a, b) {
  return (SEVERITY_ORDER[a] || 0) - (SEVERITY_ORDER[b] || 0);
}

function runValidator(type, value) {
  switch (type) {
    case "LUHN":
      return validateLuhn(value);
    case "AADHAAR":
      return validateAadhaar(value);
    default:
      return true;
  }
}

function validateLuhn(num) {
  if (!/^\d+$/.test(num)) return false;

  let sum = 0;
  let shouldDouble = false;

  for (let i = num.length - 1; i >= 0; i--) {
    let digit = parseInt(num[i], 10);

    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }

    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

function validateAadhaar(num) {
  if (!/^[2-9][0-9]{11}$/.test(num)) return false;

  const d = [
    [0,1,2,3,4,5,6,7,8,9],
    [1,2,3,4,0,6,7,8,9,5],
    [2,3,4,0,1,7,8,9,5,6],
    [3,4,0,1,2,8,9,5,6,7],
    [4,0,1,2,3,9,5,6,7,8],
    [5,9,8,7,6,0,4,3,2,1],
    [6,5,9,8,7,1,0,4,3,2],
    [7,6,5,9,8,2,1,0,4,3],
    [8,7,6,5,9,3,2,1,0,4],
    [9,8,7,6,5,4,3,2,1,0]
  ];

  const p = [
    [0,1,2,3,4,5,6,7,8,9],
    [1,5,7,6,2,8,3,0,9,4],
    [5,8,0,3,7,9,6,1,4,2],
    [8,9,1,6,0,4,3,5,2,7],
    [9,4,5,3,1,2,6,8,7,0],
    [4,2,8,6,5,7,3,9,0,1],
    [2,7,9,3,8,0,6,4,1,5],
    [7,0,4,6,9,1,3,2,5,8]
  ];

  let c = 0;
  const digits = num.split("").reverse().map(Number);

  for (let i = 0; i < digits.length; i++) {
    c = d[c][p[i % 8][digits[i]]];
  }

  return c === 0;
}
