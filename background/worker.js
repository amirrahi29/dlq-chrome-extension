let CACHE = null;

async function loadPolicies() {
  if (CACHE) return CACHE;
  const res = await fetch(chrome.runtime.getURL("config/policies.json"));
  CACHE = await res.json();
  return CACHE;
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
