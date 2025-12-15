let CACHE = null;

async function loadPolicies() {
  if (CACHE) return CACHE;
  const res = await fetch(chrome.runtime.getURL("config/policies.json"));
  CACHE = await res.json();
  return CACHE;
}

function _domainMatch(hostname, domain) {
  if (!hostname || !domain) return false;
  return hostname === domain || hostname.endsWith("." + domain);
}

async function maybeBlockTab(tabId, url) {
  if (!url || url.startsWith("chrome-extension://")) return;
  let hostname = "";
  try { hostname = new URL(url).hostname; } catch { return; }

  const policies = await loadPolicies();
  if (!policies?.enabled) return;

  const list = Array.isArray(policies.blockedWebsites) ? policies.blockedWebsites : [];
  for (const rule of list) {
    const domain = (rule?.domain || "").toLowerCase();
    if (!domain) continue;
    if (_domainMatch(hostname.toLowerCase(), domain)) {
      const reason = rule.reason || "Blocked by organization policy";
      const blockedUrl =
        chrome.runtime.getURL("ui/blocked.html") +
        `?site=${encodeURIComponent(domain)}&reason=${encodeURIComponent(reason)}`;
      try {
        await chrome.tabs.update(tabId, { url: blockedUrl });
      } catch {}
      return;
    }
  }
}

chrome.runtime.onInstalled.addListener(() => {
  loadPolicies().catch(() => {});
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === "GET_POLICIES") {
    loadPolicies()
      .then((policies) => sendResponse({ ok: true, policies }))
      .catch(() => sendResponse({ ok: false, policies: {} }));
    return true;
  }
});

// Website blocking on navigation (enterprise)
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== "complete") return;
  maybeBlockTab(tabId, tab?.url).catch(() => {});
});

// Also block on tab activation if url already loaded
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    await maybeBlockTab(tabId, tab?.url);
  } catch {}
});
