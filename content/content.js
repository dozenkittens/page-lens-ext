function collectPageStats() {
  const title = document.title || "";
  const hostname = location.hostname || "";

  const clone = document.body.cloneNode(true);
  const hostEl = clone.querySelector("#page-lens-host");
  if (hostEl) hostEl.remove();

  const rawText = clone.innerText || "";
  const words = rawText
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  const wordCount = words.length;
  const readingTimeMin = Math.max(1, Math.ceil(wordCount / 200));

  const headingsCount = document.querySelectorAll("h1, h2, h3").length;

  const links = Array.from(document.querySelectorAll("a[href]"));
  const linksCount = links.length;
  let externalLinksCount = 0;
  for (const a of links) {
    try {
      const u = new URL(a.href, location.href);
      if (u.hostname && u.hostname !== hostname) externalLinksCount++;
    } catch {}
  }

  let imagesWithoutAlt = 0;
  for (const img of document.querySelectorAll("img")) {
    const alt = img.getAttribute("alt");
    if (alt == null || alt.trim() === "") imagesWithoutAlt++;
  }

  return {
    title,
    hostname,
    wordCount,
    readingTimeMin,
    headingsCount,
    linksCount,
    externalLinksCount,
    imagesWithoutAlt,
  };
}

let widgetVisible = true;
let highlightHeadings = false;
let highlightNoAlt = false;
let host = null;
let shadow = null;
let noteTextarea = null;
let statusEl = null;
let statsEl = null;
let cbHeadings = null;
let cbNoAlt = null;

function applyHighlights() {
  for (const h of document.querySelectorAll("h1, h2, h3")) {
    h.style.outline = highlightHeadings ? "2px solid #2563eb" : "";
  }
  for (const img of document.querySelectorAll("img")) {
    const alt = img.getAttribute("alt");
    const noAlt = alt == null || alt.trim() === "";
    img.style.outline = highlightNoAlt && noAlt ? "3px solid #dc2626" : "";
  }
}

function renderStats() {
  if (!statsEl) return;
  const s = collectPageStats();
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

async function loadNote() {
  try {
    const res = await chrome.runtime.sendMessage({
      type: "GET_DOMAIN_NOTE",
      payload: { hostname: location.hostname },
    });
    if (res && res.ok && noteTextarea) {
      noteTextarea.value = res.note || "";
    }
  } catch {}
}

async function saveNote() {
  if (!noteTextarea) return;
  const text = noteTextarea.value;
  try {
    await chrome.runtime.sendMessage({
      type: "SAVE_DOMAIN_NOTE",
      payload: { hostname: location.hostname, text },
    });
    if (statusEl) {
      statusEl.textContent = "Сохранено";
      setTimeout(() => {
        if (statusEl) statusEl.textContent = "";
      }, 1500);
    }
  } catch {}
}

function mountWidget() {
  if (document.getElementById("page-lens-host")) return;

  host = document.createElement("div");
  host.id = "page-lens-host";
  document.body.appendChild(host);

  shadow = host.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = `
    :host {
      all: initial;
      position: fixed;
      right: 16px;
      bottom: 16px;
      z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 13px;
      color: #1f1f1f;
    }
    .panel {
      width: 280px;
      background: #ffffff;
      border: 1px solid #1f1f1f;
      border-radius: 8px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
      padding: 12px;
      box-sizing: border-box;
    }
    .collapsed {
      width: auto;
      padding: 6px 10px;
      cursor: pointer;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }
    .header h3 {
      margin: 0;
      font-size: 14px;
    }
    button {
      cursor: pointer;
      padding: 4px 8px;
      font-size: 12px;
      background: #f5f5f5;
      border: 1px solid #ccc;
      border-radius: 4px;
      color: #1f1f1f;
    }
    .stats { margin: 8px 0; font-size: 12px; line-height: 1.5; }
    .stats div { margin-bottom: 2px; }
    label { display: flex; align-items: center; gap: 6px; margin: 4px 0; font-size: 12px; }
    textarea {
      width: 100%;
      box-sizing: border-box;
      min-height: 60px;
      font-family: inherit;
      font-size: 12px;
      margin-top: 4px;
      padding: 4px;
      border: 1px solid #ccc;
      border-radius: 4px;
      resize: vertical;
    }
    .note-title { font-size: 12px; margin-top: 8px; font-weight: bold; }
    .status { font-size: 11px; color: #2e7d32; min-height: 14px; margin-top: 2px; }
  `;
  shadow.appendChild(style);

  const panel = document.createElement("div");
  panel.className = "panel";
  shadow.appendChild(panel);

  function renderCollapsed() {
    panel.className = "panel collapsed";
    panel.textContent = "";
    panel.textContent = "Page Lens";
    panel.addEventListener("click", renderExpanded);
  }

  function renderExpanded() {
    panel.className = "panel";
    panel.textContent = "";

    const header = document.createElement("div");
    header.className = "header";
    const h3 = document.createElement("h3");
    h3.textContent = "Page Lens";
    const collapseBtn = document.createElement("button");
    collapseBtn.textContent = "Свернуть";
    collapseBtn.addEventListener("click", renderCollapsed);
    header.appendChild(h3);
    header.appendChild(collapseBtn);
    panel.appendChild(header);

    statsEl = document.createElement("div");
    statsEl.className = "stats";
    panel.appendChild(statsEl);
    renderStats();

    const refreshBtn = document.createElement("button");
    refreshBtn.textContent = "Обновить";
    refreshBtn.addEventListener("click", renderStats);
    panel.appendChild(refreshBtn);

    const lbl1 = document.createElement("label");
    cbHeadings = document.createElement("input");
    cbHeadings.type = "checkbox";
    cbHeadings.checked = highlightHeadings;
    cbHeadings.addEventListener("change", () => {
      highlightHeadings = cbHeadings.checked;
      applyHighlights();
    });
    lbl1.appendChild(cbHeadings);
    const span1 = document.createElement("span");
    span1.textContent = "Подсветить заголовки (H1-H3)";
    lbl1.appendChild(span1);
    panel.appendChild(lbl1);

    const lbl2 = document.createElement("label");
    cbNoAlt = document.createElement("input");
    cbNoAlt.type = "checkbox";
    cbNoAlt.checked = highlightNoAlt;
    cbNoAlt.addEventListener("change", () => {
      highlightNoAlt = cbNoAlt.checked;
      applyHighlights();
    });
    lbl2.appendChild(cbNoAlt);
    const span2 = document.createElement("span");
    span2.textContent = "Показать img без alt";
    lbl2.appendChild(span2);
    panel.appendChild(lbl2);

    const noteTitle = document.createElement("div");
    noteTitle.className = "note-title";
    noteTitle.textContent = "Заметка для " + location.hostname;
    panel.appendChild(noteTitle);

    noteTextarea = document.createElement("textarea");
    noteTextarea.placeholder = "Ваша заметка...";
    panel.appendChild(noteTextarea);

    const saveBtn = document.createElement("button");
    saveBtn.textContent = "Сохранить";
    saveBtn.addEventListener("click", saveNote);
    panel.appendChild(saveBtn);

    statusEl = document.createElement("div");
    statusEl.className = "status";
    panel.appendChild(statusEl);

    loadNote();
  }

  renderExpanded();
}

mountWidget();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GET_STATS") {
    sendResponse({
      ok: true,
      stats: collectPageStats(),
      widgetVisible,
      highlightHeadings,
      highlightNoAlt,
    });
    return true;
  }

  if (message.type === "TOGGLE_WIDGET") {
    widgetVisible = !widgetVisible;
    if (host) host.style.display = widgetVisible ? "" : "none";
    sendResponse({ ok: true, widgetVisible });
    return true;
  }

  if (message.type === "SET_HIGHLIGHT") {
    const { target, value } = message.payload;
    if (target === "headings") highlightHeadings = value;
    if (target === "noalt") highlightNoAlt = value;
    applyHighlights();
    if (cbHeadings) cbHeadings.checked = highlightHeadings;
    if (cbNoAlt) cbNoAlt.checked = highlightNoAlt;
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === "SYNC_NOTE") {
    if (noteTextarea) noteTextarea.value = message.payload.text || "";
    sendResponse({ ok: true });
    return true;
  }
});
