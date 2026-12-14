// Media Ruang Edu Kreasi — frontend awal.
// API_URL akan diisi setelah Google Apps Script backend siap.
const API_URL = "";

const today = document.getElementById("today");
const year = document.getElementById("year");
if (today) {
  const now = new Date();
  today.textContent = new Intl.DateTimeFormat("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  }).format(now);
}
if (year) year.textContent = new Date().getFullYear();

const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
if (menuToggle && mainNav) {
  menuToggle.addEventListener("click", () => {
    const open = mainNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.textContent = open ? "×" : "☰";
  });
}

// Filter demo untuk kartu contoh. Data dinamis akan dihubungkan ke Apps Script.
const filters = document.querySelectorAll(".filter-chip");
const cards = document.querySelectorAll(".news-card");
const emptyState = document.getElementById("emptyState");
filters.forEach((button) => {
  button.addEventListener("click", () => {
    filters.forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");
    const category = button.dataset.category;
    let visible = 0;
    cards.forEach((card) => {
      const label = card.querySelector(".image-label")?.textContent.trim() || "";
      const show = category === "Semua" || label === category.toUpperCase();
      card.hidden = !show;
      if (show) visible++;
    });
    if (emptyState) emptyState.hidden = visible !== 0;
  });
});

// Integrasi API akan ditambahkan setelah spreadsheet dan deployment Apps Script tersedia.
