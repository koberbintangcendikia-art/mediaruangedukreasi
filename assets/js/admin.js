
const AUTH_ENDPOINT = "/.netlify/functions/admin-auth";
const TOKEN_KEY = "mre_admin_session";

const loginPage = document.getElementById("loginPage");
const dashboardPage = document.getElementById("dashboardPage");
const loginForm = document.getElementById("loginForm");
const loginButton = document.getElementById("loginButton");
const loginMessage = document.getElementById("loginMessage");

async function sendAuthRequest(data) {
  const response = await fetch(AUTH_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data),
    cache: "no-store"
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Permintaan gagal.");
  }

  return result;
}

function showLogin(message = "") {
  dashboardPage.classList.add("hidden");
  loginPage.classList.remove("hidden");
  loginMessage.textContent = message;
}

function showDashboard(email) {
  loginPage.classList.add("hidden");
  dashboardPage.classList.remove("hidden");

  document.getElementById("adminEmail").textContent = email;
}

async function verifyLogin() {
  const token = sessionStorage.getItem(TOKEN_KEY);

  if (!token) {
    showLogin();
    return;
  }

  try {
    const result = await sendAuthRequest({
      action: "verify",
      token: token
    });

    if (!result.success) {
      sessionStorage.removeItem(TOKEN_KEY);
      showLogin("Sesi berakhir. Silakan login kembali.");
      return;
    }

    showDashboard(result.email);
  } catch (error) {
    showLogin("Tidak dapat memverifikasi sesi. Silakan coba lagi.");
  }
}

loginForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  loginButton.disabled = true;
  loginButton.textContent = "Memeriksa...";
  loginMessage.textContent = "";

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    const result = await sendAuthRequest({
      action: "login",
      email: email,
      password: password
    });

    if (!result.success || !result.token) {
      throw new Error(result.message || "Login gagal.");
    }

    sessionStorage.setItem(TOKEN_KEY, result.token);

    document.getElementById("password").value = "";

    showDashboard(result.email);

  } catch (error) {
    loginMessage.textContent = error.message || "Terjadi kesalahan.";
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Masuk ke Dashboard";
  }
});

document.getElementById("logoutButton").addEventListener("click", async function() {
  const token = sessionStorage.getItem(TOKEN_KEY);

  try {
    if (token) {
      await sendAuthRequest({
        action: "logout",
        token: token
      });
    }
  } catch (error) {
    // Token lokal tetap dihapus meskipun server tidak merespons.
  } finally {
    sessionStorage.removeItem(TOKEN_KEY);
    showLogin("Kamu sudah keluar dari dashboard.");
  }
});

verifyLogin();
