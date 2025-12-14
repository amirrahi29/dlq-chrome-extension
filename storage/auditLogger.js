function logViolation(rule, action, context) {
  try {
    chrome.storage.local.get(["dlpLogs"], (res) => {
      const logs = Array.isArray(res.dlpLogs) ? res.dlpLogs : [];
      logs.unshift({
        rule,
        action,
        site: context?.hostname || "*",
        url: context?.url || "",
        time: new Date().toISOString()
      });

      // keep last 200 logs
      chrome.storage.local.set({ dlpLogs: logs.slice(0, 200) });
    });
  } catch {}
}
