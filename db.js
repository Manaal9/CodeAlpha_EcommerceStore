const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('store.db');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL, password TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, name TEXT, description TEXT, price REAL);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, user_id INTEGER, total REAL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS order_items (
  order_id INTEGER, product_id INTEGER, qty INTEGER, price REAL);
`);

if (db.prepare('SELECT COUNT(*) AS c FROM products').get().c === 0) {
  const add = db.prepare('INSERT INTO products (name, description, price) VALUES (?, ?, ?)');
  add.run('Wireless Mouse', 'Comfortable 2.4GHz mouse', 2500);
  add.run('Keyboard', 'Mechanical keyboard with backlight', 8500);
  add.run('Headphones', 'Over-ear headphones with mic', 6000);
  add.run('USB Drive 64GB', 'Fast USB 3.0 drive', 1800);
}
const more = [
  [5, 'Smart Watch', 'Fitness tracking smart watch', 12500],
  [6, 'Bluetooth Speaker', 'Portable speaker with deep bass', 7500],
  [7, 'Webcam', 'Full HD webcam for video calls', 9000],
  [8, 'Power Bank', '10000mAh fast charging power bank', 4500]
];
const insert = db.prepare('INSERT OR IGNORE INTO products (id, name, description, price) VALUES (?, ?, ?, ?)');
for (const p of more) insert.run(...p);
try { db.exec("ALTER TABLE orders ADD COLUMN payment TEXT DEFAULT 'cod'"); } catch {}
module.exports = db;