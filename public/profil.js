
"use strict";

const loading = document.getElementById("profile-loading");
const content = document.getElementById("profile-content");
const message = document.getElementById("profile-message");
const logoutButton = document.getElementById("logout-button");

const year = document.getElementById("year");

if (year) {
  year.textContent = new Date().getFullYear();
}

function showError(text) {
  message.textContent = text;
  message.style.color = "#ef4444";
}

async function loadProfile() {
  try {
    const response = await fetch("/api/auth/me", {
      method: "GET",
      headers: {
        "Accept": "application/json"
      },
      credentials: "same-origin"
    });

    const result = await response.json();

    if (!response.ok || !result.user) {
      window.location.href = "/connexion.html";
      return;
    }

    const user = result.user;

    document.getElementById("profile-name").textContent =
      user.full_name || "-";

    document.getElementById("profile-email").textContent =
      user.email || "-";

    document.getElementById("profile-whatsapp").textContent =
      user.whatsapp || "-";

    loading.hidden = true;
    content.hidden = false;

  } catch (error) {
    console.error("Erreur profil :", error);
    loading.hidden = true;
    showError("Impossible de charger ton profil. Réessaie.");
  }
}

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  logoutButton.textContent = "Déconnexion...";

  try {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      headers: {
        "Accept": "application/json"
      },
      credentials: "same-origin"
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "La déconnexion a échoué."
      );
    }

    window.location.href = "/connexion.html";

  } catch (error) {
    console.error("Erreur déconnexion :", error);
    showError("Impossible de te déconnecter. Réessaie.");

    logoutButton.disabled = false;
    logoutButton.textContent = "Se déconnecter";
  }
});

loadProfile();
