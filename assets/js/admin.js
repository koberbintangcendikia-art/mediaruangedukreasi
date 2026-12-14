
import { Editor } from "https://cdn.jsdelivr.net/npm/@tiptap/core@3.31.3/+esm";
import StarterKit from "https://cdn.jsdelivr.net/npm/@tiptap/starter-kit@3.31.3/+esm";
import Image from "https://cdn.jsdelivr.net/npm/@tiptap/extension-image@3.31.3/+esm";
import Underline from "https://cdn.jsdelivr.net/npm/@tiptap/extension-underline@3.31.3/+esm";
import Link from "https://cdn.jsdelivr.net/npm/@tiptap/extension-link@3.31.3/+esm";

const AUTH_ENDPOINT = "/.netlify/functions/admin-auth";
const TOKEN_KEY = "mre_admin_session";

let editor = null;
let dashboardInitialized = false;
let articles = [];
let editorMode = "draft";

const $ = id => document.getElementById(id);

const loginPage = $("loginPage");
const dashboardPage = $("dashboardPage");
const loginForm = $("loginForm");
const loginButton = $("loginButton");
const loginMessage = $("loginMessage");

async function request(data) {
  const response = await fetch(AUTH_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    cache: "no-store"
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Respons server bukan JSON yang valid.");
  }

  if (!response.ok) {
    throw new Error(result.message || result.error || `Permintaan gagal (${response.status}).`);
  }

  if (result.success === false) {
    throw new Error(result.message || result.error || "Permintaan tidak berhasil.");
  }

  return result;
}

function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

function showLogin(message = "") {
  dashboardPage?.classList.add("hidden");
  loginPage?.classList.remove("hidden");
  if (loginMessage) loginMessage.textContent = message;
}

function showDashboard(email) {
  loginPage?.classList.add("hidden");
  dashboardPage?.classList.remove("hidden");
  if ($("adminEmail")) $("adminEmail").textContent = email || "Admin";
}

function setStat(id, value) {
  if ($(id)) $(id).textContent = value ?? 0;
}

async function loadStats() {
  const token = getToken();
  if (!token) return;

  ["totalArticles", "publishedArticles", "draftArticles", "totalUnits"]
    .forEach(id => setStat(id, "..."));

  try {
    const result = await request({ action: "dashboard", token });
    if (!result.stats) throw new Error("Data statistik tidak tersedia.");

    setStat("totalArticles", result.stats.totalArticles);
    setStat("publishedArticles", result.stats.publishedArticles);
    setStat("draftArticles", result.stats.draftArticles);
    setStat("totalUnits", result.stats.totalUnits);
  } catch (error) {
    console.error("Statistik dashboard:", error);
    ["totalArticles", "publishedArticles", "draftArticles", "totalUnits"]
      .forEach(id => setStat(id, "—"));

    if ($("dashboardMessage")) {
      $("dashboardMessage").textContent = error.message;
    }
  }
}

function initNavigation() {
  const nav = $("adminNavigation");
  if (!nav) return;

  const links = [...nav.querySelectorAll("[data-page]")];
  const pages = [...document.querySelectorAll(".admin-page")];
  const title = $("pageTitle");

  function openPage(name) {
    const target = $(`page-${name}`);
    if (!target) return;

    pages.forEach(page => page.classList.toggle("hidden", page !== target));
    links.forEach(link => link.classList.toggle("active", link.dataset.page === name));

    const active = links.find(link => link.dataset.page === name);
    if (title && active) title.textContent = active.textContent.trim();

    if (name === "dashboard") loadStats();
    if (name === "artikel") loadArticles();
  }

  links.forEach(link => {
    link.addEventListener("click", event => {
      event.preventDefault();
      const name = link.dataset.page;
      openPage(name);
      history.replaceState(null, "", `#${name}`);
    });
  });

  const hash = location.hash.slice(1);
  openPage(links.some(link => link.dataset.page === hash) ? hash : "dashboard");
}

function initEditor() {
  const element = $("articleEditor");
  if (!element || editor) return;

  editor = new Editor({
    element,
    extensions: [
      StarterKit,
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true
      }),
      Image.configure({
        inline: false,
        allowBase64: false
      })
    ],
    content: "<p>Mulai tulis berita di sini...</p>",
    editorProps: {
      attributes: {
        class: "article-editor-content",
        spellcheck: "true"
      }
    }
  });

  const toolbar = $("editorToolbar");
  toolbar?.addEventListener("click", event => {
    const button = event.target.closest("[data-command]");
    if (!button || !editor) return;

    const command = button.dataset.command;
    const chain = editor.chain().focus();

    const commands = {
      bold: () => chain.toggleBold().run(),
      italic: () => chain.toggleItalic().run(),
      underline: () => chain.toggleUnderline().run(),
      h2: () => chain.toggleHeading({ level: 2 }).run(),
      h3: () => chain.toggleHeading({ level: 3 }).run(),
      bulletList: () => chain.toggleBulletList().run(),
      orderedList: () => chain.toggleOrderedList().run(),
      blockquote: () => chain.toggleBlockquote().run(),
      undo: () => chain.undo().run(),
      redo: () => chain.redo().run()
    };

    if (commands[command]) commands[command]();

    if (command === "link") {
      const url = prompt("Masukkan alamat tautan:");
      if (url) {
        try {
          const parsed = new URL(url);
          if (!["http:", "https:"].includes(parsed.protocol)) {
            throw new Error("Alamat tautan harus menggunakan HTTP atau HTTPS.");
          }
          editor.chain().focus().extendMarkRange("link")
            .setLink({ href: parsed.href }).run();
        } catch (error) {
          alert(error.message || "Alamat tautan tidak valid.");
        }
      }
    }
  });
}

async function uploadImage(file) {
  if (!file) throw new Error("Pilih gambar terlebih dahulu.");

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Format gambar harus JPG, PNG, atau WebP.");
  }

  if (file.size > 3 * 1024 * 1024) {
    throw new Error("Ukuran gambar maksimal 3 MB.");
  }

  const imageData = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Gagal membaca gambar."));
    reader.readAsDataURL(file);
  });

  const result = await request({
    action: "uploadImage",
    token: getToken(),
    mimeType: file.type,
    imageData
  });

  if (!result.image?.url) {
    throw new Error(result.message || "Upload gambar gagal.");
  }

  return result.image;
}

function initImageUploads() {
  const featured = $("featuredImageUpload");
  const inline = $("inlineImageUpload");

  featured?.addEventListener("change", async () => {
    const file = featured.files?.[0];
    if (!file) return;

    const message = $("articleMessage");

    try {
      if (message) message.textContent = "Mengunggah gambar utama...";

      const image = await uploadImage(file);
      $("featuredImageUrl").value = image.url;

      const preview = $("featuredImagePreview");
      if (preview) {
        const img = document.createElement("img");
        img.src = image.url;
        img.alt = "Pratinjau gambar utama";
        preview.replaceChildren(img);
        preview.classList.remove("hidden");
      }

      if (message) message.textContent = "Gambar utama berhasil diunggah.";
    } catch (error) {
      if (message) message.textContent = error.message;
    } finally {
      featured.value = "";
    }
  });

  inline?.addEventListener("change", async () => {
    const file = inline.files?.[0];
    if (!file) return;

    const message = $("inlineUploadMessage");

    try {
      if (message) message.textContent = "Mengunggah gambar...";

      const image = await uploadImage(file);
      editor?.chain().focus().setImage({
        src: image.url,
        alt: file.name
      }).run();

      if (message) message.textContent = "Gambar berhasil dimasukkan ke artikel.";
    } catch (error) {
      if (message) message.textContent = error.message;
    } finally {
      inline.value = "";
    }
  });
}

function normalizeStatus(status) {
  return status === "published" ? "terbit" : status;
}

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(date);
}

function makeElement(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
}

async function loadArticles() {
  const container = $("articleList");
  if (!container) return;

  container.textContent = "Memuat daftar artikel...";

  try {
    const result = await request({
      action: "listArticles",
      token: getToken()
    });

    articles = Array.isArray(result.articles) ? result.articles : [];
    updateCategoryFilter();
    renderArticles();
  } catch (error) {
    console.error("Daftar artikel:", error);
    container.textContent = "Gagal memuat artikel: " + error.message;
  }
}

function updateCategoryFilter() {
  const select = $("articleCategoryFilter");
  if (!select) return;

  const current = select.value;
  const categories = [...new Set(
    articles.map(article => String(article.kategori || "").trim()).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, "id"));

  select.replaceChildren(new Option("Semua Kategori", ""));

  categories.forEach(category => {
    select.add(new Option(category, category));
  });

  select.value = categories.includes(current) ? current : "";
}

function renderArticles() {
  const container = $("articleList");
  if (!container) return;

  const keyword = ($("articleSearch")?.value || "").toLowerCase().trim();
  const statusFilter = normalizeStatus($("articleStatusFilter")?.value || "");
  const categoryFilter = $("articleCategoryFilter")?.value || "";

  const filtered = articles.filter(article => {
    const title = String(article.judul || "").toLowerCase();
    const matchesTitle = title.includes(keyword);
    const matchesStatus = !statusFilter ||
      normalizeStatus(article.status) === statusFilter;
    const matchesCategory = !categoryFilter ||
      article.kategori === categoryFilter;

    return matchesTitle && matchesStatus && matchesCategory;
  });

  container.replaceChildren();

  if (!filtered.length) {
    container.appendChild(makeElement("p", "muted", "Belum ada artikel yang sesuai."));
    return;
  }

  filtered.forEach(article => {
    const card = makeElement("div", "article-row");
    const info = makeElement("div", "article-row-info");

    info.appendChild(makeElement("h3", "", article.judul || "Tanpa judul"));
    info.appendChild(makeElement(
      "p",
      "muted",
      `${article.kategori || "Tanpa kategori"} · ${article.penulis || "Penulis belum diisi"}`
    ));

    const status = normalizeStatus(article.status);
    info.appendChild(makeElement(
      "span",
      status === "terbit" ? "article-status published" : "article-status draft",
      status === "terbit" ? "Terbit" : "Draft"
    ));

    const actions = makeElement("div", "article-row-actions");

    const editButton = makeElement("button", "secondary-button", "Edit");
    editButton.type = "button";
    editButton.dataset.articleAction = "edit";
    editButton.dataset.id = article.id;

    const statusButton = makeElement(
      "button",
      "secondary-button",
      status === "terbit" ? "Batalkan Terbit" : "Terbitkan"
    );
    statusButton.type = "button";
    statusButton.dataset.articleAction = status === "terbit" ? "unpublish" : "publish";
    statusButton.dataset.id = article.id;

    const deleteButton = makeElement("button", "secondary-button", "Hapus");
    deleteButton.type = "button";
    deleteButton.dataset.articleAction = "delete";
    deleteButton.dataset.id = article.id;

    actions.append(editButton, statusButton, deleteButton);
    card.append(info, actions);
    container.appendChild(card);
  });
}

function resetArticleForm() {
  $("articleForm")?.reset();
  $("articleId").value = "";
  $("featuredImageUrl").value = "";

  editor?.commands.setContent("<p>Mulai tulis berita di sini...</p>");

  const preview = $("featuredImagePreview");
  if (preview) {
    preview.replaceChildren(
      makeElement("p", "muted", "Pratinjau gambar utama akan muncul di sini.")
    );
    preview.classList.add("hidden");
  }

  if ($("articleMessage")) $("articleMessage").textContent = "";
}

function openArticleEditor(article = null) {
  $("articleListSection")?.classList.add("hidden");
  $("articleEditorSection")?.classList.remove("hidden");

  resetArticleForm();

  if (!article) {
    if ($("editorHeading")) $("editorHeading").textContent = "Tulis Artikel Baru";
    if ($("articleStatus")) $("articleStatus").value = "draft";
    editorMode = "draft";
    return;
  }

  $("articleId").value = article.id || "";
  $("articleTitle").value = article.judul || "";
  $("articleSummary").value = article.ringkasan || "";
  $("articleCategory").value = article.kategori || "";
  $("articleSubcategory").value = article.subkategori || "";
  $("articleAuthor").value = article.penulis || "";
  $("articleUnit").value = article.unit_id || "";
  $("articleTags").value = article.tag || "";
  $("featuredImageUrl").value = article.gambar_url || "";
  $("articleStatus").value = normalizeStatus(article.status) || "draft";

  editor?.commands.setContent(article.isi || "<p></p>");

  if (article.gambar_url) {
    const preview = $("featuredImagePreview");
    const img = document.createElement("img");
    img.src = article.gambar_url;
    img.alt = "Gambar utama";
    preview?.replaceChildren(img);
    preview?.classList.remove("hidden");
  }

  if ($("editorHeading")) $("editorHeading").textContent = "Edit Artikel";
  if ($("articleMessage")) $("articleMessage").textContent = "Artikel siap diedit.";
}

function closeArticleEditor() {
  $("articleEditorSection")?.classList.add("hidden");
  $("articleListSection")?.classList.remove("hidden");
}

function collectArticle(status) {
  return {
    id: $("articleId").value.trim(),
    judul: $("articleTitle").value.trim(),
    ringkasan: $("articleSummary").value.trim(),
    isi: editor?.getHTML() || "",
    kategori: $("articleCategory").value,
    subkategori: $("articleSubcategory").value.trim(),
    unit_id: $("articleUnit").value.trim(),
    tag: $("articleTags").value.trim(),
    gambar_url: $("featuredImageUrl").value.trim(),
    penulis: $("articleAuthor").value.trim(),
    status
  };
}

async function saveArticle(status) {
  const message = $("articleMessage");
  const article = collectArticle(status);

  if (!article.judul) {
    throw new Error("Judul berita wajib diisi.");
  }

  if (!article.kategori) {
    throw new Error("Silakan pilih kategori berita.");
  }

  if (!article.isi || article.isi.replace(/<[^>]*>/g, "").trim().length === 0) {
    throw new Error("Isi berita wajib diisi.");
  }

  if (message) message.textContent = "Menyimpan artikel...";

  const result = await request({
    action: "saveArticle",
    token: getToken(),
    article
  });

  const saved = result.article || {};
  const savedId = saved.id || article.id;

  if (!savedId) {
    throw new Error("Artikel tersimpan, tetapi ID artikel tidak diterima server.");
  }

  $("articleId").value = savedId;
  return savedId;
}

async function handleArticleSubmit(event) {
  event.preventDefault();

  const button = $("publishArticleButton");
  if (button) button.disabled = true;

  try {
    const id = await saveArticle("draft");

    await request({
      action: "publishArticle",
      token: getToken(),
      id
    });

    if ($("articleMessage")) {
      $("articleMessage").textContent = "Artikel berhasil diterbitkan.";
    }

    await afterArticleChange();
    closeArticleEditor();
  } catch (error) {
    if ($("articleMessage")) $("articleMessage").textContent = error.message;
  } finally {
    if (button) button.disabled = false;
  }
}

async function handleSaveDraft() {
  const button = $("saveDraftButton");
  if (button) button.disabled = true;

  try {
    await saveArticle("draft");

    if ($("articleMessage")) {
      $("articleMessage").textContent = "Draft artikel berhasil disimpan.";
    }

    await afterArticleChange();
    closeArticleEditor();
  } catch (error) {
    if ($("articleMessage")) $("articleMessage").textContent = error.message;
  } finally {
    if (button) button.disabled = false;
  }
}

async function afterArticleChange() {
  await Promise.all([loadArticles(), loadStats()]);
}

async function handleArticleAction(action, id) {
  const article = articles.find(item => String(item.id) === String(id));
  if (!article) {
    alert("Artikel tidak ditemukan. Silakan muat ulang daftar artikel.");
    return;
  }

  if (action === "edit") {
    openArticleEditor(article);
    return;
  }

  if (action === "delete") {
    const confirmed = confirm(
      `Hapus artikel "${article.judul}"?\n\nPenghapusan ini bersifat permanen.`
    );
    if (!confirmed) return;

    try {
      await request({ action: "deleteArticle", token: getToken(), id });
      await afterArticleChange();
      alert("Artikel berhasil dihapus.");
    } catch (error) {
      alert("Gagal menghapus artikel: " + error.message);
    }
    return;
  }

  if (action === "publish" || action === "unpublish") {
    const isPublish = action === "publish";
    const confirmed = confirm(
      isPublish
        ? `Terbitkan artikel "${article.judul}"?`
        : `Batalkan penerbitan artikel "${article.judul}"?`
    );

    if (!confirmed) return;

    try {
      await request({
        action: isPublish ? "publishArticle" : "unpublishArticle",
        token: getToken(),
        id
      });

      await afterArticleChange();
      alert(isPublish ? "Artikel berhasil diterbitkan." : "Artikel kembali menjadi draft.");
    } catch (error) {
      alert("Aksi gagal: " + error.message);
    }
  }
}

function initArticleForm() {
  $("newArticleButton")?.addEventListener("click", () => openArticleEditor());

  $("dashboardNewArticle")?.addEventListener("click", () => {
    document.querySelector('[data-page="artikel"]')?.click();
    openArticleEditor();
  });

  $("closeEditorButton")?.addEventListener("click", closeArticleEditor);

  document.querySelectorAll("[data-back-to-articles]").forEach(button => {
    button.addEventListener("click", closeArticleEditor);
  });

  $("articleForm")?.addEventListener("submit", handleArticleSubmit);
  $("saveDraftButton")?.addEventListener("click", handleSaveDraft);

  $("articleSearch")?.addEventListener("input", renderArticles);
  $("articleStatusFilter")?.addEventListener("change", renderArticles);
  $("articleCategoryFilter")?.addEventListener("change", renderArticles);

  $("articleList")?.addEventListener("click", event => {
    const button = event.target.closest("[data-article-action]");
    if (!button) return;

    handleArticleAction(button.dataset.articleAction, button.dataset.id);
  });
}

function initializeDashboard() {
  if (dashboardInitialized) return;

  dashboardInitialized = true;

  initNavigation();
  initEditor();
  initImageUploads();
  initArticleForm();
  loadStats();
}

async function verifySession() {
  const token = getToken();

  if (!token) {
    showLogin();
    return;
  }

  try {
    const result = await request({ action: "verify", token });

    if (!result.success) {
      sessionStorage.removeItem(TOKEN_KEY);
      showLogin("Sesi berakhir. Silakan login kembali.");
      return;
    }

    showDashboard(result.email);
    initializeDashboard();
  } catch (error) {
    console.error("Verifikasi sesi:", error);
    sessionStorage.removeItem(TOKEN_KEY);
    showLogin("Tidak dapat memverifikasi sesi. Silakan login kembali.");
  }
}

loginForm?.addEventListener("submit", async event => {
  event.preventDefault();

  loginButton.disabled = true;
  loginButton.textContent = "Memeriksa...";
  if (loginMessage) loginMessage.textContent = "";

  try {
    const email = $("email").value.trim();
    const password = $("password").value;

    const result = await request({ action: "login", email, password });

    if (!result.success || !result.token) {
      throw new Error(result.message || "Login gagal.");
    }

    sessionStorage.setItem(TOKEN_KEY, result.token);
    $("password").value = "";

    showDashboard(result.email);
    initializeDashboard();
  } catch (error) {
    if (loginMessage) loginMessage.textContent = error.message;
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Masuk ke Dashboard";
  }
});

$("logoutButton")?.addEventListener("click", async () => {
  const token = getToken();

  try {
    if (token) await request({ action: "logout", token });
  } catch (error) {
    console.warn("Logout server gagal:", error);
  } finally {
    sessionStorage.removeItem(TOKEN_KEY);
    showLogin("Kamu sudah keluar dari dashboard.");
  }
});

console.info("Media Ruang Edu Kreasi Admin siap.");
verifySession();
