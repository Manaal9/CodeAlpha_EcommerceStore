const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const db = require('./db');

const app = express();
app.use(express.json());
app.use(express.static('public'));
app.use(session({
  secret: process.env.SESSION_SECRET || 'change-this-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax' }
}));

function requireLogin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Please login first' });
  next();
}

app.post('/api/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password || password.length < 6)
    return res.status(400).json({ error: 'Fill all fields (password 6+ characters)' });
  try {
    const r = db.prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)')
      .run(name, email, bcrypt.hashSync(password, 10));
    req.session.user = { id: Number(r.lastInsertRowid), name };
    res.json(req.session.user);
  } catch {
    res.status(400).json({ error: 'Email already registered' });
  }
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || ''));
  if (!u || !bcrypt.compareSync(String(password || ''), u.password))
    return res.status(401).json({ error: 'Wrong email or password' });
  req.session.user = { id: u.id, name: u.name };
  res.json(req.session.user);
});

app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get('/api/me', (req, res) => res.json(req.session.user || null));

app.get('/api/products', (req, res) =>
  res.json(db.prepare('SELECT * FROM products').all()));

app.get('/api/products/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(req.params.id));
  if (!p) return res.status(404).json({ error: 'Not found' });
  res.json(p);
});

app.post('/api/orders', requireLogin, (req, res) => {
  const items = req.body && req.body.items;
  if (!Array.isArray(items) || items.length === 0)
    return res.status(400).json({ error: 'Cart is empty' });

  const find = db.prepare('SELECT * FROM products WHERE id = ?');
  const lines = [];
  for (const i of items) {
    const p = find.get(Number(i.id));
    const qty = Number(i.qty);
    if (!p || !Number.isInteger(qty) || qty < 1 || qty > 99)
      return res.status(400).json({ error: 'Invalid item' });
    lines.push({ p, qty });
  }
  const total = lines.reduce((s, l) => s + l.p.price * l.qty, 0);

  db.exec('BEGIN');
  try {
        const payment = req.body.payment === 'card' ? 'card' : 'cod';
    const o = db.prepare('INSERT INTO orders (user_id, total, payment) VALUES (?, ?, ?)')
      .run(req.session.user.id, total, payment);
    const add = db.prepare('INSERT INTO order_items VALUES (?, ?, ?, ?)');
    for (const l of lines) add.run(o.lastInsertRowid, l.p.id, l.qty, l.p.price);
    db.exec('COMMIT');
    res.json({ orderId: Number(o.lastInsertRowid), total });
  } catch (e) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'Order failed' });
  }
});

app.get('/api/orders', requireLogin, (req, res) =>
  res.json(db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC')
    .all(req.session.user.id)));

app.listen(3000, () => console.log('Running on http://localhost:3000'));