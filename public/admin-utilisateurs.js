
const usersTable = document.getElementById("usersTable");
const message = document.getElementById("message");
const refreshBtn = document.getElementById("refreshBtn");

async function loadUsers() {
  message.textContent = "Chargement des utilisateurs...";
  usersTable.innerHTML = "";

  try {
    const response = await fetch("/api/admin/users", {
      credentials: "same-origin"
    });

    if (response.status === 401 || response.status === 403) {
      window.location.href = "/admin.html";
      return;
    }

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Impossible de charger les utilisateurs.");
    }

    const users = Array.isArray(result)
      ? result
      : result.users || [];

    if (users.length === 0) {
      usersTable.innerHTML = `
        <tr>
          <td colspan="5">Aucun utilisateur trouvé.</td>
        </tr>
      `;
      message.textContent = "Aucun utilisateur enregistré.";
      return;
    }

    usersTable.innerHTML = "";

    users.forEach(user => {
      const row = document.createElement("tr");

      const name = document.createElement("td");
      name.textContent = user.full_name || user.fullName || "Sans nom";

      const email = document.createElement("td");
      email.textContent = user.email || "Non renseigné";

      const whatsapp = document.createElement("td");
      whatsapp.textContent = user.whatsapp || "Non renseigné";

      const status = document.createElement("td");
      const blocked = user.is_blocked === true || user.is_blocked === "true";

      status.textContent = blocked ? "Bloqué" : "Actif";
      status.className = blocked ? "status-blocked" : "status-active";

      const actionCell = document.createElement("td");
      const button = document.createElement("button");

      button.type = "button";
      button.className = blocked
        ? "admin-button"
        : "admin-button danger";

      button.textContent = blocked ? "Débloquer" : "Bloquer";

      button.addEventListener("click", async () => {
        await toggleUser(user.id, !blocked);
      });

      actionCell.appendChild(button);

      row.append(name, email, whatsapp, status, actionCell);
      usersTable.appendChild(row);
    });

    message.textContent = `${users.length} utilisateur(s) affiché(s).`;

  } catch (error) {
    message.textContent = error.message;
    usersTable.innerHTML = `
      <tr>
        <td colspan="5">Erreur de chargement.</td>
      </tr>
    `;
  }
}

async function toggleUser(userId, block) {
  const action = block ? "bloquer" : "débloquer";

  if (!confirm(`Veux-tu vraiment ${action} cet utilisateur ?`)) {
    return;
  }

  try {
    const response = await fetch(
      `/api/admin/users/${encodeURIComponent(userId)}/block`,
      {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ blocked: block })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Cette opération a échoué.");
    }

    message.textContent = `Utilisateur ${block ? "bloqué" : "débloqué"} avec succès.`;

    await loadUsers();

  } catch (error) {
    message.textContent = error.message;
  }
}

refreshBtn.addEventListener("click", loadUsers);

loadUsers();
