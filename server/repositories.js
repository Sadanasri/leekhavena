const db = require('./db');
const { v4: uuidv4 } = require('uuid');

// ── Helpers ───────────────────────────────────────────────────────────────────
const today = () => {
  const d = new Date();
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
};

// ── Customers ─────────────────────────────────────────────────────────────────
const customerRepo = {
  findAll() {
    return db.prepare(`
      SELECT * FROM customers ORDER BY name ASC
    `).all();
  },

  findById(id) {
    return db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
  },

  search(q) {
    return db.prepare(
      `SELECT * FROM customers WHERE name LIKE ? ORDER BY name ASC`
    ).all(`%${q}%`);
  },

  create({ name, phone = null, address = null }) {
    const id = uuidv4();
    db.prepare(`
      INSERT INTO customers (id, name, phone, address, balance)
      VALUES (?, ?, ?, ?, 0)
    `).run(id, name.trim(), phone, address);
    return this.findById(id);
  },

  update(id, fields) {
    const cols = Object.keys(fields).map(k => `${k} = ?`).join(', ');
    const vals = [...Object.values(fields), new Date().toISOString().slice(0, 19).replace('T', ' '), id];
    db.prepare(`UPDATE customers SET ${cols}, updated_at = ? WHERE id = ?`).run(...vals);
    return this.findById(id);
  },

  delete(id) {
    return db.prepare('DELETE FROM customers WHERE id = ?').run(id);
  }
};

// ── Transactions ──────────────────────────────────────────────────────────────
const transactionRepo = {
  findAll({ limit = 50, offset = 0, date = null } = {}) {
    let sql = `SELECT t.*, c.name AS customer_name
               FROM transactions t
               LEFT JOIN customers c ON c.id = t.customer_id`;
    const params = [];
    if (date) {
      sql += ` WHERE date(t.created_at) = ?`;
      params.push(date);
    }
    sql += ` ORDER BY t.created_at DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);
    return db.prepare(sql).all(...params);
  },

  findByCustomer(customerId) {
    return db.prepare(`
      SELECT * FROM transactions
      WHERE customer_id = ?
      ORDER BY created_at DESC
    `).all(customerId);
  },

  create({ customer_id = null, type, amount, description = '' }) {
    const id = uuidv4();
    let balance_before = 0;
    let balance_after = 0;

    if (customer_id) {
      const customer = db.prepare('SELECT balance FROM customers WHERE id = ?').get(customer_id);
      if (!customer) throw new Error('Customer not found');
      balance_before = customer.balance;

      // Update customer balance
      if (type === 'sale_credit') {
        balance_after = balance_before + amount;
      } else if (type === 'payment') {
        balance_after = Math.max(0, balance_before - amount);
      } else {
        balance_after = balance_before;
      }

      db.prepare(`UPDATE customers SET balance = ?, updated_at = datetime('now','localtime') WHERE id = ?`)
        .run(balance_after, customer_id);
    }

    db.prepare(`
      INSERT INTO transactions (id, customer_id, type, amount, description, balance_before, balance_after)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, customer_id, type, amount, description, balance_before, balance_after);

    return this.findById(id);
  },

  findById(id) {
    return db.prepare(`
      SELECT t.*, c.name AS customer_name
      FROM transactions t
      LEFT JOIN customers c ON c.id = t.customer_id
      WHERE t.id = ?
    `).get(id);
  },

  // ── Dashboard summary ──────────────────────────────────────────────────────
  dailySummary(date = today()) {
    const rows = db.prepare(`
      SELECT type, SUM(amount) AS total, COUNT(*) AS count
      FROM transactions
      WHERE date(created_at) = ?
      GROUP BY type
    `).all(date);

    const summary = {
      date,
      totalSales: 0,
      cashSales: 0,
      creditSales: 0,
      payments: 0,
      transactionCount: 0
    };

    for (const r of rows) {
      summary.transactionCount += r.count;
      if (r.type === 'sale_cash')    { summary.cashSales   = r.total; summary.totalSales += r.total; }
      if (r.type === 'sale_credit')  { summary.creditSales = r.total; summary.totalSales += r.total; }
      if (r.type === 'payment')      { summary.payments    = r.total; }
    }

    // Total pending across all customers
    const pending = db.prepare('SELECT COALESCE(SUM(balance), 0) AS total FROM customers').get();
    summary.pendingBalance = pending.total;

    return summary;
  },

  weeklyReport() {
    return db.prepare(`
      SELECT date(created_at) AS date,
             SUM(CASE WHEN type IN ('sale_cash','sale_credit') THEN amount ELSE 0 END) AS sales,
             SUM(CASE WHEN type = 'payment' THEN amount ELSE 0 END) AS payments
      FROM transactions
      WHERE created_at >= datetime('now','-6 days','localtime')
      GROUP BY date(created_at)
      ORDER BY date ASC
    `).all();
  },

  monthlyReport() {
    return db.prepare(`
      SELECT strftime('%Y-%m', created_at) AS month,
             SUM(CASE WHEN type IN ('sale_cash','sale_credit') THEN amount ELSE 0 END) AS sales,
             SUM(CASE WHEN type = 'payment' THEN amount ELSE 0 END) AS payments
      FROM transactions
      GROUP BY month
      ORDER BY month ASC
    `).all();
  }
};

module.exports = { customerRepo, transactionRepo };
