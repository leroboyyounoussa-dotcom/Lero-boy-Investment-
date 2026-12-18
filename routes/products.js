
const express = require("express");
const { Pool } = require("pg");
const rateLimit = require("express-rate-limit");

const router = express.Router();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === "production"
    ? { rejectUnauthorized: true }
    : false
});

function requireUser(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({
      error: "Connecte-toi pour effectuer cette action."
    });
  }
  next();
}

const reportLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: { error: "Trop de signalements. Réessaie plus tard." }
});

// Afficher les produits publics
router.get("/", async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const category = req.query.category
      ? Number(req.query.category)
      : null;

    const result = await pool.query(
      `SELECT p.id, p.name, p.image_url, p.price,
              p.description, p.seller_name,
              p.whatsapp, p.phone, p.views,
              p.created_at, c.name AS category
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.status = 'published'
       AND ($1 = '' OR p.name ILIKE '%' || $1 || '%'
            OR p.description ILIKE '%' || $1 || '%')
       AND ($2::bigint IS NULL OR p.category_id = $2)
       ORDER BY p.created_at DESC
       LIMIT 100`,
      [search, category]
    );

    res.json({
      count: result.rows.length,
      products: result.rows
    });

  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      error: "Impossible de charger les produits."
    });
  }
});

// Publier un produit
router.post("/", requireUser, async (req, res) => {
  try {
    const {
      name,
      imageUrl,
      price,
      description,
      category,
      categoryId,
      whatsapp,
      phone
    } = req.body;

    if (!name || !imageUrl || price === undefined ||
        !description || !whatsapp || !phone) {
      return res.status(400).json({
        error: "Tous les champs sont obligatoires."
      });
    }

    const amount = Number(price);

    if (!Number.isFinite(amount) || amount < 0) {
      return res.status(400).json({
        error: "Prix invalide."
      });
    }

    if (String(imageUrl).length > 2048 ||
        !/^https:\/\//i.test(imageUrl)) {
      return res.status(400).json({
        error: "Adresse HTTPS de photo invalide."
      });
    }

    if (String(name).length > 180 ||
        String(description).length > 5000) {
      return res.status(400).json({
        error: "Les informations sont trop longues."
      });
    }

    const userResult = await pool.query(
      `SELECT full_name, whatsapp, phone, is_blocked
       FROM users WHERE id = $1`,
      [req.session.userId]
    );

    const user = userResult.rows[0];

    if (!user || user.is_blocked) {
      return res.status(403).json({
        error: "Compte non autorisé."
      });
    }

    let resolvedCategoryId =
      categoryId === undefined || categoryId === null
        ? null
        : Number(categoryId);

    if (category) {
      const categoryResult = await pool.query(
        "SELECT id FROM categories WHERE name = $1",
        [String(category).trim()]
      );

      if (!categoryResult.rows.length) {
        return res.status(400).json({
          error: "Catégorie introuvable."
        });
      }

      resolvedCategoryId = categoryResult.rows[0].id;
    }

    const result = await pool.query(
      `INSERT INTO products
       (user_id, category_id, name, image_url,
        price, description, seller_name, whatsapp, phone)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        req.session.userId,
        resolvedCategoryId,
        String(name).trim(),
        imageUrl,
        amount,
        String(description).trim(),
        user.full_name,
        String(whatsapp).trim(),
        String(phone).trim()
      ]
    );

    res.status(201).json({
      message: "Produit publié gratuitement.",
      product: result.rows[0]
    });

  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      error: "Publication impossible."
    });
  }
});

// Voir ses annonces
router.get("/my", requireUser, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM products
       WHERE user_id = $1 AND status != 'deleted'
       ORDER BY created_at DESC`,
      [req.session.userId]
    );

    res.json({ products: result.rows });

  } catch (error) {
    res.status(500).json({
      error: "Impossible de charger tes annonces."
    });
  }
});

// Catégories disponibles pour les formulaires publics
router.get("/categories", async (req, res) => {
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

router.post("/:id/report", requireUser, reportLimit, async (req, res) => {
  const productId = Number(req.params.id);
  const reason = String(req.body.reason || "").trim();

  if (!Number.isSafeInteger(productId) || productId <= 0 ||
      !reason || reason.length > 1000) {
    return res.status(400).json({
      error: "Identifiant ou motif de signalement invalide."
    });
  }

  try {
    const productResult = await pool.query(
      `SELECT user_id
       FROM products
       WHERE id = $1 AND status = 'published'`,
      [productId]
    );

    if (!productResult.rows.length) {
      return res.status(404).json({
        error: "Annonce introuvable."
      });
    }

    if (String(productResult.rows[0].user_id) ===
        String(req.session.userId)) {
      return res.status(400).json({
        error: "Tu ne peux pas signaler ta propre annonce."
      });
    }

    await pool.query(
      `INSERT INTO reports (reporter_id, product_id, reason)
       VALUES ($1, $2, $3)`,
      [req.session.userId, productId, reason]
    );

    res.status(201).json({
      message: "Signalement envoyé à l'administrateur."
    });
  } catch (error) {
    console.error("Report error:", error.message);
    res.status(500).json({
      error: "Impossible d'envoyer le signalement."
    });
  }
});

// Consulter un produit
router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        error: "Identifiant invalide."
      });
    }

    const result = await pool.query(
      `UPDATE products
       SET views = views + 1
       WHERE id = $1 AND status = 'published'
       RETURNING *`,
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        error: "Produit introuvable."
      });
    }

    res.json({ product: result.rows[0] });

  } catch (error) {
    res.status(500).json({
      error: "Impossible de charger le produit."
    });
  }
});

// Modifier son annonce
router.put("/:id", requireUser, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, imageUrl, price, description,
            categoryId, whatsapp, phone } = req.body;

    if (!Number.isSafeInteger(id) || id <= 0 ||
        !name || !imageUrl || !description ||
        price === undefined || !whatsapp || !phone) {
      return res.status(400).json({
        error: "Informations invalides."
      });
    }

    const amount = Number(price);

    if (!Number.isFinite(amount) || amount < 0 ||
        !/^https:\/\//i.test(imageUrl) ||
        String(imageUrl).length > 2048 ||
        String(name).length > 180 ||
        String(description).length > 5000) {
      return res.status(400).json({
        error: "Données du produit invalides."
      });
    }

    const result = await pool.query(
      `UPDATE products
       SET name=$1, image_url=$2, price=$3,
           description=$4, category_id=$5,
           whatsapp=$6, phone=$7, updated_at=NOW()
       WHERE id=$8 AND user_id=$9 AND status != 'deleted'
       RETURNING *`,
      [
        String(name).trim(),
        imageUrl,
        amount,
        String(description).trim(),
        categoryId ? Number(categoryId) : null,
        String(whatsapp).trim(),
        String(phone).trim(),
        id,
        req.session.userId
      ]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        error: "Annonce introuvable ou non autorisée."
      });
    }

    res.json({
      message: "Annonce modifiée.",
      product: result.rows[0]
    });

  } catch (error) {
    res.status(500).json({
      error: "Modification impossible."
    });
  }
});

// Supprimer sa propre annonce
router.delete("/:id", requireUser, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        error: "Identifiant invalide."
      });
    }

    const result = await pool.query(
      `UPDATE products
       SET status = 'deleted', updated_at = NOW()
       WHERE id = $1 AND user_id = $2
       AND status != 'deleted'
       RETURNING id`,
      [id, req.session.userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        error: "Annonce introuvable ou non autorisée."
      });
    }

    res.json({
      message: "Annonce supprimée."
    });

  } catch (error) {
    res.status(500).json({
      error: "Suppression impossible."
    });
  }
});

module.exports = router;
