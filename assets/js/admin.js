import { Editor } from "https://cdn.jsdelivr.net/npm/@tiptap/core@3.31.3/+esm";
import StarterKit from "https://cdn.jsdelivr.net/npm/@tiptap/starter-kit@3.31.3/+esm";
import Image from "https://cdn.jsdelivr.net/npm/@tiptap/extension-image@3.31.3/+esm";
import Underline from "https://cdn.jsdelivr.net/npm/@tiptap/extension-underline@3.31.3/+esm";
import Link from "https://cdn.jsdelivr.net/npm/@tiptap/extension-link@3.31.3/+esm";

const AUTH_ENDPOINT = "/.netlify/functions/admin-auth";
const TOKEN_KEY = "mre_admin_session";
let editor = null;
let dashboardInitialized = false;

const $ = (id) => document.getElementById(id);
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
  try { result = await response.json(); }
  catch { throw new Error("Respons server bukan JSON yang valid."); }
  if (!response.ok) throw new Error(result.message || `Permintaan gagal (${response.status}).`);
  return result;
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
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) return;
  ["totalArticles", "publishedArticles", "draftArticles", "totalUnits"].forEach(id => setStat(id, "..."));
  try {
    const result = await request({ action: "dashboard", token });
    if (!result.success || !result.stats) throw new Error(result.message || "Statistik gagal dimuat.");
    setStat("totalArticles", result.stats.totalArticles);
    setStat("publishedArticles", result.stats.publishedArticles);
    setStat("draftArticles", result.stats.draftArticles);
    setStat("totalUnits", result.stats.totalUnits);
  } catch (error) {
    console.error("Statistik dashboard:", error);
    ["totalArticles", "publishedArticles", "draftArticles", "totalUnits"].forEach(id => setStat(id, "—"));
    if ($("dashboardMessage")) $("dashboardMessage").textContent = error.message;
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
  }

  links.forEach(link => link.addEventListener("click", event => {
    event.preventDefault();
    const name = link.dataset.page;
    openPage(name);
    history.replaceState(null, "", `#${name}`);
  }));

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
      Link.configure({ openOnClick: false, autolink: true, linkOnPaste: true }),
      Image.configure({ inline: false, allowBase64: false })
    ],
    content: "<p>Mulai tulis berita di sini...</p>",
    editorProps: { attributes: { class: "article-editor-content", spellcheck: "true" } }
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
        if (url) editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
      }
    });
  });
}

async function uploadImage(file) {
  if (!file) throw new Error("Pilih gambar terlebih dahulu.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Format gambar harus JPG, PNG, atau WebP.");
  if (file.size > 3 * 1024 * 1024) throw new Error("Ukuran gambar maksimal 3 MB.");
  const imageData = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Gagal membaca gambar."));
    reader.readAsDataURL(file);
  });
  const token = sessionStorage.getItem(TOKEN_KEY);
  const result = await request({ action: "uploadImage", token, mimeType: file.type, imageData });
  if (!result.success || !result.image?.url) throw new Error(result.message || "Upload gambar gagal.");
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
    } finally { featured.value = ""; }
  });

  inline?.addEventListener("change", async () => {
    const file = inline.files?.[0];
    if (!file) return;
    const message = $("inlineUploadMessage");
    try {
      if (message) message.textContent = "Mengunggah gambar...";
      const image = await uploadImage(file);
      editor?.chain().focus().setImage({ src: image.url, alt: file.name }).run();
      if (message) message.textContent = "Gambar berhasil dimasukkan ke artikel.";
    } catch (error) {
      if (message) message.textContent = error.message;
    } finally { inline.value = ""; }
  });
}

function initArticleForm() {
  const list = $("articleListSection");
  const editorPanel = $("articleEditorSection");
  const form = $("articleForm");

  function closeEditor() {
    editorPanel?.classList.add("hidden");
    list?.classList.remove("hidden");
  }

  function newArticle() {
    list?.classList.add("hidden");
    editorPanel?.classList.remove("hidden");
    form?.reset();
    editor?.commands.setContent("<p>Mulai tulis berita di sini...</p>");
    $("articleId").value = "";
    $("featuredImageUrl").value = "";
    $("featuredImagePreview")?.replaceChildren();
    $("featuredImagePreview")?.classList.add("hidden");
    if ($("editorHeading")) $("editorHeading").textContent = "Tulis Artikel Baru";
    if ($("articleMessage")) $("articleMessage").textContent = "Editor siap. Penyimpanan artikel menunggu endpoint CRUD.";
  }

  $("newArticleButton")?.addEventListener("click", newArticle);
  $("dashboardNewArticle")?.addEventListener("click", () => {
    document.querySelector('[data-page="artikel"]')?.click();
    newArticle();
  });
  $("closeEditorButton")?.addEventListener("click", closeEditor);

  document.querySelectorAll("[data-back-to-articles]").forEach(button => button.addEventListener("click", closeEditor));

  form?.addEventListener("submit", event => {
    event.preventDefault();
    if ($("articleMessage")) $("articleMessage").textContent = "Naskah sudah dapat disusun, tetapi penerbitan belum aktif karena backend CRUD artikel belum tersedia.";
  });

  $("saveDraftButton")?.addEventListener("click", () => {
    if ($("articleMessage")) $("articleMessage").textContent = "Penyimpanan draft belum aktif karena backend CRUD artikel belum tersedia.";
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
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) { showLogin(); return; }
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
    showLogin("Tidak dapat memverifikasi sesi. Silakan coba lagi.");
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
    if (!result.success || !result.token) throw new Error(result.message || "Login gagal.");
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
  const token = sessionStorage.getItem(TOKEN_KEY);
  try {
    if (token) await request({ action: "logout", token });
  } catch (error) {
    console.warn("Logout server gagal:", error);
  } finally {
    sessionStorage.removeItem(TOKEN_KEY);
    dashboardInitialized = false;
    editor?.destroy();
    editor = null;
    showLogin("Kamu sudah keluar dari dashboard.");
  }
});

console.info("Media Ruang Edu Kreasi Admin siap.");
verifySession();
