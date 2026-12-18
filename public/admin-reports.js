"use strict";

const reportsTable = document.getElementById("reportsTable");
const message = document.getElementById("message");
const refreshButton = document.getElementById("refreshBtn");

function cell(text, className = "") {
  const element = document.createElement("td");
  element.textContent = text || "—";
  if (className) element.className = className;
  return element;
}

function actionButton(label, className, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", handler);
  return button;
}

async function updateReport(id, status) {
  const response = await fetch(
    `/api/admin/reports/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    }
  );
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Impossible de modifier le signalement.");
  }
}

async function updateBlock(id, blocked) {
  const response = await fetch(
    `/api/admin/users/${encodeURIComponent(id)}/block`,
    {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blocked })
    }
  );
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Impossible de modifier ce compte.");
  }
}

async function runAction(action) {
  try {
    await action();
    await loadReports();
  } catch (error) {
    message.textContent = error.message;
  }
}

async function loadReports() {
  message.textContent = "Chargement des signalements...";
  reportsTable.replaceChildren();

  try {
    const response = await fetch("/api/admin/reports", {
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    });

    if (response.status === 401 || response.status === 403) {
      window.location.href = "/admin.html";
      return;
    }

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Impossible de charger les signalements.");
    }

    if (!Array.isArray(result.reports) || result.reports.length === 0) {
      const row = document.createElement("tr");
      row.appendChild(cell("Aucun signalement enregistré."));
      row.firstChild.colSpan = 5;
      reportsTable.appendChild(row);
      message.textContent = "Aucun signalement.";
      return;
    }

    for (const report of result.reports) {
      const row = document.createElement("tr");
      row.appendChild(cell(
        `${report.product_name || "Annonce supprimée"} — ${report.reason}`,
        "report-reason"
      ));
      row.appendChild(cell(
        report.reporter_name
          ? `${report.reporter_name} (${report.reporter_email || "sans email"})`
          : "Compte supprimé"
      ));
      row.appendChild(cell(
        report.seller_name
          ? `${report.seller_name} (${report.seller_email || "sans email"})`
          : "Vendeur introuvable"
      ));
      row.appendChild(cell(report.status));

      const actionsCell = document.createElement("td");
      const actions = document.createElement("div");
      actions.className = "report-actions";

      if (report.seller_id) {
        const blocked = report.seller_is_blocked === true;
        actions.appendChild(actionButton(
          blocked ? "Débloquer le vendeur" : "Bloquer le vendeur",
          blocked ? "admin-button" : "admin-button danger",
          () => runAction(() => updateBlock(report.seller_id, !blocked))
        ));
      }

      if (report.status !== "resolved") {
        actions.appendChild(actionButton(
          "Résoudre",
          "admin-button",
          () => runAction(() => updateReport(report.id, "resolved"))
        ));
      }

      if (report.status !== "rejected") {
        actions.appendChild(actionButton(
          "Rejeter",
          "admin-button danger",
          () => runAction(() => updateReport(report.id, "rejected"))
        ));
      }

      actionsCell.appendChild(actions);
      row.appendChild(actionsCell);
      reportsTable.appendChild(row);
    }

    message.textContent = `${result.reports.length} signalement(s) affiché(s).`;
  } catch (error) {
    message.textContent = error.message;
    reportsTable.replaceChildren();
    const row = document.createElement("tr");
    const errorCell = cell("Erreur de chargement.");
    errorCell.colSpan = 5;
    row.appendChild(errorCell);
    reportsTable.appendChild(row);
  }
}

refreshButton.addEventListener("click", loadReports);
loadReports();
