
const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycby-QOCIxbGhEa1y2p_theOibt53D94mV8I8f8lztrRHugA7COCv48mVKUszkuewXDi8yw/exec";

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  };

  const reply = (statusCode, data) => ({
    statusCode,
    headers,
    body: JSON.stringify(data)
  });

  if (event.httpMethod !== "POST") {
    return reply(405, {
      success: false,
      message: "Metode tidak diizinkan."
    });
  }

  let body;

  try {
    if (!event.body || event.body.length > 4500000) {
      return reply(400, {
        success: false,
        message: "Permintaan kosong atau terlalu besar."
      });
    }

    body = JSON.parse(event.body);
  } catch (error) {
    return reply(400, {
      success: false,
      message: "Format permintaan tidak valid."
    });
  }

   const allowedActions = [
    "login",
    "verify",
    "logout",
    "changePassword",
    "dashboard",
    "uploadImage"
  ];

  if (!body.action || !allowedActions.includes(body.action)) {
    return reply(400, {
      success: false,
      message: "Action tidak valid."
    });
  }

  try {
    // Kirim permintaan ke Google Apps Script.
    const response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      redirect: "manual",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    let resultResponse = response;

    // Google Apps Script ContentService dapat
    // mengarahkan respons ke URL Googleusercontent.
    if (
      response.status >= 300 &&
      response.status < 400
    ) {
      const redirectUrl = response.headers.get("location");

      if (!redirectUrl) {
        throw new Error("Lokasi respons lanjutan tidak tersedia.");
      }

      resultResponse = await fetch(redirectUrl, {
        method: "GET",
        redirect: "follow"
      });
    }

    const responseText = await resultResponse.text();

    let result;

    try {
      result = JSON.parse(responseText);
    } catch (error) {
      throw new Error("Respons backend bukan JSON yang valid.");
    }

    return reply(200, result);

  } catch (error) {
    // Jangan mencatat password atau token ke log.
    return reply(502, {
      success: false,
      message: "Tidak dapat menghubungi server autentikasi."
    });
  }
};
