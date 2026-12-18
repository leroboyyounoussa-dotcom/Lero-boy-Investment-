
const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { Pool } = require("pg");
const rateLimit = require("express-rate-limit");

const router = express.Router();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === "production"
    ? { rejectUnauthorized: true }
    : false
});

const adminLoginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: {
    error: "Trop de tentatives administrateur."
  }
});

function safeCompare(a, b) {
  const first = Buffer.from(String(a));
  const second = Buffer.from(String(b));

  return first.length === second.length &&
    crypto.timingSafeEqual(first, second);
}

async function requireAdmin(req, res, next) {
  try {
    if (!req.session.adminAuthenticated ||
        !req.session.adminUserId) {
      return res.status(403).json({
        error: "Accès administrateur refusé."
      });
    }

    const result = await pool.query(
      `SELECT id, email, role
       FROM users
       WHERE id = $1
       AND email = $2
       AND role = 'admin'
       AND is_blocked = FALSE`,
      [
        req.session.adminUserId,
        process.env.ADMIN_EMAIL.toLowerCase()
      ]
    );

    if (!result.rows.length) {
      return req.session.destroy(() => {
        res.status(403).json({
          error: "Session administrateur invalide."
        });
      });
    }

    next();

  } catch (error) {
    res.status(500).json({
      error: "Erreur de vérification."
    });
  }
}

// Connexion administrateur
router.post("/login", adminLoginLimit, async (req, res) => {
  try {
    const { email, password, adminKey } = req.body;

    if (!email || !password || !adminKey) {
      return res.status(400).json({
        error: "Tous les identifiants sont obligatoires."
      });
    }

    const adminEmail = process.env.ADMIN_EMAIL;
    const passwordHash = process.env.ADMIN_PASSWORD_HASH;
    const keyHash = process.env.ADMIN_KEY_HASH;

    if (
      !safeCompare(
        String(email).trim().toLowerCase(),
        adminEmail.toLowerCase()
      )
    ) {
      return res.status(401).json({
        error: "Identifiants administrateur incorrects."
      });
    }

    const passwordValid = await bcrypt.compare(
      String(password),
      passwordHash
    );

    const keyValid = await bcrypt.compare(
      String(adminKey),
      keyHash
    );

    if (!passwordValid || !keyValid) {
      return res.status(401).json({
        error: "Identifiants administrateur incorrects."
      });
    }

    const result = await pool.query(
      `SELECT id, email FROM users
       WHERE email = $1
       AND role = 'admin'
       AND is_blocked = FALSE`,
      [adminEmail.toLowerCase()]
    );

    if (!result.rows.length) {
      return res.status(403).json({
        error: "Compte administrateur non configuré."
      });
    }

    req.session.regenerate((err) => {
      if (err) {
        return res.status(500).json({
          error: "Erreur de session."
        });
      }

      req.session.adminAuthenticated = true;
      req.session.adminUserId = result.rows[0].id;

      res.json({
        message: "Connexion administrateur réussie."
      });
    });

  } catch (error) {
    console.error("Admin login:", error.message);

    res.status(500).json({
      error: "Erreur de connexion administrateur."
    });
  }
});

// Déconnexion administrateur
router.post("/logout", requireAdmin, (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({
        error: "Déconnexion impossible."
      });
    }

    res.clearCookie("lero_boy_session");

    res.json({
      message: "Déconnexion administrateur réussie."
    });
  });
});

// Tableau de bord
router.get("/dashboard", requireAdmin, async (req, res) => {
  try {
    const [users, products, visitors, reports] =
      await Promise.all([
        pool.query("SELECT COUNT(*) FROM users"),
        pool.query(
          "SELECT COUNT(*) FROM products WHERE status = 'published'"
        ),
        pool.query("SELECT COUNT(*) FROM visitor_events"),
        pool.query(
          "SELECT COUNT(*) FROM reports WHERE status = 'pending'"
        )
      ]);

    res.json({
      totalUsers: Number(users.rows[0].count),
      totalProducts: Number(products.rows[0].count),
      totalVisitors: Number(visitors.rows[0].count),
      pendingReports: Number(reports.rows[0].count)
    });

  } catch (error) {
    res.status(500).json({
      error: "Statistiques indisponibles."
    });
  }
});

// Liste des utilisateurs
router.get("/users", requireAdmin, async (req, res) => {
  const result = await pool.query(
    `SELECT id, email, full_name, whatsapp,
            phone, role, is_blocked, created_at
     FROM users ORDER BY created_at DESC
     LIMIT 500`
  );

  res.json({ users: result.rows });
});

// Bloquer ou débloquer un utilisateur
router.patch("/users/:id/block", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const blocked = req.body.blocked;

  if (!Number.isSafeInteger(id) || id <= 0 ||
      typeof blocked !== "boolean") {
    return res.status(400).json({
      error: "Paramètres invalides."
    });
  }

  const result = await pool.query(
    `UPDATE users
     SET is_blocked = $1
     WHERE id = $2 AND role != 'admin'
     RETURNING id, is_blocked`,
    [blocked, id]
  );

  if (!result.rows.length) {
    return res.status(404).json({
      error: "Utilisateur introuvable ou protégé."
    });
  }

  res.json({
    message: blocked ? "Compte bloqué." : "Compte débloqué.",
    user: result.rows[0]
  });
});

// Liste des annonces
router.get("/products", requireAdmin, async (req, res) => {
  const result = await pool.query(
    `SELECT p.*, u.email
     FROM products p
     JOIN users u ON u.id = p.user_id
     ORDER BY p.created_at DESC
     LIMIT 500`
  );

  res.json({ products: result.rows });
});

// Modifier le statut d'une annonce
router.patch("/products/:id/status", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body;

  if (!Number.isSafeInteger(id) || id <= 0 ||
      !["published", "hidden", "deleted"].includes(status)) {
    return res.status(400).json({
      error: "Paramètres invalides."
    });
  }

  const result = await pool.query(
    `UPDATE products
     SET status = $1, updated_at = NOW()
     WHERE id = $2
     RETURNING id, status`,
    [status, id]
  );

  if (!result.rows.length) {
    return res.status(404).json({
      error: "Annonce introuvable."
    });
  }

  res.json({
    message: "Statut de l'annonce modifié.",
    product: result.rows[0]
  });
});

// Lister les catégories
router.get("/categories", requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name FROM categories ORDER BY name ASC"
    );

    res.json({ categories: result.rows });
  } catch (error) {
    res.status(500).json({
      error: "Impossible de charger les catégories."
    });
  }
});

// Modifier les catégories
router.post("/categories", requireAdmin, async (req, res) => {
  const name = String(req.body.name || "").trim();

  if (!name || name.length > 100) {
    return res.status(400).json({
      error: "Nom de catégorie invalide."
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO categories (name)
       VALUES ($1)
       RETURNING *`,
      [name]
    );

    res.status(201).json({
      message: "Catégorie ajoutée.",
      category: result.rows[0]
    });

  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        error: "Cette catégorie existe déjà."
      });
    }

    res.status(500).json({
      error: "Impossible d'ajouter la catégorie."
    });
  }
});

// Voir les signalements
router.get("/reports", requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.id, r.reason, r.status, r.created_at,
              reporter.full_name AS reporter_name,
              reporter.email AS reporter_email,
              p.id AS product_id, p.name AS product_name,
              seller.id AS seller_id,
              seller.full_name AS seller_name,
              seller.email AS seller_email,
              seller.is_blocked AS seller_is_blocked
       FROM reports r
       LEFT JOIN users reporter ON reporter.id = r.reporter_id
       LEFT JOIN products p ON p.id = r.product_id
       LEFT JOIN users seller ON seller.id = p.user_id
       ORDER BY r.created_at DESC
       LIMIT 500`
    );

    res.json({ reports: result.rows });
  } catch (error) {
    res.status(500).json({
      error: "Impossible de charger les signalements."
    });
  }
});

router.patch("/reports/:id/status", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body;

  if (!Number.isSafeInteger(id) || id <= 0 ||
      !["pending", "resolved", "rejected"].includes(status)) {
    return res.status(400).json({
      error: "Paramètres invalides."
    });
  }

  try {
    const result = await pool.query(
      `UPDATE reports
       SET status = $1
       WHERE id = $2
       RETURNING id, status`,
      [status, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        error: "Signalement introuvable."
      });
    }

    res.json({
      message: "Statut du signalement mis à jour.",
      report: result.rows[0]
    });
  } catch (error) {
    res.status(500).json({
      error: "Impossible de mettre à jour le signalement."
    });
  }
});

// Modifier les paramètres du site
router.put("/settings", requireAdmin, async (req, res) => {
  const { key, value } = req.body;

  const allowed = [
    "site_name",
    "site_slogan",
    "site_logo"
  ];

  if (!allowed.includes(key) ||
      typeof value !== "string" ||
      value.length > 1000) {
    return res.status(400).json({
      error: "Paramètre non autorisé."
    });
  }

  await pool.query(
    `INSERT INTO site_settings
     (setting_key, setting_value, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (setting_key)
     DO UPDATE SET setting_value = EXCLUDED.setting_value,
                   updated_at = NOW()`,
    [key, value]
  );

  res.json({
    message: "Paramètres enregistrés."
  });
});

module.exports = router;
