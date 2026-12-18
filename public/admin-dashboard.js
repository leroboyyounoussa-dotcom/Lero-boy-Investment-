
"use strict";

const message = document.getElementById("admin-dashboard-message");
const logoutButton = document.getElementById("admin-logout");

const year = document.getElementById("year");

if (year) {
  year.textContent = new Date().getFullYear();
}

function showMessage(text, success = false) {
  message.textContent = text;
  message.style.color = success ? "#16a34a" : "#ef4444";
}

function setStat(id, value) {
  const element = document.getElementById(id);

  if (element) {
    const number = Number(value);
    element.textContent = Number.isFinite(number) ? number.toLocaleString("fr-FR") : "0";
  }
}

async function loadDashboard() {
  try {
    const response = await fetch("/api/admin/dashboard", {
      method: "GET",
      headers: {
        "Accept": "application/json"
      },
      credentials: "same-origin"
    });

    const result = await response.json();

    if (response.status === 401 || response.status === 403) {
      window.location.href = "/admin.html";
      return;
    }

    if (!response.ok) {
      throw new Error(
        result.message || "Impossible de charger le tableau de bord."
      );
    }

    const stats = result.stats || result;

    setStat(
      "total-users",
      stats.totalUsers ?? stats.total_users ?? stats.users
    );

    setStat(
      "total-products",
      stats.totalProducts ?? stats.total_products ?? stats.products
    );

    setStat(
      "pending-products",
      stats.pendingProducts ?? stats.pending_products ?? stats.pending
    );

    setStat(
      "total-reports",
      stats.totalReports ?? stats.total_reports ??
        stats.pendingReports ?? stats.reports
    );

    showMessage("Statistiques chargées.", true);

  } catch (error) {
    console.error("Erreur tableau de bord :", error);
    showMessage(
      error.message || "Erreur de chargement des statistiques."
    );
  }
}

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;

    try {
      const response = await fetch("/api/admin/logout", {
        method: "POST",
        headers: {
          "Accept": "application/json"
        },
        credentials: "same-origin"
      });

      if (!response.ok) {
        throw new Error("La déconnexion a échoué.");
      }

      window.location.href = "/admin.html";

    } catch (error) {
      console.error(error);
      showMessage("Impossible de se déconnecter. Réessaie.");
      logoutButton.disabled = false;
    }
  });
}

loadDashboard();
