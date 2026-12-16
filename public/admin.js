
"use strict";

const form = document.getElementById("admin-login-form");
const message = document.getElementById("admin-login-message");
const button = document.getElementById("admin-login-button");
const year = document.getElementById("year");

if (year) {
  year.textContent = new Date().getFullYear();
}

function showMessage(text, success = false) {
  message.textContent = text;
  message.style.color = success ? "#16a34a" : "#ef4444";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("admin-email")
    .value.trim().toLowerCase();

  const password = document.getElementById("admin-password").value;
  const adminKey = document.getElementById("admin-key").value;

  if (!email || !password || !adminKey) {
    showMessage("Remplis tous les champs.");
    return;
  }

  button.disabled = true;
  button.textContent = "Vérification...";

  showMessage("Vérification des accès administrateur...", true);

  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      credentials: "same-origin",
      body: JSON.stringify({
        email,
        password,
        adminKey
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Accès administrateur refusé."
      );
    }

    showMessage("Accès autorisé. Redirection...", true);

    form.reset();

    window.location.href = "/admin-dashboard.html";

  } catch (error) {
    console.error("Erreur administration :", error);

    showMessage(
      error.message || "Impossible de vérifier les accès."
    );

    form.reset();

  } finally {
    button.disabled = false;
    button.textContent = "Accéder à l'administration";
  }
});
