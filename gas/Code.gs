/**
 * MEDIA RUANG EDU KREASI — BACKEND AWAL
 * Belum di-deploy. Spreadsheet ID diisi setelah database dibuat.
 * Jangan menyimpan password plaintext di Google Sheets.
 */
const CONFIG = {
  SPREADSHEET_ID: "ISI_ID_SPREADSHEET_DI_SINI",
  ARTICLES_SHEET: "ARTIKEL",
  CATEGORIES_SHEET: "KATEGORI"
};

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || "health";
  if (action === "health") {
    return json_({ ok: true, service: "Media Ruang Edu Kreasi API", version: "1.0" });
  }
  if (action === "articles") {
    return json_(getPublishedArticles_());
  }
  return json_({ ok: false, message: "Aksi tidak dikenal." });
}

function getPublishedArticles_() {
  const sheet = getSheet_(CONFIG.ARTICLES_SHEET);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return { ok: true, articles: [] };

  const headers = values.shift().map(String);
  const articles = values
    .map(row => Object.fromEntries(headers.map((key, i) => [key, row[i]])))
    .filter(item => String(item.status || "").toLowerCase() === "terbit")
    .sort((a, b) => new Date(b.published_at || 0) - new Date(a.published_at || 0));

  return { ok: true, articles };
}

function getSheet_(name) {
  if (CONFIG.SPREADSHEET_ID === "ISI_ID_SPREADSHEET_DI_SINI") {
    throw new Error("Spreadsheet ID belum dikonfigurasi.");
  }
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error("Sheet tidak ditemukan: " + name);
  return sheet;
}

function json_(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Jalankan sekali dari editor Apps Script setelah Spreadsheet ID diisi.
 * Membuat header database awal.
 */
function setupDatabase() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const definitions = {
    ARTIKEL: ["id","judul","slug","ringkasan","isi","kategori","tag","gambar_url","penulis","status","created_at","updated_at","published_at"],
    KATEGORI: ["id","nama","slug","deskripsi","status"],
    PENGGUNA: ["id","nama","email","role","status","created_at"],
    LOG_AKTIVITAS: ["id","pengguna","aktivitas","objek","waktu"],
    KONFIGURASI: ["key","value"]
  };
  Object.entries(definitions).forEach(([name, headers]) => {
    let sheet = ss.getSheetByName(name);
    if (!sheet) sheet = ss.insertSheet(name);
    sheet.clear();
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    sheet.autoResizeColumns(1, headers.length);
  });
}
