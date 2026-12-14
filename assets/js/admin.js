import Underline from "https://cdn.jsdelivr.net/npm/@tiptap/extension-underline@3.31.3/+esm";
import Link from "https://cdn.jsdelivr.net/npm/@tiptap/extension-link@3.31.3/+esm";

/* =========================================
   MEDIA RUANG EDU KREASI
   ADMIN DASHBOARD JAVASCRIPT
========================================= */

/* IMPORT TIPTAP */
import { Editor } from "https://cdn.jsdelivr.net/npm/@tiptap/core@3.31.3/+esm";
import StarterKit from "https://cdn.jsdelivr.net/npm/@tiptap/starter-kit@3.31.3/+esm";
import Image from "https://cdn.jsdelivr.net/npm/@tiptap/extension-image@3.31.3/+esm";

/* KONFIGURASI */
const AUTH_ENDPOINT = "/.netlify/functions/admin-auth";
const TOKEN_KEY = "mre_admin_session";

let articleEditor = null;
let initialized = false;

/* ELEMEN LOGIN */
const loginPage = document.getElementById("loginPage");
const dashboardPage = document.getElementById("dashboardPage");
const loginForm = document.getElementById("loginForm");
const loginButton = document.getElementById("loginButton");
const loginMessage = document.getElementById("loginMessage");

/* =========================================
   REQUEST KE BACKEND
========================================= */

async function sendAuthRequest(data) {
  const response = await fetch(AUTH_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data),
    cache: "no-store"
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("Respons server tidak valid.");
  }

  if (!response.ok) {
    throw new Error(result.message || "Permintaan gagal.");
  }

  return result;
}

/* =========================================
   TAMPILAN LOGIN DAN DASHBOARD
========================================= */

function showLogin(message = "") {
  dashboardPage.classList.add("hidden");
  loginPage.classList.remove("hidden");

  if (loginMessage) {
    loginMessage.textContent = message;
  }
}

function showDashboard(email) {
  loginPage.classList.add("hidden");
  dashboardPage.classList.remove("hidden");

  const adminEmail = document.getElementById("adminEmail");

  if (adminEmail) {
    adminEmail.textContent = email || "Admin";
  }
}

/* =========================================
   STATISTIK DASHBOARD
========================================= */

function setStat(id, value) {
  const element = document.getElementById(id);

  if (element) {
    element.textContent = value;
  }
}

async function loadDashboardStats() {
  const token = sessionStorage.getItem(TOKEN_KEY);

  if (!token) return;

  const statIds = [
    "totalArticles",
    "publishedArticles",
    "draftArticles",
    "totalUnits"
  ];

  statIds.forEach(id => setStat(id, "..."));

  try {
    const result = await sendAuthRequest({
      action: "dashboard",
      token
    });

    if (!result.success || !result.stats) {
      throw new Error(result.message || "Statistik gagal dimuat.");
    }

    setStat("totalArticles", result.stats.totalArticles);
    setStat("publishedArticles", result.stats.publishedArticles);
    setStat("draftArticles", result.stats.draftArticles);
    setStat("totalUnits", result.stats.totalUnits);

  } catch (error) {
    console.error("Dashboard stats:", error);

    statIds.forEach(id => setStat(id, "—"));
  }
}

/* =========================================
   NAVIGASI ADMIN
========================================= */

function initNavigation() {
  const nav = document.getElementById("adminNavigation");

  if (!nav) return;

  const navLinks = nav.querySelectorAll("[data-page]");
  const pages = document.querySelectorAll(".admin-page");
  const pageTitle = document.getElementById("pageTitle");

  function openPage(pageName) {
    const targetPage = document.getElementById(
      `page-${pageName}`
    );

    if (!targetPage) return;

    pages.forEach(page => {
      page.classList.toggle(
        "hidden",
        page !== targetPage
      );
    });

    navLinks.forEach(link => {
      link.classList.toggle(
        "active",
        link.dataset.page === pageName
      );
    });

    const activeLink = [...navLinks].find(
      link => link.dataset.page === pageName
    );

    if (pageTitle && activeLink) {
      pageTitle.textContent = activeLink.textContent.trim();
    }

    if (pageName === "dashboard") {
      loadDashboardStats();
    }
  }

  navLinks.forEach(link => {
    link.addEventListener("click", event => {
      event.preventDefault();

      const pageName = link.dataset.page;

      openPage(pageName);

      history.replaceState(
        null,
        "",
        `#${pageName}`
      );
    });
  });

  const requestedPage = location.hash.replace("#", "");

  const validPage = [...navLinks].some(
    link => link.dataset.page === requestedPage
  );

  openPage(validPage ? requestedPage : "dashboard");
}

/* =========================================
   EDITOR ARTIKEL TIPTAP
========================================= */

function initArticleEditor() {
  const editorElement = document.getElementById("articleEditor");

  if (!editorElement || articleEditor) return;

  articleEditor = new Editor({
    element: editorElement,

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

  // Bagian toolbar tetap dilanjutkan di sini.
}
  document.querySelectorAll("[data-command]").forEach(button => {
    button.addEventListener("click", () => {
      if (!articleEditor) return;

      const command = button.dataset.command;
      const chain = articleEditor.chain().focus();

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

            if (commands[command]) {
        commands[command]();
      }

      if (command === "link") {
        const url = prompt("Masukkan alamat tautan:");

        if (url) {
          articleEditor.chain()
            .focus()
            .setLink({ href: url })
            .run();
        }
      }
    });
  });
}
/* =========================================
   UPLOAD GAMBAR GOOGLE DRIVE
========================================= */

async function uploadImage(file) {
  if (!file) {
    throw new Error("Pilih gambar terlebih dahulu.");
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("Format gambar harus JPG, PNG, atau WebP.");
  }

  if (file.size > 3 * 1024 * 1024) {
    throw new Error("Ukuran gambar maksimal 3 MB.");
  }

  const imageData = await new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(
      new Error("Gagal membaca gambar.")
    );

    reader.readAsDataURL(file);
  });

  const token = sessionStorage.getItem(TOKEN_KEY);

  const result = await sendAuthRequest({
    action: "uploadImage",
    token,
    mimeType: file.type,
    imageData
  });

  if (!result.success || !result.image?.url) {
    throw new Error(result.message || "Upload gambar gagal.");
  }

  return result.image;
}

function initImageUploads() {
  const featuredInput = document.getElementById(
    "featuredImageUpload"
  );

  const inlineInput = document.getElementById(
    "inlineImageUpload"
  );

  /* GAMBAR UTAMA */

  if (featuredInput) {
    featuredInput.addEventListener("change", async () => {
      const file = featuredInput.files[0];

      if (!file) return;

      const message = document.getElementById("articleMessage");
      const preview = document.getElementById("featuredImagePreview");
      const urlField = document.getElementById("featuredImageUrl");

      try {
        if (message) {
          message.textContent = "Mengunggah gambar...";
        }

        const image = await uploadImage(file);

        if (preview) {
          const imageElement = document.createElement("img");

          imageElement.src = image.url;
          imageElement.alt = "Gambar utama artikel";
          imageElement.style.maxWidth = "100%";
          imageElement.style.height = "auto";

          preview.replaceChildren(imageElement);
          preview.classList.remove("hidden");
        }

        if (urlField) {
          urlField.value = image.url;
        }

        if (message) {
          message.textContent = "Gambar utama berhasil diunggah.";
        }

      } catch (error) {
        if (message) {
          message.textContent = error.message;
        }

      } finally {
        featuredInput.value = "";
      }
    });
  }

  /* GAMBAR DI DALAM ARTIKEL */

  if (inlineInput) {
    inlineInput.addEventListener("change", async () => {
      const file = inlineInput.files[0];

      if (!file) return;

      const message = document.getElementById(
        "inlineUploadMessage"
      );

      try {
        if (message) {
          message.textContent = "Mengunggah gambar...";
        }

        const image = await uploadImage(file);

        if (articleEditor) {
          articleEditor.chain()
            .focus()
            .setImage({
              src: image.url,
              alt: file.name
            })
            .run();
        }

        if (message) {
          message.textContent =
            "Gambar berhasil dimasukkan ke artikel.";
        }

      } catch (error) {
        if (message) {
          message.textContent = error.message;
        }

      } finally {
        inlineInput.value = "";
      }
    });
  }
}

/* =========================================
   FORM ARTIKEL
========================================= */

function initArticleForm() {
  const newButton = document.getElementById("newArticleButton");
  const listSection = document.getElementById("articleListSection");
  const editorSection = document.getElementById("articleEditorSection");
  const closeButton = document.getElementById("closeEditorButton");
  const form = document.getElementById("articleForm");

  /* BUKA EDITOR */

  if (newButton && editorSection && listSection) {
    newButton.addEventListener("click", () => {
      listSection.classList.add("hidden");
      editorSection.classList.remove("hidden");

      form?.reset();

      const imagePreview = document.getElementById(
        "featuredImagePreview"
      );

      if (imagePreview) {
        imagePreview.replaceChildren();
        imagePreview.classList.add("hidden");
      }

      if (articleEditor) {
        articleEditor.commands.setContent(
          "<p>Mulai tulis berita di sini...</p>"
        );
      }

      const heading = document.getElementById("editorHeading");
      const message = document.getElementById("articleMessage");

      if (heading) {
        heading.textContent = "Tulis Artikel Baru";
      }

      if (message) {
        message.textContent =
          "Editor siap. Penyimpanan artikel akan diaktifkan setelah backend CRUD selesai.";
      }
    });
  }

  /* KEMBALI KE DAFTAR */

  function closeEditor() {
    if (editorSection) {
      editorSection.classList.add("hidden");
    }

    if (listSection) {
      listSection.classList.remove("hidden");
    }
  }

  if (closeButton) {
    closeButton.addEventListener("click", closeEditor);
  }

  document.querySelectorAll("[data-back-to-articles]").forEach(button => {
    button.addEventListener("click", closeEditor);
  });

  /* SIMPAN ARTIKEL SEMENTARA */

  if (form) {
    form.addEventListener("submit", event => {
      event.preventDefault();

      const message = document.getElementById("articleMessage");

      if (message) {
        message.textContent =
          "Form siap. Backend penyimpanan artikel belum diaktifkan.";
      }
    });
  }
}

/* =========================================
   INISIALISASI DASHBOARD
========================================= */

function initializeDashboard() {
  if (initialized) return;

  initialized = true;

  initNavigation();
  initArticleEditor();
  initImageUploads();
  initArticleForm();

  loadDashboardStats();
}

/* =========================================
   VERIFIKASI SESI
========================================= */

async function verifyLogin() {
  const token = sessionStorage.getItem(TOKEN_KEY);

  if (!token) {
    showLogin();
    return;
  }

  try {
    const result = await sendAuthRequest({
      action: "verify",
      token
    });

    if (!result.success) {
      sessionStorage.removeItem(TOKEN_KEY);

      showLogin(
        "Sesi berakhir. Silakan login kembali."
      );

      return;
    }

    showDashboard(result.email);
    initializeDashboard();

  } catch (error) {
    console.error("Verifikasi sesi:", error);

    showLogin(
      "Tidak dapat memverifikasi sesi. Silakan coba lagi."
    );
  }
}

/* =========================================
   LOGIN ADMIN
========================================= */

if (loginForm) {
  loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    loginButton.disabled = true;
    loginButton.textContent = "Memeriksa...";

    if (loginMessage) {
      loginMessage.textContent = "";
    }

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    try {
      const result = await sendAuthRequest({
        action: "login",
        email,
        password
      });

      if (!result.success || !result.token) {
        throw new Error(result.message || "Login gagal.");
      }

      sessionStorage.setItem(TOKEN_KEY, result.token);

      document.getElementById("password").value = "";

      showDashboard(result.email);
      initializeDashboard();

    } catch (error) {
      if (loginMessage) {
        loginMessage.textContent =
          error.message || "Terjadi kesalahan.";
      }

    } finally {
      loginButton.disabled = false;
      loginButton.textContent = "Masuk ke Dashboard";
    }
  });
}

/* =========================================
   LOGOUT ADMIN
========================================= */

const logoutButton = document.getElementById("logoutButton");

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    const token = sessionStorage.getItem(TOKEN_KEY);

    try {
      if (token) {
        await sendAuthRequest({
          action: "logout",
          token
        });
      }

    } catch (error) {
      console.warn("Logout server gagal:", error);

    } finally {
      sessionStorage.removeItem(TOKEN_KEY);
      initialized = false;

      showLogin("Kamu sudah keluar dari dashboard.");
    }
  });
}

/* =========================================
   JALANKAN APLIKASI
========================================= */

console.log("Media Ruang Edu Kreasi Admin JS aktif.");

verifyLogin();
