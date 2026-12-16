
const express = require("express");
const bcrypt = require("bcryptjs");
const { Pool } = require("pg");
const rateLimit = require("express-rate-limit");

const router = express.Router();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === "production"
    ? { rejectUnauthorized: true }
    : false
});

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { error: "Trop de tentatives. Réessaie plus tard." }
});

function requireUser(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({
      error: "Connexion obligatoire."
    });
  }
  next();
}

router.post("/register", async (req, res) => {
  try {
    const {
      email,
      fullName,
      whatsapp,
      phone,
      password
    } = req.body;

    if (!email || !fullName || !whatsapp ||
        !phone || !password) {
      return res.status(400).json({
        error: "Tous les champs sont obligatoires."
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();

    if (!/^[^\s@]+@gmail\.com$/i.test(cleanEmail)) {
      return res.status(400).json({
        error: "Utilise une adresse Gmail valide."
      });
    }

    if (String(password).length < 12) {
      return res.status(400).json({
        error: "Le mot de passe doit contenir au moins 12 caractères."
      });
    }

    if (String(fullName).trim().length > 150) {
      return res.status(400).json({
        error: "Nom trop long."
      });
    }

    const existing = await pool.query(
      "SELECT id FROM users WHERE email = $1",
      [cleanEmail]
    );

    if (existing.rows.length) {
      return res.status(409).json({
        error: "Cette adresse Gmail est déjà utilisée."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users
       (email, full_name, whatsapp, phone, password_hash)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, email, full_name, whatsapp, phone, role`,
      [
        cleanEmail,
        String(fullName).trim(),
        String(whatsapp).trim(),
        String(phone).trim(),
        passwordHash
      ]
    );

    req.session.regenerate((err) => {
      if (err) {
        return res.status(500).json({
          error: "Erreur de session."
        });
      }

      req.session.userId = result.rows[0].id;

      res.status(201).json({
        message: "Compte créé avec succès.",
        user: result.rows[0]
      });
    });

  } catch (error) {
    console.error("Register error:", error.message);

    res.status(500).json({
      error: "Impossible de créer le compte."
    });
  }
});

router.post("/login", loginLimit, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: "Gmail et mot de passe obligatoires."
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();

    const result = await pool.query(
      `SELECT id, email, full_name, whatsapp, phone,
              password_hash, is_blocked
       FROM users WHERE email = $1`,
      [cleanEmail]
    );

    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(
      String(password),
      user.password_hash
    ))) {
      return res.status(401).json({
        error: "Identifiants incorrects."
      });
    }

    if (user.is_blocked) {
      return res.status(403).json({
        error: "Ce compte est bloqué."
      });
    }

    req.session.regenerate((err) => {
      if (err) {
        return res.status(500).json({
          error: "Erreur de session."
        });
      }

      req.session.userId = user.id;

      res.json({
        message: "Connexion réussie.",
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name,
          whatsapp: user.whatsapp,
          phone: user.phone
        }
      });
    });

  } catch (error) {
    console.error("Login error:", error.message);

    res.status(500).json({
      error: "Erreur de connexion."
    });
  }
});

router.get("/me", requireUser, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email, full_name, whatsapp, phone, role
       FROM users WHERE id = $1 AND is_blocked = FALSE`,
      [req.session.userId]
    );

    if (!result.rows.length) {
      return res.status(401).json({
        error: "Session invalide."
      });
    }

    res.json({ user: result.rows[0] });

  } catch (error) {
    res.status(500).json({
      error: "Impossible de charger le profil."
    });
  }
});

router.post("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({
        error: "Déconnexion impossible."
      });
    }

    res.clearCookie("lero_boy_session");
    res.json({ message: "Déconnexion réussie." });
  });
});

module.exports = router;
