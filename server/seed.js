/**
 * Seed script – populates the database with realistic demo data.
 * Run once: node seed.js
 */

const db  = require('./db');
const { v4: uuidv4 } = require('uuid');

function offset(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

console.log('🌱  Seeding LekhaVaani database...');

// ── Clear existing data ───────────────────────────────────────────────────────
db.exec('DELETE FROM transactions; DELETE FROM customers;');

// ── Sample customers ──────────────────────────────────────────────────────────
const customers = [
  { id: uuidv4(), name: 'Ravi Kumar',    phone: '9876543210', address: 'MG Road, Hyderabad' },
  { id: uuidv4(), name: 'Priya Sharma',  phone: '9123456789', address: 'Banjara Hills, Hyderabad' },
  { id: uuidv4(), name: 'Suresh Reddy',  phone: '9988776655', address: 'Kukatpally, Hyderabad' },
  { id: uuidv4(), name: 'Meena Devi',    phone: '9871234567', address: 'Ameerpet, Hyderabad' },
  { id: uuidv4(), name: 'Arjun Singh',   phone: '9765432109', address: 'Secunderabad' },
  { id: uuidv4(), name: 'Lakshmi Bai',   phone: '9654321098', address: 'LB Nagar, Hyderabad' },
  { id: uuidv4(), name: 'Venkat Rao',    phone: '9543210987', address: 'Uppal, Hyderabad' },
  { id: uuidv4(), name: 'Anjali Patel',  phone: '9432109876', address: 'Kompally, Hyderabad' },
];

const insertCustomer = db.prepare(
  'INSERT INTO customers (id, name, phone, address, balance, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)'
);

for (const c of customers) {
  insertCustomer.run(c.id, c.name, c.phone, c.address, offset(30), offset(0));
}

// ── Transactions helper ───────────────────────────────────────────────────────
const insertTxn = db.prepare(`
  INSERT INTO transactions (id, customer_id, type, amount, description, balance_before, balance_after, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const updateBalance = db.prepare('UPDATE customers SET balance = ? WHERE id = ?');
const getBalance    = (id) => db.prepare('SELECT balance FROM customers WHERE id = ?').get(id);

function addTxn(customerId, type, amount, description, daysAgo) {
  const id = uuidv4();
  let bal = customerId ? getBalance(customerId).balance : 0;
  let balAfter = bal;

  if (type === 'sale_credit') balAfter = bal + amount;
  if (type === 'payment')     balAfter = Math.max(0, bal - amount);

  if (customerId) updateBalance.run(balAfter, customerId);

  insertTxn.run(id, customerId, type, amount, description, bal, balAfter, offset(daysAgo));
  return id;
}

// ── Seed transactions (last 30 days) ─────────────────────────────────────────
const [ravi, priya, suresh, meena, arjun, lakshmi, venkat, anjali] = customers;

// Ravi's transactions
addTxn(ravi.id, 'sale_credit', 500, 'Rice and dal – 5kg each', 25);
addTxn(ravi.id, 'sale_credit', 300, 'Cooking oil 2L', 20);
addTxn(ravi.id, 'payment',     400, 'Partial payment by cash', 18);
addTxn(ravi.id, 'sale_credit', 250, 'Groceries – weekly', 10);
addTxn(ravi.id, 'sale_credit', 180, 'Soap, shampoo, biscuits', 5);

// Priya's transactions
addTxn(priya.id, 'sale_credit', 1200, 'Monthly grocery order', 28);
addTxn(priya.id, 'payment',     600,  'Half payment', 22);
addTxn(priya.id, 'sale_credit', 450,  'Vegetables and fruits', 14);
addTxn(priya.id, 'payment',     450,  'Full payment for last order', 7);

// Suresh's transactions
addTxn(suresh.id, 'sale_credit', 800, 'Beverages and snacks', 23);
addTxn(suresh.id, 'sale_credit', 350, 'Pulses and flour 5kg', 15);
addTxn(suresh.id, 'payment',     500, 'Cash payment', 10);
addTxn(suresh.id, 'sale_credit', 200, 'Tea, coffee, sugar 2kg', 3);

// Meena's transactions
addTxn(meena.id, 'sale_credit', 600, 'Monthly staples', 20);
addTxn(meena.id, 'payment',     600, 'Full payment in cash', 15);
addTxn(meena.id, 'sale_credit', 320, 'Cooking essentials', 8);

// Arjun's transactions
addTxn(arjun.id, 'sale_credit', 950, 'Party supplies – snacks and drinks', 12);
addTxn(arjun.id, 'payment',     500, 'Part payment by UPI', 6);

// Lakshmi's transactions
addTxn(lakshmi.id, 'sale_credit', 400, 'Weekly groceries', 7);
addTxn(lakshmi.id, 'sale_credit', 280, 'Spices and condiments', 2);

// Venkat's transactions (fully paid)
addTxn(venkat.id, 'sale_credit', 700, 'Bulk rice 10kg', 18);
addTxn(venkat.id, 'payment',     700, 'Full payment', 16);
addTxn(venkat.id, 'sale_credit', 350, 'Miscellaneous groceries', 4);

// Anjali's transactions
addTxn(anjali.id, 'sale_credit', 500, 'Baby products and groceries', 9);
addTxn(anjali.id, 'payment',     200, 'Partial payment', 5);

// Cash sales (no customer)
addTxn(null, 'sale_cash', 1500, 'Walk-in customer – bulk rice', 1);
addTxn(null, 'sale_cash', 850,  'Walk-in – assorted grocery', 1);
addTxn(null, 'sale_cash', 320,  'Cash sale – snacks and drinks', 0);
addTxn(null, 'sale_cash', 500,  'Cash sale – morning rush', 0);
addTxn(null, 'sale_cash', 240,  'Cash sale – evening customer', 0);
addTxn(null, 'sale_cash', 180,  'Cash sale – single item', 0);

console.log('✅  Seeding complete! Database ready.');
