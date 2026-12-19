
"use strict";

const API = "/api";

const productGrid = document.getElementById("productsGrid");
const searchInput = document.getElementById("searchInput");
const searchForm = document.getElementById("searchForm");
const yearElement = document.getElementById("year");

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;

  return element;
}

function formatPrice(value) {
  const price = Number(value);

  if (!Number.isFinite(price)) return "Prix à négocier";

  return new Intl.NumberFormat("fr-FR").format(price) + " FCFA";
}

function safeImageUrl(value) {
  try {
    const url = new URL(value);

    if (url.protocol === "https:") return url.href;
  } catch (_) {
    // URL invalide : utiliser l'image de remplacement.
  }

  return "";
}

function phoneDigits(value) {
  return String(value || "").replace(/\D/g, "");
}

function createProductCard(product) {
  const card = createElement("article", "product-card");

  const image = document.createElement("img");
  image.className = "product-image";
  image.alt = String(product.name || "Produit");

  image.src = safeImageUrl(product.image_url) || "/placeholder.svg";

  image.loading = "lazy";

  image.onerror = () => {
    image.onerror = null;
    image.src = "/placeholder.svg";
  };

  const content = createElement("div", "product-info");

  const name = createElement(
    "h3",
    "product-name",
    product.name || "Produit sans nom"
  );

  const price = createElement(
    "p",
    "product-price",
    formatPrice(product.price)
  );

  const description = createElement(
    "p",
    "product-description",
    product.description || "Aucune description disponible."
  );

  const seller = createElement(
    "p",
    "product-seller",
    "Vendeur : " + (product.seller_name || "Utilisateur")
  );

  content.append(name, price, description, seller);

  const actions = createElement("div", "product-actions");

  const whatsappNumber = phoneDigits(product.whatsapp);

  if (whatsappNumber) {
    const whatsapp = createElement("a", "whatsapp-btn", "WhatsApp");

    whatsapp.href =
      "https://wa.me/" + whatsappNumber +
      "?text=" + encodeURIComponent(
        "Bonjour, je suis intéressé par votre annonce : " +
        String(product.name || "votre produit")
      );

    whatsapp.target = "_blank";
    whatsapp.rel = "noopener noreferrer";

    actions.appendChild(whatsapp);
  }

  if (product.phone) {
    const phone = phoneDigits(product.phone);

    if (phone) {
      const call = createElement("a", "call-btn", "Appeler");
      call.href = "tel:+" + phone;
      actions.appendChild(call);
    }
  }

  const report = createElement("button", "call-btn", "Signaler");
  report.type = "button";
  report.addEventListener("click", async () => {
    const reason = window.prompt("Pourquoi signales-tu cette annonce ?");

    if (!reason || !reason.trim()) return;

    try {
      const response = await fetch(
        API + "/products/" + encodeURIComponent(product.id) + "/report",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          credentials: "same-origin",
          body: JSON.stringify({ reason: reason.trim() })
        }
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Signalement impossible.");
      }

      window.alert(result.message);
    } catch (error) {
      window.alert(error.message);
    }
  });
  actions.appendChild(report);

  content.appendChild(actions);
  card.append(image, content);

  return card;
}

function showMessage(message) {
  if (!productGrid) return;

  productGrid.replaceChildren(
    createElement("p", "empty-message", message)
  );
}

async function loadProducts(search = "") {
  if (!productGrid) return;

  showMessage("Chargement des annonces...");

  try {
    const params = new URLSearchParams();

    if (search.trim()) {
      params.set("search", search.trim());
    }

    const response = await fetch(
      API + "/products?" + params.toString(),
      {
        method: "GET",
        headers: {
          "Accept": "application/json"
        },
        credentials: "same-origin"
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Impossible de charger les annonces."
      );
    }

    const products = Array.isArray(result)
      ? result
      : result.products;

    if (!Array.isArray(products) || products.length === 0) {
      showMessage("Aucune annonce disponible pour le moment.");
      return;
    }

    const cards = products.map(createProductCard);
    productGrid.replaceChildren(...cards);

  } catch (error) {
    console.error("Erreur de chargement :", error);

    showMessage(
      "Impossible de charger les annonces. Réessaie plus tard."
    );
  }
}

if (searchForm) {
  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();

    loadProducts(searchInput ? searchInput.value : "");
  });
}

document.querySelectorAll("[data-category]").forEach((button) => {
  button.addEventListener("click", () => {
    const category = button.dataset.category || "";

    if (searchInput) {
      searchInput.value = category;
    }

    loadProducts(category);
  });
});

loadProducts();
