
"use strict";

const form = document.getElementById("register-form");
const message = document.getElementById("register-message");
const button = document.getElementById("register-button");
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

  const fullName = document.getElementById("fullName").value.trim();
  const email = document.getElementById("email").value.trim().toLowerCase();
  const whatsapp = document.getElementById("whatsapp").value.trim();
  const password = document.getElementById("password").value;
  const confirmPassword =
    document.getElementById("confirmPassword").value;

  if (!email.endsWith("@gmail.com")) {
    showMessage("Utilise une adresse Gmail valide.");
    return;
  }

  if (password.length < 12) {
    showMessage("Ton code doit contenir au moins 12 caractères.");
    return;
  }

  if (password !== confirmPassword) {
    showMessage("Les deux codes de sécurité ne correspondent pas.");
    return;
  }

  if (fullName.length < 2) {
    showMessage("Entre ton nom complet.");
    return;
  }

  if (whatsapp.replace(/\D/g, "").length < 8) {
    showMessage("Entre un numéro WhatsApp valide.");
    return;
  }

  button.disabled = true;
  button.textContent = "Création du compte...";
  showMessage("Enregistrement en cours...", true);

  try {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      credentials: "same-origin",
      body: JSON.stringify({
        fullName,
        email,
        whatsapp,
        phone: whatsapp,
        password
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || result.message || "Impossible de créer ton compte."
      );
    }

    showMessage(
      "Compte créé avec succès ! Redirection...",
      true
    );

    form.reset();

    setTimeout(() => {
      window.location.href = "/";
    }, 1500);

  } catch (error) {
    showMessage(error.message || "Une erreur est survenue.");
  } finally {
    button.disabled = false;
    button.textContent = "Créer mon compte";
  }
});
