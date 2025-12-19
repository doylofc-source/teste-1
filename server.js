const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const session = require('express-session');
const multer = require('multer');
const path = require('path');

const app = express();

/* ===== CONFIG ===== */
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

app.use(session({
  secret: 'site_games_secret',
  resave: false,
  saveUninitialized: false
}));

/* ===== DATABASE ===== */
const db = new sqlite3.Database('./database.db');

/* ===== UPLOAD ===== */
const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

/* ===== TABLES ===== */
db.serialize(() => {

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      senha TEXT NOT NULL,
      tipo TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS games (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      descricao TEXT,
      preco REAL,
      arquivo TEXT
    )
  `);

  // ADMIN PADRÃO
  bcrypt.hash('16042011Ro', 10, (err, hash) => {
    db.run(`
      INSERT OR IGNORE INTO users (nome,email,senha,tipo)
      VALUES ('administrador001','admin@admin.com',?, 'admin')
    `, [hash]);
  });
});

/* ===== MIDDLEWARE ===== */
function isAdmin(req, res, next) {
  if (req.session.user && req.session.user.tipo === 'admin') return next();
  res.redirect('/views/login.html');
}

/* ===== AUTH ===== */
app.post('/register', (req, res) => {
  const { nome, email, senha } = req.body;

  bcrypt.hash(senha, 10, (err, hash) => {
    db.run(
      `INSERT INTO users VALUES (NULL,?,?,?,?)`,
      [nome, email, hash, 'user'],
      err => {
        if (err) return res.send('Email já cadastrado');
        res.redirect('/views/login.html');
      }
    );
  });
});

app.post('/login', (req, res) => {
  const { email, senha } = req.body;

  db.get(`SELECT * FROM users WHERE email=?`, [email], (err, user) => {
    if (!user) return res.send('Usuário não encontrado');

    bcrypt.compare(senha, user.senha, (err, ok) => {
      if (!ok) return res.send('Senha incorreta');

      req.session.user = user;
      user.tipo === 'admin'
        ? res.redirect('/views/admin/dashboard.html')
        : res.redirect('/views/home.html');
    });
  });
});

/* ===== GAMES ===== */
app.post('/admin/game', isAdmin, upload.single('arquivo'), (req, res) => {
  const { nome, descricao, preco } = req.body;

  db.run(
    `INSERT INTO games VALUES (NULL,?,?,?,?)`,
    [nome, descricao, preco, req.file.filename],
    () => res.redirect('/views/admin/games.html')
  );
});

app.get('/games', (req, res) => {
  db.all(`SELECT * FROM games`, (err, rows) => {
    res.json(rows);
  });
});

/* ===== USERS (ADMIN) ===== */
app.get('/admin/users', isAdmin, (req, res) => {
  db.all(
    `SELECT id, nome, email, tipo FROM users`,
    (err, rows) => {
      if (err) return res.json([]);
      res.json(rows);
    }
  );
});

app.post('/admin/users/delete/:id', isAdmin, (req, res) => {
  db.run(
    `DELETE FROM users WHERE id=? AND tipo!='admin'`,
    [req.params.id],
    () => res.redirect('/views/admin/users.html')
  );
});

/* ===== SERVER ===== */
app.listen(3000, () => {
  console.log('Servidor rodando: http://localhost:3000');
});