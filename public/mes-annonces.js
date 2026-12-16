
"use strict";

const grid = document.getElementById("my-products-grid");
const message = document.getElementById("my-products-message");
const year = document.getElementById("year");

if (year) {
  year.textContent = new Date().getFullYear();
}

function element(tag, className, text) {
  const node = document.createElement(tag);

  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;

  return node;
}

function safeImage(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function formatPrice(value) {
  const price = Number(value);

  if (!Number.isFinite(price)) return "Prix à négocier";

  return new Intl.NumberFormat("fr-FR").format(price) + " FCFA";
}

function createCard(product) {
  const card = element("article", "product-card");

  const image = document.createElement("img");
  image.className = "product-image";
  image.alt = product.name || "Produit";
  image.loading = "lazy";
  image.src = safeImage(product.image_url) ||
    "https://placehold.co/600x400/171717/ffffff?text=LERO+BOY";

  image.onerror = () => {
    image.onerror = null;
    image.src =
      "https://placehold.co/600x400/171717/ffffff?text=LERO+BOY";
  };

  const details = element("div", "product-content");

  details.appendChild(
    element("h3", "product-name", product.name || "Sans nom")
  );

  details.appendChild(
    element("p", "product-price", formatPrice(product.price))
  );

  details.appendChild(
    element(
      "p",
      "product-description",
      product.description || "Aucune description."
    )
  );

  details.appendChild(
    element(
      "p",
      "product-status",
      "Statut : " + (product.status || "En attente")
    )
  );

  const deleteButton = element(
    "button",
    "delete-button",
    "Supprimer l'annonce"
  );

  deleteButton.type = "button";

  deleteButton.addEventListener("click", async () => {
    const confirmed = window.confirm(
      "Veux-tu vraiment supprimer cette annonce ?"
    );

    if (!confirmed) return;

    deleteButton.disabled = true;
    deleteButton.textContent = "Suppression...";

    try {
      const response = await fetch(
        "/api/products/" + encodeURIComponent(product.id),
        {
          method: "DELETE",
          headers: {
            "Accept": "application/json"
          },
          credentials: "same-origin"
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "La suppression a échoué."
        );
      }

      message.textContent = "Annonce supprimée.";
      message.style.color = "#16a34a";

      await loadMyProducts();

    } catch (error) {
      message.textContent =
        error.message || "Une erreur est survenue.";

      message.style.color = "#ef4444";

      deleteButton.disabled = false;
      deleteButton.textContent = "Supprimer l'annonce";
    }
  });

  details.appendChild(deleteButton);
  card.append(image, details);

  return card;
}

async function loadMyProducts() {
  grid.replaceChildren(
    element("p", "", "Chargement de tes annonces...")
  );

  try {
    const response = await fetch("/api/products/my", {
      method: "GET",
      headers: {
        "Accept": "application/json"
      },
      credentials: "same-origin"
    });

    const result = await response.json();

    if (response.status === 401) {
      window.location.href = "/connexion.html";
      return;
    }

    if (!response.ok) {
      throw new Error(
        result.message || "Impossible de charger tes annonces."
      );
    }

    const products = Array.isArray(result)
      ? result
      : result.products;

    if (!Array.isArray(products) || products.length === 0) {
      grid.replaceChildren(
        element(
          "p",
          "empty-message",
          "Tu n'as pas encore publié d'annonce."
        )
      );
      return;
    }

    grid.replaceChildren(...products.map(createCard));

  } catch (error) {
    console.error(error);

    grid.replaceChildren(
      element(
        "p",
        "empty-message",
        "Impossible de charger tes annonces. Réessaie."
      )
    );
  }
}

loadMyProducts();
