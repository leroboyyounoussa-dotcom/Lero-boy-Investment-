
"use strict";

const form = document.getElementById("publish-form");
const message = document.getElementById("publish-message");
const button = document.getElementById("publish-button");
const categorySelect = document.getElementById("category");
const year = document.getElementById("year");

if (year) {
  year.textContent = new Date().getFullYear();
}

async function loadCategories() {
  const response = await fetch("/api/products/categories", {
    headers: {
      "Accept": "application/json"
    }
  });
  const result = await response.json();

  if (!response.ok || !Array.isArray(result.categories)) {
    throw new Error(
      result.error || "Impossible de charger les catégories."
    );
  }

  const knownCategories = new Set(
    Array.from(categorySelect.options, (option) => option.value)
  );

  result.categories.forEach((category) => {
    if (knownCategories.has(category.name)) return;

    const option = document.createElement("option");
    option.value = category.name;
    option.textContent = category.name;
    categorySelect.appendChild(option);
  });
}

loadCategories().catch((error) => {
  console.error("Erreur de chargement des catégories :", error);
});

function showMessage(text, success = false) {
  message.textContent = text;
  message.style.color = success ? "#16a34a" : "#ef4444";
}

function validHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = document.getElementById("product-name").value.trim();
  const category = document.getElementById("category").value;
  const price = Number(document.getElementById("price").value);
  const description =
    document.getElementById("description").value.trim();
  const imageUrl = document.getElementById("image-url").value.trim();
  const whatsapp = document.getElementById("whatsapp").value.trim();
  const phone = document.getElementById("phone").value.trim();

  if (name.length < 2 || name.length > 120) {
    showMessage("Le nom du produit est invalide.");
    return;
  }

  if (!category) {
    showMessage("Choisis une catégorie.");
    return;
  }

  if (!Number.isSafeInteger(price) || price < 0) {
    showMessage("Entre un prix valide en FCFA.");
    return;
  }

  if (description.length < 5 || description.length > 3000) {
    showMessage("La description doit contenir entre 5 et 3000 caractères.");
    return;
  }

  if (!validHttpsUrl(imageUrl)) {
    showMessage("Entre un lien HTTPS valide pour la photo.");
    return;
  }

  if (whatsapp.replace(/\D/g, "").length < 8) {
    showMessage("Entre un numéro WhatsApp valide.");
    return;
  }

  button.disabled = true;
  button.textContent = "Publication en cours...";

  showMessage("Envoi de ton annonce...", true);

  try {
    const response = await fetch("/api/products", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      credentials: "same-origin",
      body: JSON.stringify({
        name,
        category,
        price,
        description,
        imageUrl,
        whatsapp,
        phone
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Impossible de publier ton annonce."
      );
    }

    showMessage(
      "Annonce envoyée avec succès !",
      true
    );

    form.reset();

    setTimeout(() => {
      window.location.href = "/mes-annonces.html";
    }, 1500);

  } catch (error) {
    console.error("Erreur publication :", error);

    showMessage(
      error.message || "Une erreur est survenue."
    );

  } finally {
    button.disabled = false;
    button.textContent = "Publier mon annonce";
  }
});
