"use strict";

const grid = document.getElementById("buy-product-grid");
const searchForm = document.getElementById("buy-search-form");
const searchInput = document.getElementById("buy-search");
const year = document.getElementById("year");

if (year) {
  year.textContent = new Date().getFullYear();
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
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function createProductCard(product) {
  const card = createElement("article", "product-card");
  const image = document.createElement("img");
  const fallbackImage = "/placeholder.svg";

  image.className = "product-image";
  image.alt = String(product.name || "Produit");
  image.loading = "lazy";
  image.src = safeImageUrl(product.image_url) || fallbackImage;
  image.onerror = () => {
    image.onerror = null;
    image.src = fallbackImage;
  };

  const content = createElement("div", "product-info");
  content.append(
    createElement("h3", "", product.name || "Produit sans nom"),
    createElement("p", "product-price", formatPrice(product.price)),
    createElement(
      "p",
      "product-description",
      product.description || "Aucune description disponible."
    ),
    createElement(
      "p",
      "product-seller",
      "Vendeur : " + (product.seller_name || "Utilisateur")
    )
  );

  const actions = createElement("div", "product-actions");
  const whatsappNumber = String(product.whatsapp || "").replace(/\D/g, "");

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

  const phone = String(product.phone || "").replace(/\D/g, "");
  if (phone) {
    const call = createElement("a", "call-btn", "Appeler");
    call.href = "tel:+" + phone;
    actions.appendChild(call);
  }

  const report = createElement("button", "call-btn", "Signaler");
  report.type = "button";
  report.addEventListener("click", async () => {
    const reason = window.prompt("Pourquoi signales-tu cette annonce ?");

    if (!reason || !reason.trim()) return;

    try {
      const response = await fetch(
        "/api/products/" + encodeURIComponent(product.id) + "/report",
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

function showMessage(text) {
  grid.replaceChildren(createElement("p", "empty-message", text));
}

async function loadProducts(search = "") {
  showMessage("Chargement des annonces...");

  try {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());

    const response = await fetch(
      "/api/products?" + params.toString(),
      {
        headers: { Accept: "application/json" },
        credentials: "same-origin"
      }
    );
    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Impossible de charger les annonces."
      );
    }

    const products = Array.isArray(result)
      ? result
      : result.products;

    if (!Array.isArray(products) || products.length === 0) {
      showMessage("Aucune annonce disponible pour le moment.");
      return;
    }

    grid.replaceChildren(...products.map(createProductCard));
  } catch (error) {
    console.error("Erreur de chargement :", error);
    showMessage("Impossible de charger les annonces. Réessaie plus tard.");
  }
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  loadProducts(searchInput.value);
});

loadProducts();
