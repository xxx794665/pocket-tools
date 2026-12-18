const THEME_KEY = "pocket-tools-theme";

const TOOLS = [
  {
    id: "page-magnifier",
    name: "放大打印助手",
    englishName: "Page Magnifier",
    badge: "已上线",
    href: "./page-magnifier/",
    description: "把字太小的试卷、长条曲谱和多页 PDF 按空白缝自动拆分并清晰放大打印。",
    tags: ["PDF / 图片", "本地处理", "直接打印"],
    keywords: [
      "放大打印助手",
      "page magnifier",
      "magnifier",
      "pdf",
      "png",
      "zip",
      "试卷",
      "曲谱",
      "歌谱",
      "放大",
      "分页",
      "打印",
      "裁剪",
      "a4",
      "a3",
    ],
    iconSvg: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>
        <path d="M20 3v4"/><path d="M22 5h-4"/>
      </svg>
    `,
    previewSvg: `
      <svg viewBox="0 0 320 112" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <!-- Original small page -->
        <rect x="18" y="26" width="44" height="60" rx="5" fill="var(--illustration-paper)" stroke="var(--illustration-stroke)" stroke-width="1.5"/>
        <line x1="26" y1="38" x2="52" y2="38" stroke="var(--illustration-line)" stroke-width="2" stroke-linecap="round"/>
        <line x1="26" y1="46" x2="54" y2="46" stroke="var(--illustration-line)" stroke-width="2" stroke-linecap="round"/>
        <line x1="26" y1="54" x2="48" y2="54" stroke="var(--illustration-line)" stroke-width="2" stroke-linecap="round"/>
        <line x1="26" y1="64" x2="54" y2="64" stroke="var(--illustration-line)" stroke-width="2" stroke-linecap="round"/>
        <line x1="26" y1="72" x2="50" y2="72" stroke="var(--illustration-line)" stroke-width="2" stroke-linecap="round"/>

        <!-- Arrow 1 -->
        <path d="M74 56H98" stroke="var(--illustration-stroke)" stroke-width="1.5" stroke-dasharray="3 3" stroke-linecap="round"/>
        <path d="M94 52L99 56L94 60" stroke="var(--illustration-stroke)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Smart split -->
        <rect x="110" y="18" width="54" height="34" rx="5" fill="var(--illustration-paper)" stroke="var(--illustration-stroke)" stroke-width="1.5"/>
        <line x1="119" y1="30" x2="152" y2="30" stroke="var(--illustration-line)" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="119" y1="39" x2="145" y2="39" stroke="var(--illustration-line)" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="106" y1="56" x2="168" y2="56" stroke="var(--illustration-accent)" stroke-width="1.5" stroke-dasharray="4 3"/>
        <rect x="110" y="60" width="54" height="34" rx="5" fill="var(--illustration-paper)" stroke="var(--illustration-stroke)" stroke-width="1.5"/>
        <line x1="119" y1="72" x2="154" y2="72" stroke="var(--illustration-line)" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="119" y1="81" x2="142" y2="81" stroke="var(--illustration-line)" stroke-width="2.2" stroke-linecap="round"/>

        <!-- Arrow 2 -->
        <path d="M176 56H200" stroke="var(--illustration-accent)" stroke-width="1.5" stroke-dasharray="3 3" stroke-linecap="round"/>
        <path d="M196 52L201 56L196 60" stroke="var(--illustration-accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Enlarged output sheets -->
        <rect x="214" y="10" width="76" height="42" rx="6" fill="var(--illustration-paper)" stroke="var(--illustration-accent)" stroke-width="1.6"/>
        <line x1="226" y1="24" x2="276" y2="24" stroke="var(--illustration-stroke)" stroke-width="2.6" stroke-linecap="round"/>
        <line x1="226" y1="35" x2="264" y2="35" stroke="var(--illustration-line)" stroke-width="2.6" stroke-linecap="round"/>

        <rect x="214" y="60" width="76" height="42" rx="6" fill="var(--illustration-paper)" stroke="var(--illustration-accent)" stroke-width="1.6"/>
        <line x1="226" y1="74" x2="274" y2="74" stroke="var(--illustration-stroke)" stroke-width="2.6" stroke-linecap="round"/>
        <line x1="226" y1="85" x2="258" y2="85" stroke="var(--illustration-line)" stroke-width="2.6" stroke-linecap="round"/>

        <!-- Magnifier accent -->
        <circle cx="284" cy="88" r="11" fill="var(--illustration-paper)" stroke="var(--illustration-accent)" stroke-width="2"/>
        <path d="M292 96L299 103" stroke="var(--illustration-accent)" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M280 88H288M284 84V92" stroke="var(--illustration-accent)" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
    `,
  },
];

const gridEl = document.getElementById("tool-grid");
const emptyEl = document.getElementById("empty-state");
const emptyResetBtn = document.getElementById("empty-reset");
const searchInput = document.getElementById("tool-search");
const searchClearBtn = document.getElementById("search-clear");
const searchKbd = document.getElementById("search-kbd");
const searchStatus = document.getElementById("search-status");
const themeToggleBtn = document.getElementById("theme-toggle");

function isApplePlatform() {
  const platform = navigator.userAgentData?.platform || navigator.platform || "";
  return /mac|iphone|ipad/i.test(platform);
}

function getCurrentTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function applyTheme(theme, persist) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage failures in restricted browsing modes
    }
  }
  if (themeToggleBtn) {
    const nextLabel = theme === "dark" ? "切换到浅色模式" : "切换到深色模式";
    themeToggleBtn.setAttribute("aria-label", nextLabel);
    themeToggleBtn.setAttribute("title", nextLabel);
    themeToggleBtn.setAttribute("aria-pressed", String(theme === "dark"));
  }
}

function matchesTool(tool, query) {
  if (!query) return true;
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const haystack = [
    tool.name,
    tool.englishName,
    tool.description,
    ...tool.tags,
    ...tool.keywords,
  ]
    .join(" ")
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

function renderTools(rawQuery = "") {
  const query = rawQuery.trim();
  const matched = TOOLS.filter((tool) => matchesTool(tool, query));

  if (searchClearBtn && searchKbd) {
    searchClearBtn.hidden = query.length === 0;
    searchKbd.hidden = query.length > 0;
  }

  if (searchStatus) {
    if (query.length > 0) {
      searchStatus.hidden = false;
      searchStatus.textContent = `搜索 “${query}” 找到 ${matched.length} 个工具`;
    } else {
      searchStatus.hidden = true;
      searchStatus.textContent = "";
    }
  }

  if (matched.length === 0) {
    gridEl.innerHTML = "";
    gridEl.hidden = true;
    emptyEl.hidden = false;
    return;
  }

  gridEl.hidden = false;
  emptyEl.hidden = true;

  const cardsHtml = matched
    .map(
      (tool) => `
      <article class="tool-card">
        <div class="tool-card-head">
          <div class="tool-identity">
            <span class="tool-icon">${tool.iconSvg}</span>
            <div>
              <h2 class="tool-title">${tool.name}</h2>
              <p class="tool-en">${tool.englishName}</p>
            </div>
          </div>
          <span class="tool-badge">${tool.badge}</span>
        </div>
        <p class="tool-desc">${tool.description}</p>
        <div class="tool-tags">
          ${tool.tags.map((tag) => `<span class="tool-tag">${tag}</span>`).join("")}
        </div>
        <div class="tool-preview">${tool.previewSvg}</div>
        <a class="tool-cta" href="${tool.href}">
          <span>打开工具</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </a>
      </article>
    `,
    )
    .join("");

  const placeholderHtml =
    query.length === 0
      ? `
      <aside class="placeholder-card" aria-label="更多工具筹备中">
        <span class="placeholder-plus" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
        </span>
        <p class="placeholder-title">更多工具筹备中</p>
        <p class="placeholder-desc">文档处理、格式转换与日常效率小工具将陆续补充到这里</p>
        <span class="placeholder-chip">敬请期待</span>
      </aside>
    `
      : "";

  gridEl.innerHTML = cardsHtml + placeholderHtml;
}

// Init shortcut badge & theme button state
if (searchKbd) {
  searchKbd.textContent = isApplePlatform() ? "⌘K" : "Ctrl K";
}
applyTheme(getCurrentTheme(), false);

// Follow OS theme changes when user has not explicitly chosen one
if (window.matchMedia) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", (event) => {
    try {
      if (!localStorage.getItem(THEME_KEY)) {
        applyTheme(event.matches ? "dark" : "light", false);
      }
    } catch {
      applyTheme(event.matches ? "dark" : "light", false);
    }
  });
}

themeToggleBtn?.addEventListener("click", () => {
  const nextTheme = getCurrentTheme() === "dark" ? "light" : "dark";
  applyTheme(nextTheme, true);
});

searchInput?.addEventListener("input", (event) => {
  renderTools(event.target.value);
});

searchInput?.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (searchInput.value) {
      searchInput.value = "";
      renderTools("");
    } else {
      searchInput.blur();
    }
  } else if (event.key === "Enter") {
    const firstLink = gridEl?.querySelector(".tool-cta");
    if (firstLink) {
      window.location.href = firstLink.getAttribute("href");
    }
  }
});

function clearSearch() {
  if (!searchInput) return;
  searchInput.value = "";
  renderTools("");
  searchInput.focus();
}

searchClearBtn?.addEventListener("click", clearSearch);
emptyResetBtn?.addEventListener("click", clearSearch);

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    searchInput?.focus();
    searchInput?.select();
    return;
  }

  if (
    event.key === "/" &&
    document.activeElement !== searchInput &&
    !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
  ) {
    event.preventDefault();
    searchInput?.focus();
  }
});

renderTools("");
