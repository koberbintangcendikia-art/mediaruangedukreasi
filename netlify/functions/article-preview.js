
const API_URL = "https://script.google.com/macros/s/AKfycbxjKDB-g3ZPduGxrFmyvfXQyGwX2KeQb7u5PPFHs-ynm-0SnwL9YEqHb73sTOhx7Xx_Yw/exec";

const SITE_ORIGIN = "https://media-ruangedukreasi.netlify.app";

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanText(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function validImageUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return ["https:", "http:"].includes(url.protocol)
      ? url.href
      : "";
  } catch (_) {
    return "";
  }
}

function addArticleMetadata(html, article, slug) {
  const title = cleanText(article.judul) ||
    "Media Ruang Edu Kreasi";

  const description = (
    cleanText(article.ringkasan) ||
    "Baca berita terbaru dari Media Ruang Edu Kreasi."
  ).slice(0, 250);

  const image = validImageUrl(article.gambar_url);

  const canonical =
    SITE_ORIGIN + "/berita/" + encodeURIComponent(slug);

  const metadata = `
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="canonical" href="${escapeHtml(canonical)}">

    <meta property="og:type" content="article">
    <meta property="og:site_name" content="Media Ruang Edu Kreasi">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:url" content="${escapeHtml(canonical)}">
    ${image ? `<meta property="og:image" content="${escapeHtml(image)}">` : ""}
    ${image ? `<meta property="og:image:secure_url" content="${escapeHtml(image)}">` : ""}

    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeHtml(title)}">
    <meta name="twitter:description" content="${escapeHtml(description)}">
    ${image ? `<meta name="twitter:image" content="${escapeHtml(image)}">` : ""}
  `;

  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(title)} | Media Ruang Edu Kreasi</title>`
  );

  html = html.replace(
    /<meta\s+name=["']description["'][^>]*>/gi,
    ""
  );

  html = html.replace(
    /<link\s+rel=["']canonical["'][^>]*>/gi,
    ""
  );

  html = html.replace(
    /<meta\s+(?:property|name)=["'](?:og:[^"']+|twitter:[^"']+)["'][^>]*>/gi,
    ""
  );

  return html.replace(
    /<\/head>/i,
    metadata + "\n</head>"
  );
}

exports.handler = async function(event) {
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store"
  };

  try {
   let slug = "";

try {
  const params = event.queryStringParameters || {};

  slug = String(params.slug || "").trim();

  // Cadangan: baca langsung dari URL permintaan.
  if (!slug && event.rawUrl) {
    const requestUrl = new URL(event.rawUrl);
    slug = String(requestUrl.searchParams.get("slug") || "").trim();

    // Cadangan jika slug berada di jalur /berita/
    if (!slug) {
      const match = requestUrl.pathname.match(/^\/berita\/([^/]+)\/?$/);
      if (match) slug = decodeURIComponent(match[1]);
    }
  }

  // Cadangan tambahan dari path Netlify.
  if (!slug && event.path) {
    const match = event.path.match(/^\/berita\/([^/]+)\/?$/);
    if (match) slug = decodeURIComponent(match[1]);
  }
} catch (error) {
  slug = "";
}

if (!slug || slug.includes("/") || slug.includes("\\")) {
  return {
    statusCode: 400,
    headers,
    body: "Alamat berita tidak valid."
  };
}

    if (!slug || slug.includes("/") || slug.includes("\\")) {
      return {
        statusCode: 400,
        headers,
        body: "Alamat berita tidak valid."
      };
    }

    // Ambil data berita dari Apps Script yang sama dengan app.js.
    const apiUrl = new URL(API_URL);
    apiUrl.searchParams.set("action", "articles");
    apiUrl.searchParams.set("limit", "100");

    const apiResponse = await fetch(apiUrl.toString(), {
      method: "GET",
      redirect: "follow"
    });

    if (!apiResponse.ok) {
      throw new Error("Gagal mengambil data artikel.");
    }

    const data = JSON.parse(await apiResponse.text());

    if (
      data.success !== true ||
      !Array.isArray(data.articles)
    ) {
      throw new Error("Format data artikel tidak sesuai.");
    }

    const article = data.articles.find(item =>
      String(item.slug || "").trim() === slug
    );

    if (!article) {
      return {
        statusCode: 404,
        headers,
        body: "Berita tidak ditemukan atau belum diterbitkan."
      };
    }

    // Ambil HTML homepage agar tampilan dan script website tetap sama.
    const pageResponse = await fetch(SITE_ORIGIN + "/", {
      method: "GET"
    });

    if (!pageResponse.ok) {
      throw new Error("Gagal mengambil halaman utama website.");
    }

    let html = await pageResponse.text();

    html = addArticleMetadata(html, article, slug);

    return {
      statusCode: 200,
      headers,
      body: html
    };

  } catch (error) {
    return {
      statusCode: 502,
      headers,
      body: "Pratinjau berita sementara tidak dapat dimuat."
    };
  }
};
