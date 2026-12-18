"use strict";

const categoryList = document.getElementById("category-list");
const categoryForm = document.getElementById("category-form");
const categoryInput = document.getElementById("category-name");
const categoryButton = document.getElementById("category-submit");
const message = document.getElementById("category-message");
const year = document.getElementById("year");

if (year) {
  year.textContent = new Date().getFullYear();
}

async function loadCategories() {
  categoryList.replaceChildren();

  try {
    const response = await fetch("/api/admin/categories", {
      headers: { Accept: "application/json" },
      credentials: "same-origin"
    });

    if (response.status === 401 || response.status === 403) {
      window.location.href = "/admin.html";
      return;
    }

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Impossible de charger les catégories.");
    }

    const categories = Array.isArray(result.categories)
      ? result.categories
      : [];

    if (categories.length === 0) {
      const item = document.createElement("li");
      item.textContent = "Aucune catégorie disponible.";
      categoryList.appendChild(item);
      return;
    }

    categoryList.replaceChildren(
      ...categories.map((category) => {
        const item = document.createElement("li");
        item.textContent = category.name;
        return item;
      })
    );
  } catch (error) {
    const item = document.createElement("li");
    item.textContent =
      error.message || "Impossible de charger les catégories.";
    categoryList.replaceChildren(item);
  }
}

categoryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  categoryButton.disabled = true;
  message.textContent = "Ajout en cours...";

  try {
    const response = await fetch("/api/admin/categories", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      credentials: "same-origin",
      body: JSON.stringify({ name: categoryInput.value.trim() })
    });
    const result = await response.json();

    if (response.status === 401 || response.status === 403) {
      window.location.href = "/admin.html";
      return;
    }
    if (!response.ok) {
      throw new Error(result.error || "Impossible d'ajouter la catégorie.");
    }

    categoryForm.reset();
    message.textContent = result.message || "Catégorie ajoutée.";
    await loadCategories();
  } catch (error) {
    message.textContent =
      error.message || "Impossible d'ajouter la catégorie.";
  } finally {
    categoryButton.disabled = false;
  }
});

loadCategories();
