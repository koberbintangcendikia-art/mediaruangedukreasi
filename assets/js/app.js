// Media Ruang Edu Kreasi — integrasi Google Sheets + Apps Script
const API_URL = "https://script.google.com/macros/s/AKfycbxjKDB-g3ZPduGxrFmyvfXQyGwX2KeQb7u5PPFHs-ynm-0SnwL9YEqHb73sTOhx7Xx_Yw/exec";

const today = document.getElementById("today");
const year = document.getElementById("year");
if (today) {
  today.textContent = new Intl.DateTimeFormat("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  }).format(new Date());
}
if (year) year.textContent = new Date().getFullYear();

// Navigasi mobile
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
if (menuToggle && mainNav) {
  menuToggle.addEventListener("click", () => {
    const open = mainNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.textContent = open ? "×" : "☰";
  });
}

const newsGrid = document.getElementById("newsGrid");
const categoryFilters = document.getElementById("categoryFilters");
const emptyState = document.getElementById("emptyState");
const leadCard = document.querySelector(".lead-card");
let allArticles = [];

function safeImageUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(String(value), window.location.href);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch (_) {
    return "";
  }
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric", month: "long", year: "numeric"
  }).format(date);
}

function getArticleDate(article) {
  return article.published_at || article.created_at || "";
}

function getArticleUrl(article) {
  const slug = String(article.slug || "").trim();

  if (!slug) return "/";

  return "/berita/" + encodeURIComponent(slug);
}

function getSlugFromUrl() {
  const match = window.location.pathname.match(/^\/berita\/([^/]+)\/?$/);

  if (!match) return "";

  try {
    return decodeURIComponent(match[1]);
  } catch (_) {
    return "";
  }
}

// Apps Script menyediakan JSONP callback agar permintaan lintas domain dapat dibaca.
function loadArticles() {
  return new Promise((resolve, reject) => {
    const callbackName = "mrekCallback_" + Date.now() + "_" + Math.floor(Math.random() * 10000);
    const script = document.createElement("script");
    const timeout = window.setTimeout(() => finish(new Error("Waktu koneksi API habis.")), 15000);

    function cleanup() {
      window.clearTimeout(timeout);
      script.remove();
      try { delete window[callbackName]; } catch (_) { window[callbackName] = undefined; }
    }
    function finish(error, data) {
      cleanup();
      if (error) reject(error);
      else resolve(data);
    }

    window[callbackName] = (data) => finish(null, data);
    script.onerror = () => finish(new Error("Tidak dapat menghubungi API Google Apps Script."));
    script.src = API_URL + "?action=articles&limit=100&callback=" + encodeURIComponent(callbackName);
    document.body.appendChild(script);
  });
}

function createTextElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text || "";
  return element;
}


function openArticle(article, updateUrl = true) {
  const articleUrl = getArticleUrl(article);

  if (updateUrl && articleUrl !== "/") {
    if (window.location.pathname !== articleUrl) {
      history.pushState({}, "", articleUrl);
    }
  }

  let dialog = document.getElementById("articleDialog");

  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "articleDialog";
    dialog.style.cssText =
      "width:min(760px,calc(100% - 28px));max-height:85vh;overflow:auto;border:0;border-radius:8px;padding:28px;color:#172334;box-shadow:0 20px 70px #0005";
    document.body.appendChild(dialog);
  }

  dialog.replaceChildren();

  const close = createTextElement("button", "article-dialog-close", "Tutup ×");
  close.type = "button";
  close.style.cssText =
    "float:right;border:0;background:#142d50;color:#fff;padding:8px 12px;border-radius:4px;cursor:pointer";
  close.addEventListener("click", () => {
  history.pushState({}, "", "/");
  dialog.close();
});
  dialog.appendChild(close);

  const category = createTextElement(
    "div", "eyebrow", article.kategori || "BERITA"
  );

  const title = createTextElement(
    "h2", "", article.judul || "Tanpa judul"
  );
  title.style.cssText =
    "font-family:'Playfair Display',serif;color:#142d50;line-height:1.25;margin:16px 0 8px";

  const metaText = [
    article.penulis,
    formatDate(getArticleDate(article))
  ].filter(Boolean).join(" • ");

  const meta = createTextElement("p", "news-meta", metaText);

  dialog.append(category, title, meta);

  const imageUrl = safeImageUrl(article.gambar_url);

  if (imageUrl) {
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = article.judul || "Foto berita";
    image.loading = "lazy";
    image.style.cssText =
      "width:100%;height:auto;max-height:360px;object-fit:cover;margin:12px 0;border-radius:5px";
    dialog.appendChild(image);
  }

  const body = document.createElement("div");
  body.className = "article-full-text";
  body.style.cssText = "line-height:1.8;margin-top:18px;overflow-wrap:anywhere";

  const content = article.isi || article.ringkasan ||
    "Isi berita belum tersedia.";

  const template = document.createElement("template");
  template.innerHTML = content;

  // Hanya izinkan elemen HTML yang diperlukan untuk artikel.
  const allowedTags = [
    "P", "BR", "H2", "H3", "STRONG", "B", "EM", "I",
    "U", "UL", "OL", "LI", "BLOCKQUOTE", "IMG", "A"
  ];

  function cleanNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent);
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return document.createDocumentFragment();
    }

    const tag = node.tagName;

    if (!allowedTags.includes(tag)) {
      const fragment = document.createDocumentFragment();
      [...node.childNodes].forEach(child => {
        fragment.appendChild(cleanNode(child));
      });
      return fragment;
    }

    const element = document.createElement(tag.toLowerCase());

    if (tag === "IMG") {
      const src = safeImageUrl(node.getAttribute("src"));
      if (!src) return document.createDocumentFragment();

      element.src = src;
      element.alt = node.getAttribute("alt") || "Gambar artikel";
      element.loading = "lazy";
      element.style.cssText =
        "display:block;width:100%;height:auto;max-height:500px;object-fit:contain;margin:20px auto;border-radius:6px";

      return element;
    }

    if (tag === "A") {
      const href = node.getAttribute("href") || "";
      try {
        const url = new URL(href, window.location.href);
        if (["http:", "https:"].includes(url.protocol)) {
          element.href = url.href;
          element.target = "_blank";
          element.rel = "noopener noreferrer";
        }
      } catch (_) {}
    }

    [...node.childNodes].forEach(child => {
      element.appendChild(cleanNode(child));
    });

    return element;
  }

  [...template.content.childNodes].forEach(node => {
    body.appendChild(cleanNode(node));
  });

  dialog.appendChild(body);

  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "open");
  }
}

function createNewsCard(article) {
  const card = document.createElement("article");
  card.className = "news-card";

  const imageLink = document.createElement("a");
  imageLink.className = "news-image";
  imageLink.href = getArticleUrl(article);
  imageLink.setAttribute("aria-label", "Baca " + (article.judul || "berita"));
  imageLink.addEventListener("click", (event) => {
    event.preventDefault();
    openArticle(article);
  });

  const image = document.createElement("img");
  const imageUrl = safeImageUrl(article.gambar_url);
  if (imageUrl) image.src = imageUrl;
  else image.src = "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=800&q=80";
  image.alt = article.judul || "Foto berita";
  image.loading = "lazy";
  imageLink.appendChild(image);
  imageLink.appendChild(createTextElement("span", "image-label", article.kategori || "BERITA"));

  const body = document.createElement("div");
  body.className = "news-body";
  const metaText = [article.penulis || "RUANG EDU KREASI", formatDate(getArticleDate(article))].filter(Boolean).join(" • ");
  body.appendChild(createTextElement("span", "news-meta", metaText));

  const heading = document.createElement("h3");
  const titleLink = createTextElement("a", "", article.judul || "Tanpa judul");
  titleLink.href =  getArticleUrl(article);
  titleLink.addEventListener("click", (event) => {
    event.preventDefault();
    openArticle(article);
  });
  heading.appendChild(titleLink);
  body.appendChild(heading);
  body.appendChild(createTextElement("p", "", article.ringkasan || "Baca informasi selengkapnya dari Media Ruang Edu Kreasi."));

  const readMore = document.createElement("a");
  readMore.className = "read-more";
  readMore.href =  getArticleUrl(article);
  readMore.append("Baca selengkapnya ");
  readMore.appendChild(createTextElement("span", "", "→"));
  readMore.addEventListener("click", (event) => {
    event.preventDefault();
    openArticle(article);
  });

  body.appendChild(readMore);
  card.append(imageLink, body);
  return card;
}

function renderFilters(articles) {
  if (!categoryFilters) return;
  const categories = [...new Set(articles.map(item => String(item.kategori || "").trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "id"));
  categoryFilters.replaceChildren();

  ["Semua", ...categories].forEach((category, index) => {
    const button = createTextElement("button", "filter-chip" + (index === 0 ? " selected" : ""), category);
    button.type = "button";
    button.dataset.category = category;
    button.addEventListener("click", () => {
      categoryFilters.querySelectorAll(".filter-chip").forEach(item => item.classList.remove("selected"));
      button.classList.add("selected");
      renderNews(category);
    });
    categoryFilters.appendChild(button);
  });
}

function renderNews(category = "Semua") {
  if (!newsGrid) return;
  const filtered = category === "Semua"
    ? allArticles
    : allArticles.filter(item => String(item.kategori || "").toLowerCase() === category.toLowerCase());

  newsGrid.replaceChildren();
  filtered.forEach(article => newsGrid.appendChild(createNewsCard(article)));
  if (emptyState) {
    emptyState.textContent = category === "Semua"
      ? "Belum ada berita yang diterbitkan. Berita akan tampil di sini setelah redaksi menerbitkannya."
      : "Belum ada berita pada kategori " + category + ".";
    emptyState.hidden = filtered.length > 0;
  }
}

function renderLead(article) {
  if (!leadCard || !article) return;
  const image = leadCard.querySelector(".lead-image");
  const pill = leadCard.querySelector(".category-pill");
  const title = leadCard.querySelector(".lead-content h1");
  const summary = leadCard.querySelector(".lead-content p");
  const link = leadCard.querySelector(".lead-content .read-more");

  if (image && safeImageUrl(article.gambar_url)) {
    image.src = safeImageUrl(article.gambar_url);
    image.alt = article.judul || "Berita utama";
  }
  if (pill) pill.textContent = article.kategori || "BERITA UTAMA";
  if (title) title.textContent = article.judul || "Berita utama";
  if (summary) summary.textContent = article.ringkasan || "Baca berita terbaru dari Media Ruang Edu Kreasi.";
  if (link) {
    link.href = getArticleUrl(article);
    link.innerHTML = "Baca Berita <span>→</span>";
    link.addEventListener("click", (event) => {
      event.preventDefault();
      openArticle(article);
    });
  }
}

window.addEventListener("popstate", () => {
  const slug = getSlugFromUrl();
  const dialog = document.getElementById("articleDialog");

  if (!slug) {
    if (dialog && dialog.open) dialog.close();
    return;
  }

  const article = allArticles.find(item =>
    String(item.slug || "") === slug
  );

  if (article) {
    openArticle(article, false);
  }
});

async function initNews() {
  if (!newsGrid) return;
  try {
    const response = await loadArticles();
    if (!response || response.success !== true || !Array.isArray(response.articles)) {
      throw new Error(response && response.message ? response.message : "Format respons API tidak sesuai.");
    }
    allArticles = response.articles;
renderFilters(allArticles);
renderNews("Semua");

if (allArticles.length) {
  renderLead(allArticles[0]);
}

const requestedSlug = getSlugFromUrl();

if (requestedSlug) {
  const requestedArticle = allArticles.find(item =>
  String(item.slug || "").trim() === requestedSlug.trim()
);

  if (requestedArticle) {
    openArticle(requestedArticle, false);
  } else if (emptyState) {
    emptyState.textContent = "Artikel tidak ditemukan atau sudah tidak diterbitkan.";
    emptyState.hidden = false;
  }
}
  } catch (error) {
    console.error("Media Ruang Edu Kreasi API:", error);
    if (emptyState) {
      emptyState.textContent = "Berita belum dapat dimuat. Silakan muat ulang halaman beberapa saat lagi.";
      emptyState.hidden = false;
    }
  }
}

initNews();
