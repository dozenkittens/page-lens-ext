const statusEl = document.getElementById("status");
const statsEl = document.getElementById("stats");
const toggleWidgetBtn = document.getElementById("toggleWidget");
const cbHeadings = document.getElementById("cbHeadings");
const cbNoAlt = document.getElementById("cbNoAlt");
const notesList = document.getElementById("notesList");

let activeTab = null;

async function init() {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    activeTab = tab;
    const res = await chrome.tabs.sendMessage(tab.id, { type: "GET_STATS" });
    if (res && res.ok) {
      renderStats(res.stats);
      cbHeadings.checked = !!res.highlightHeadings;
      cbNoAlt.checked = !!res.highlightNoAlt;
    }
  } catch (e) {
    statusEl.textContent = "На этой странице инспектор недоступен";
    document.getElementById("statsBlock").style.display = "none";
  }
  loadNotes();
}

function renderStats(s) {
  statsEl.textContent = "";
  const lines = [
    `Слов: ${s.wordCount}`,
    `Время чтения: ~${s.readingTimeMin} мин`,
    `Заголовков H1-H3: ${s.headingsCount}`,
    `Ссылок: ${s.linksCount} (внешних: ${s.externalLinksCount})`,
    `Картинок без alt: ${s.imagesWithoutAlt}`,
  ];
  for (const line of lines) {
    const div = document.createElement("div");
    div.textContent = line;
    statsEl.appendChild(div);
  }
}

toggleWidgetBtn.addEventListener("click", async () => {
  if (!activeTab) return;
  try {
    await chrome.tabs.sendMessage(activeTab.id, { type: "TOGGLE_WIDGET" });
  } catch {}
});

cbHeadings.addEventListener("change", async () => {
  if (!activeTab) return;
  try {
    await chrome.tabs.sendMessage(activeTab.id, {
      type: "SET_HIGHLIGHT",
      payload: { target: "headings", value: cbHeadings.checked },
    });
  } catch {}
});

cbNoAlt.addEventListener("change", async () => {
  if (!activeTab) return;
  try {
    await chrome.tabs.sendMessage(activeTab.id, {
      type: "SET_HIGHLIGHT",
      payload: { target: "noalt", value: cbNoAlt.checked },
    });
  } catch {}
});

async function loadNotes() {
  const res = await chrome.runtime.sendMessage({ type: "GET_ALL_NOTES" });
  if (!res || !res.ok) return;
  notesList.textContent = "";
  for (const n of res.notes) {
    const li = document.createElement("li");

    const domain = document.createElement("div");
    domain.className = "domain";
    domain.textContent = n.hostname;
    li.appendChild(domain);

    const text = document.createElement("div");
    text.className = "note-text";
    text.textContent = n.text.slice(0, 120) + (n.text.length > 120 ? "…" : "");
    li.appendChild(text);

    const actions = document.createElement("div");

    const gotoBtn = document.createElement("button");
    gotoBtn.textContent = "Перейти";
    gotoBtn.addEventListener("click", () => {
      chrome.tabs.create({ url: "https://" + n.hostname });
    });
    actions.appendChild(gotoBtn);

    const delBtn = document.createElement("button");
    delBtn.textContent = "Удалить";
    delBtn.addEventListener("click", async () => {
      await chrome.runtime.sendMessage({
        type: "SAVE_DOMAIN_NOTE",
        payload: { hostname: n.hostname, text: "" },
      });
      if (activeTab && activeTab.url && activeTab.url.includes(n.hostname)) {
        try {
          await chrome.tabs.sendMessage(activeTab.id, {
            type: "SYNC_NOTE",
            payload: { text: "" },
          });
        } catch {}
      }
      loadNotes();
    });
    actions.appendChild(delBtn);

    li.appendChild(actions);
    notesList.appendChild(li);
  }
}

init();
