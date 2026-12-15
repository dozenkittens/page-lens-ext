chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GET_DOMAIN_NOTE") {
    (async () => {
      const { domainNotes = {} } = await chrome.storage.local.get({
        domainNotes: {},
      });
      sendResponse({
        ok: true,
        note: domainNotes[message.payload.hostname] || "",
      });
    })();
    return true;
  }

  if (message.type === "SAVE_DOMAIN_NOTE") {
    (async () => {
      const { hostname, text } = message.payload;
      const { domainNotes = {} } = await chrome.storage.local.get({
        domainNotes: {},
      });
      if (!text || !text.trim()) {
        delete domainNotes[hostname];
      } else {
        domainNotes[hostname] = { text, updatedAt: new Date().toISOString() };
      }
      await chrome.storage.local.set({ domainNotes });
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (message.type === "GET_ALL_NOTES") {
    (async () => {
      const { domainNotes = {} } = await chrome.storage.local.get({
        domainNotes: {},
      });
      const list = Object.entries(domainNotes).map(([hostname, v]) => ({
        hostname,
        text: v.text,
        updatedAt: v.updatedAt,
      }));
      sendResponse({ ok: true, notes: list });
    })();
    return true;
  }
});
