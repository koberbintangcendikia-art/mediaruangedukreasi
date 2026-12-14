const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycby-QOCIxbGhEa1y2p_theOibt53D94mV8I8f8lztrRHugA7COCv48mVKUszkuewXDi8yw/exec";
const ALLOWED_ACTIONS = new Set([
  "login",
  "verify",
  "logout",
  "changePassword",
  "dashboard",
  "uploadImage",
  "listArticles",
  "saveArticle",
  "publishArticle",
  "unpublishArticle",
  "deleteArticle"
]);

exports.handler = async function(event) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  };

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ success: false, message: "Method tidak diizinkan." }) };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    if (!ALLOWED_ACTIONS.has(body.action)) {
      return { statusCode: 400, headers, body: JSON.stringify({ success: false, message: "Aksi tidak diizinkan." }) };
    }

    const upstream = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      redirect: "follow"
    });

    const text = await upstream.text();
    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error("Backend Apps Script tidak mengembalikan JSON. Periksa deployment Web App."); }

    return {
      statusCode: upstream.ok ? 200 : upstream.status,
      headers,
      body: JSON.stringify(data)
    };
  } catch (error) {
    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({ success: false, message: error.message || "Backend tidak dapat dihubungi." })
    };
  }
};
