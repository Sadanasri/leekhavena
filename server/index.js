const express = require('express');
const cors    = require('cors');
const path    = require('path');
const { customerRepo, transactionRepo } = require('./repositories');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Helper: wrap async routes ─────────────────────────────────────────────────
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ── Customer Routes ───────────────────────────────────────────────────────────
app.get('/api/customers', wrap((req, res) => {
  const { q } = req.query;
  const data   = q ? customerRepo.search(q) : customerRepo.findAll();
  res.json({ success: true, data });
}));

app.get('/api/customers/:id', wrap((req, res) => {
  const c = customerRepo.findById(req.params.id);
  if (!c) return res.status(404).json({ success: false, message: 'Customer not found' });
  const transactions = transactionRepo.findByCustomer(req.params.id);
  res.json({ success: true, data: { ...c, transactions } });
}));

app.post('/api/customers', wrap((req, res) => {
  const { name, phone, address } = req.body;
  if (!name) return res.status(400).json({ success: false, message: 'Name is required' });
  const customer = customerRepo.create({ name, phone, address });
  res.status(201).json({ success: true, data: customer });
}));

app.put('/api/customers/:id', wrap((req, res) => {
  const { name, phone, address } = req.body;
  const c = customerRepo.findById(req.params.id);
  if (!c) return res.status(404).json({ success: false, message: 'Customer not found' });
  const updated = customerRepo.update(req.params.id, { name, phone, address });
  res.json({ success: true, data: updated });
}));

app.delete('/api/customers/:id', wrap((req, res) => {
  customerRepo.delete(req.params.id);
  res.json({ success: true, message: 'Customer deleted' });
}));

// ── Transaction Routes ────────────────────────────────────────────────────────
app.get('/api/transactions', wrap((req, res) => {
  const { limit = 50, offset = 0, date } = req.query;
  const data = transactionRepo.findAll({ limit: +limit, offset: +offset, date });
  res.json({ success: true, data });
}));

app.get('/api/transactions/:id', wrap((req, res) => {
  const t = transactionRepo.findById(req.params.id);
  if (!t) return res.status(404).json({ success: false, message: 'Transaction not found' });
  res.json({ success: true, data: t });
}));

app.post('/api/transactions', wrap((req, res) => {
  const { customer_id, type, amount, description } = req.body;

  if (!type)   return res.status(400).json({ success: false, message: 'Type is required' });
  if (!amount) return res.status(400).json({ success: false, message: 'Amount is required' });

  const VALID_TYPES = ['sale_cash', 'sale_credit', 'payment', 'expense'];
  if (!VALID_TYPES.includes(type)) {
    return res.status(400).json({ success: false, message: `Invalid type. Use one of: ${VALID_TYPES.join(', ')}` });
  }

  if (['sale_credit', 'payment'].includes(type) && !customer_id) {
    return res.status(400).json({ success: false, message: 'customer_id is required for credit/payment' });
  }

  const txn = transactionRepo.create({ customer_id, type, amount: +amount, description });
  res.status(201).json({ success: true, data: txn });
}));

// ── Report Routes ─────────────────────────────────────────────────────────────
app.get('/api/reports/daily', wrap((req, res) => {
  const { date } = req.query;
  const data = transactionRepo.dailySummary(date);
  res.json({ success: true, data });
}));

app.get('/api/reports/weekly', wrap((req, res) => {
  res.json({ success: true, data: transactionRepo.weeklyReport() });
}));

app.get('/api/reports/monthly', wrap((req, res) => {
  res.json({ success: true, data: transactionRepo.monthlyReport() });
}));

// ── Serve React build in production ──────────────────────────────────────────
const clientBuild = path.join(__dirname, '..', 'client', 'build');
app.use(express.static(clientBuild));
app.get('*', (req, res) => {
  res.sendFile(path.join(clientBuild, 'index.html'), err => {
    if (err) res.status(200).json({ message: 'LekhaVaani API is running' });
  });
});

// ── Error handler ─────────────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).json({ success: false, message: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`\n🌿 LekhaVaani server running on http://localhost:${PORT}\n`);
});

module.exports = app;
