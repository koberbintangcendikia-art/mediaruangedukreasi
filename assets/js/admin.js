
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
let currentArticle = null;

const $ = (id) => document.getElementById(id);

const loginPage = $("loginPage");
const dashboardPage = $("dashboardPage");
const loginForm = $("loginForm");
const loginButton = $("loginButton");
const loginMessage = $("loginMessage");

const ARTICLE_PLACEHOLDER = "<p>Mulai tulis berita di sini...</p>";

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

function setMessage(id, message, isError = false) {
  const element = $(id);
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("error", isError);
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
    if (!result.stats) throw new Error("Data statistik tidak ditemukan.");

    setStat("totalArticles", result.stats.totalArticles);
    setStat("publishedArticles", result.stats.publishedArticles);
    setStat("draftArticles", result.stats.draftArticles);
    setStat("totalUnits", result.stats.totalUnits);

    setMessage("dashboardMessage", "Data dashboard berhasil dimuat.");
  } catch (error) {
    console.error("Statistik dashboard:", error);
    ["totalArticles", "publishedArticles", "draftArticles", "totalUnits"]
      .forEach(id => setStat(id, "—"));
    setMessage("dashboardMessage", error.message, true);
  }
}

/* NAVIGASI */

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

/* EDITOR TIPTAP */

function initEditor() {
  const element = $("articleEditor");
  if (!element || editor) return;

  editor = new Editor({
    element,
    extensions: [
  StarterKit.configure({
    link: false,
    underline: false
  }),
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
    content: ARTICLE_PLACEHOLDER,
    editorProps: {
      attributes: {
        class: "article-editor-content",
        spellcheck: "true"
      }
    }
  });

  document.querySelectorAll("[data-command]").forEach(button => {
    button.addEventListener("click", () => {
      if (!editor) return;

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
              throw new Error("Tautan harus menggunakan HTTP atau HTTPS.");
            }
            editor.chain().focus().extendMarkRange("link").setLink({ href: parsed.href }).run();
          } catch {
            alert("Alamat tautan tidak valid.");
          }
        }
      }
    });
  });
}

/* UPLOAD GAMBAR */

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

function showFeaturedImage(url) {
  const preview = $("featuredImagePreview");
  if (!preview) return;

  preview.replaceChildren();

  if (!url) {
    const note = document.createElement("p");
    note.className = "muted";
    note.textContent = "Pratinjau gambar utama akan muncul di sini.";
    preview.appendChild(note);
    preview.classList.add("hidden");
    return;
  }

  const img = document.createElement("img");
  img.src = url;
  img.alt = "Pratinjau gambar utama";
  img.loading = "lazy";
  preview.appendChild(img);
  preview.classList.remove("hidden");
}

function initImageUploads() {
  const featured = $("featuredImageUpload");
  const inline = $("inlineImageUpload");

  featured?.addEventListener("change", async () => {
    const file = featured.files?.[0];
    if (!file) return;

    try {
      setMessage("articleMessage", "Mengunggah gambar utama...");
      const image = await uploadImage(file);
      $("featuredImageUrl").value = image.url;
      showFeaturedImage(image.url);
      setMessage("articleMessage", "Gambar utama berhasil diunggah.");
    } catch (error) {
      setMessage("articleMessage", error.message, true);
    } finally {
      featured.value = "";
    }
  });

  inline?.addEventListener("change", async () => {
    const file = inline.files?.[0];
    if (!file) return;

    try {
      setMessage("inlineUploadMessage", "Mengunggah gambar...");
      const image = await uploadImage(file);
      editor?.chain().focus().setImage({
        src: image.url,
        alt: file.name
      }).run();
      setMessage("inlineUploadMessage", "Gambar berhasil dimasukkan ke artikel.");
    } catch (error) {
      setMessage("inlineUploadMessage", error.message, true);
    } finally {
      inline.value = "";
    }
  });
}

/* FORM ARTIKEL */

function showArticleList() {
  $("articleEditorSection")?.classList.add("hidden");
  $("articleListSection")?.classList.remove("hidden");
}

function showArticleEditor() {
  $("articleListSection")?.classList.add("hidden");
  $("articleEditorSection")?.classList.remove("hidden");
}

function resetArticleForm() {
  $("articleForm")?.reset();
  $("articleId").value = "";
  $("featuredImageUrl").value = "";
  $("articleStatus").value = "draft";

  editor?.commands.setContent(ARTICLE_PLACEHOLDER);
  showFeaturedImage("");
  setMessage("articleMessage", "");
  setMessage("inlineUploadMessage", "");

  currentArticle = null;

  if ($("editorHeading")) $("editorHeading").textContent = "Tulis Artikel Baru";
  if ($("publishArticleButton")) $("publishArticleButton").textContent = "Terbitkan Artikel";
}

function newArticle() {
  resetArticleForm();
  showArticleEditor();
}

function fieldValue(article, ...keys) {
  for (const key of keys) {
    if (article?.[key] !== undefined && article[key] !== null) {
      return article[key];
    }
  }
  return "";
}

function editArticle(article) {
  if (!article) return;

  currentArticle = article;

  $("articleId").value = fieldValue(article, "id");
  $("articleTitle").value = fieldValue(article, "judul", "title");
  $("articleSummary").value = fieldValue(article, "ringkasan", "summary");
  $("articleCategory").value = fieldValue(article, "kategori", "category");
  $("articleSubcategory").value = fieldValue(article, "subkategori", "subcategory");
  $("articleAuthor").value = fieldValue(article, "penulis", "author");
  $("articleUnit").value = fieldValue(article, "unit_id", "unit", "nama_unit");
  $("articleTags").value = fieldValue(article, "tag", "tags");
  $("featuredImageUrl").value = fieldValue(article, "gambar_url", "imageUrl");
  $("articleStatus").value = fieldValue(article, "status") === "terbit" ? "terbit" : "draft";

  editor?.commands.setContent(
    fieldValue(article, "isi", "content") || ARTICLE_PLACEHOLDER
  );

  showFeaturedImage($("featuredImageUrl").value);

  if ($("editorHeading")) $("editorHeading").textContent = "Edit Artikel";
  if ($("publishArticleButton")) {
    $("publishArticleButton").textContent =
      $("articleStatus").value === "terbit" ? "Simpan Perubahan" : "Terbitkan Artikel";
  }

  setMessage("articleMessage", "");
  showArticleEditor();
}

/* DAFTAR ARTIKEL */

function normalizeArticleList(result) {
  if (Array.isArray(result.articles)) return result.articles;
  if (Array.isArray(result.data)) return result.data;
  return [];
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

    articles = normalizeArticleList(result);
    populateCategoryFilter();
    renderArticles();
  } catch (error) {
    console.error("Daftar artikel:", error);
    container.textContent = `Gagal memuat artikel: ${error.message}`;
  }
}

function populateCategoryFilter() {
  const select = $("articleCategoryFilter");
  if (!select) return;

  const selected = select.value;
  const categories = [...new Set(
    articles.map(article => String(fieldValue(article, "kategori", "category")).trim())
      .filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, "id"));

  select.replaceChildren();

  const allOption = document.createElement("option");
  allOption.value = "";
  allOption.textContent = "Semua Kategori";
  select.appendChild(allOption);

  categories.forEach(category => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    select.appendChild(option);
  });

  select.value = categories.includes(selected) ? selected : "";
}

function createActionButton(label, action, id, className = "secondary-button") {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.dataset.articleAction = action;
  button.dataset.articleId = id;
  button.className = className;
  return button;
}

function renderArticles() {
  const container = $("articleList");
  if (!container) return;

  const keyword = ($("articleSearch")?.value || "").trim().toLowerCase();
  const status = $("articleStatusFilter")?.value || "";
  const category = $("articleCategoryFilter")?.value || "";

  const filtered = articles.filter(article => {
    const title = String(fieldValue(article, "judul", "title")).toLowerCase();
    const articleStatus = String(fieldValue(article, "status"));
    const articleCategory = String(fieldValue(article, "kategori", "category"));

    return (!keyword || title.includes(keyword)) &&
      (!status || articleStatus === status) &&
      (!category || articleCategory === category);
  });

  container.replaceChildren();

  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = articles.length
      ? "Tidak ada artikel yang sesuai dengan pencarian atau filter."
      : "Belum ada artikel. Klik “Tulis Artikel Baru” untuk membuat artikel pertama.";
    container.appendChild(empty);
    return;
  }

  filtered.forEach(article => {
    const id = String(fieldValue(article, "id"));
    const title = String(fieldValue(article, "judul", "title") || "Tanpa judul");
    const categoryName = String(fieldValue(article, "kategori", "category") || "Tanpa kategori");
    const author = String(fieldValue(article, "penulis", "author") || "Belum diisi");
    const articleStatus = String(fieldValue(article, "status"));
    const date = fieldValue(article, "updated_at", "created_at");

    const card = document.createElement("article");
    card.className = "article-item";

    const heading = document.createElement("h3");
    heading.textContent = title;

    const info = document.createElement("p");
    info.className = "muted";
    info.textContent = `${categoryName} · ${author}${date ? ` · ${date}` : ""}`;

    const badge = document.createElement("span");
    badge.className = "article-status";
    badge.textContent = articleStatus === "terbit" ? "Terbit" : "Draft";

    const actions = document.createElement("div");
    actions.className = "article-actions";
    actions.append(
      createActionButton("Edit", "edit", id),
      articleStatus === "terbit"
        ? createActionButton("Jadikan Draft", "unpublish", id)
        : createActionButton("Terbitkan", "publish", id),
      createActionButton("Hapus", "delete", id, "secondary-button")
    );

    card.append(heading, info, badge, actions);
    container.appendChild(card);
  });
}

function getArticleById(id) {
  return articles.find(article => String(fieldValue(article, "id")) === String(id));
}

/* SIMPAN, TERBITKAN, HAPUS */

function collectArticle(status) {
  const title = $("articleTitle").value.trim();
  const content = editor?.getHTML() || "";

  if (!title) throw new Error("Judul berita wajib diisi.");
  if (!editor || editor.isEmpty) throw new Error("Isi berita wajib diisi.");

  return {
    id: $("articleId").value.trim(),
    judul: title,
    slug: currentArticle ? fieldValue(currentArticle, "slug") : "",
    ringkasan: $("articleSummary").value.trim(),
    isi: content,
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
  const token = getToken();
  if (!token) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  const article = collectArticle(status);

  const result = await request({
    action: "saveArticle",
    token,
    ...article,
    article
  });

  return result;
}

async function handleArticleSubmit(status) {
  const submitButton = $("publishArticleButton");
  const draftButton = $("saveDraftButton");

  try {
    submitButton.disabled = true;
    draftButton.disabled = true;

    setMessage(
      "articleMessage",
      status === "terbit" ? "Menerbitkan artikel..." : "Menyimpan draft..."
    );

    await saveArticle(status);

    setMessage(
      "articleMessage",
      status === "terbit"
        ? "Artikel berhasil diterbitkan."
        : "Draft artikel berhasil disimpan."
    );

    await loadArticles();
    await loadStats();

    setTimeout(showArticleList, 700);
  } catch (error) {
    console.error("Simpan artikel:", error);
    setMessage("articleMessage", error.message, true);
  } finally {
    submitButton.disabled = false;
    draftButton.disabled = false;
  }
}

async function changeArticleStatus(id, action, confirmation) {
  const article = getArticleById(id);
  if (!article) {
    alert("Artikel tidak ditemukan. Muat ulang daftar artikel.");
    return;
  }

  if (!confirm(confirmation)) return;

  try {
    const result = await request({
      action,
      token: getToken(),
      id,
      articleId: id
    });

    if (!result.success) {
      throw new Error(result.message || "Perubahan status gagal.");
    }

    await loadArticles();
    await loadStats();
    alert(result.message || "Status artikel berhasil diperbarui.");
  } catch (error) {
    console.error("Perubahan status artikel:", error);
    alert(`Tidak berhasil: ${error.message}`);
  }
}

async function deleteArticle(id) {
  const article = getArticleById(id);
  if (!article) {
    alert("Artikel tidak ditemukan. Muat ulang daftar artikel.");
    return;
  }

  const title = fieldValue(article, "judul", "title") || "artikel ini";

  if (!confirm(`Yakin ingin menghapus "${title}"?\n\nPenghapusan ini bersifat permanen.`)) {
    return;
  }

  try {
    const result = await request({
      action: "deleteArticle",
      token: getToken(),
      id,
      articleId: id
    });

    if (!result.success) {
      throw new Error(result.message || "Artikel gagal dihapus.");
    }

    await loadArticles();
    await loadStats();
    alert(result.message || "Artikel berhasil dihapus.");
  } catch (error) {
    console.error("Hapus artikel:", error);
    alert(`Tidak berhasil menghapus artikel: ${error.message}`);
  }
}

function initArticleForm() {
  $("newArticleButton")?.addEventListener("click", newArticle);

  $("dashboardNewArticle")?.addEventListener("click", () => {
    document.querySelector('[data-page="artikel"]')?.click();
    newArticle();
  });

  $("closeEditorButton")?.addEventListener("click", showArticleList);

  document.querySelectorAll("[data-back-to-articles]").forEach(button => {
    button.addEventListener("click", showArticleList);
  });

  $("articleForm")?.addEventListener("submit", event => {
    event.preventDefault();
    handleArticleSubmit("terbit");
  });

  $("saveDraftButton")?.addEventListener("click", () => {
    handleArticleSubmit("draft");
  });

  $("articleStatus")?.addEventListener("change", event => {
    if ($("publishArticleButton")) {
      $("publishArticleButton").textContent =
        event.target.value === "terbit" ? "Terbitkan Artikel" : "Simpan Perubahan";
    }
  });

  $("articleSearch")?.addEventListener("input", renderArticles);
  $("articleStatusFilter")?.addEventListener("change", renderArticles);
  $("articleCategoryFilter")?.addEventListener("change", renderArticles);

  $("articleList")?.addEventListener("click", event => {
    const button = event.target.closest("[data-article-action]");
    if (!button) return;

    const { articleAction, articleId } = button.dataset;

    if (articleAction === "edit") {
      editArticle(getArticleById(articleId));
    } else if (articleAction === "publish") {
      changeArticleStatus(
        articleId,
        "publishArticle",
        "Terbitkan artikel ini sekarang?"
      );
    } else if (articleAction === "unpublish") {
      changeArticleStatus(
        articleId,
        "unpublishArticle",
        "Ubah artikel ini menjadi draft? Artikel tidak akan tampil di website publik."
      );
    } else if (articleAction === "delete") {
      deleteArticle(articleId);
    }
  });
}

/* INISIALISASI DASHBOARD */

function initializeDashboard() {
  if (dashboardInitialized) return;

  dashboardInitialized = true;

  initNavigation();
  initEditor();
  initImageUploads();
  initArticleForm();
  loadStats();
}

/* LOGIN DAN VERIFIKASI SESI */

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
    showLogin("Tidak dapat memverifikasi sesi. Silakan coba login kembali.");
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

    const result = await request({
      action: "login",
      email,
      password
    });

    if (!result.success || !result.token) {
      throw new Error(result.message || "Login gagal.");
    }

    sessionStorage.setItem(TOKEN_KEY, result.token);
    $("password").value = "";

    showDashboard(result.email);
    initializeDashboard();
  } catch (error) {
    if (loginMessage) loginMessage.textContent = error.message || "Terjadi kesalahan.";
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
