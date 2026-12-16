
"use strict";

const form = document.getElementById("login-form");
const message = document.getElementById("login-message");
const button = document.getElementById("login-button");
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

  const email = document.getElementById("email")
    .value.trim().toLowerCase();

  const password = document.getElementById("password").value;

  if (!email || !password) {
    showMessage("Remplis tous les champs.");
    return;
  }

  button.disabled = true;
  button.textContent = "Connexion en cours...";

  showMessage("Vérification de tes informations...", true);

  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      credentials: "same-origin",
      body: JSON.stringify({
        email,
        password
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Adresse Gmail ou code incorrect."
      );
    }

    showMessage("Connexion réussie !", true);

    form.reset();

    window.location.href = "/profil.html";

  } catch (error) {
    showMessage(
      error.message || "Une erreur est survenue pendant la connexion."
    );
  } finally {
    button.disabled = false;
    button.textContent = "Se connecter";
  }
});
