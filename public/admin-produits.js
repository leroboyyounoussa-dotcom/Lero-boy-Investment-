"use strict";

const productsTable = document.getElementById("productsTable");
const message = document.getElementById("message");
const refreshButton = document.getElementById("refreshBtn");

function formatPrice(value) {
  const price = Number(value);
  return Number.isFinite(price)
    ? new Intl.NumberFormat("fr-FR").format(price) + " FCFA"
    : "—";
}

function setMessage(text, success = false) {
  message.textContent = text;
  message.style.color = success ? "#55d98b" : "";
}

async function updateStatus(product, status, button) {
  button.disabled = true;

  try {
    const response = await fetch(
      "/api/admin/products/" + encodeURIComponent(product.id) + "/status",
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        credentials: "same-origin",
        body: JSON.stringify({ status })
      }
    );
    const result = await response.json();

    if (response.status === 401 || response.status === 403) {
      window.location.href = "/admin.html";
      return;
    }

    if (!response.ok) {
      throw new Error(result.error || "La modification a échoué.");
    }

    setMessage("Statut de l'annonce modifié.", true);
    await loadProducts();
  } catch (error) {
    setMessage(error.message || "Impossible de modifier l'annonce.");
    button.disabled = false;
  }
}

function createProductRow(product) {
  const row = document.createElement("tr");
  const values = [
    product.name || "Produit sans nom",
    formatPrice(product.price),
    product.email || "Non renseigné"
  ];

  values.forEach((value) => {
    const cell = document.createElement("td");
    cell.textContent = value;
    row.appendChild(cell);
  });

  const statusCell = document.createElement("td");
  const status = document.createElement("span");
  status.className = "status";

  if (product.status === "published") {
    status.textContent = "Publié";
    status.classList.add("status-approved");
  } else if (product.status === "hidden") {
    status.textContent = "Masqué";
    status.classList.add("status-pending");
  } else {
    status.textContent = "Supprimé";
    status.classList.add("status-rejected");
  }
  statusCell.appendChild(status);

  const actionCell = document.createElement("td");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "admin-button";
  const nextStatus =
    product.status === "published" ? "hidden" : "published";
  button.textContent =
    product.status === "published" ? "Masquer" : "Publier";
  button.addEventListener("click", () => {
    updateStatus(product, nextStatus, button);
  });
  actionCell.appendChild(button);

  row.append(statusCell, actionCell);
  return row;
}

async function loadProducts() {
  setMessage("Chargement des produits...");
  productsTable.replaceChildren();

  try {
    const response = await fetch("/api/admin/products", {
      headers: { Accept: "application/json" },
      credentials: "same-origin"
    });

    if (response.status === 401 || response.status === 403) {
      window.location.href = "/admin.html";
      return;
    }

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Impossible de charger les produits.");
    }

    const products = Array.isArray(result)
      ? result
      : result.products;

    if (!Array.isArray(products) || products.length === 0) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 5;
      cell.textContent = "Aucun produit trouvé.";
      row.appendChild(cell);
      productsTable.appendChild(row);
      setMessage("Aucun produit trouvé.", true);
      return;
    }

    productsTable.replaceChildren(...products.map(createProductRow));
    setMessage(products.length + " produit(s) affiché(s).", true);
  } catch (error) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 5;
    cell.textContent = "Erreur de chargement.";
    row.appendChild(cell);
    productsTable.replaceChildren(row);
    setMessage(error.message || "Erreur de chargement.");
  }
}

refreshButton.addEventListener("click", loadProducts);
loadProducts();
