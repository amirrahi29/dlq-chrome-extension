const p = new URLSearchParams(location.search);
const site = p.get('site');
const reason = p.get('reason');
document.getElementById('msg').textContent =
  reason || (site ? `Access to ${site} is restricted by policy.` : 'Access is restricted by policy.');

document.getElementById('backBtn').addEventListener('click', () => {
  // Enterprise behavior: close the tab completely
  try {
    chrome.tabs.getCurrent((tab) => {
      if (tab && tab.id) {
        chrome.tabs.remove(tab.id);
      } else {
        window.close();
      }
    });
  } catch (e) {
    window.close();
  }
});

