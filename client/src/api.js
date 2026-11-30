// API base URL — in production CRA proxies to the server
const BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

async function request(path, options = {}) {
  const url = `${BASE}${path}`;
  const res  = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'API error');
  return data.data;
}

// ── Customers ─────────────────────────────────────────────────────────────────
export const fetchCustomers = (q = '') =>
  request(`/api/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`);

export const fetchCustomer = (id) =>
  request(`/api/customers/${id}`);

export const createCustomer = (body) =>
  request('/api/customers', { method: 'POST', body });

export const updateCustomer = (id, body) =>
  request(`/api/customers/${id}`, { method: 'PUT', body });

export const deleteCustomer = (id) =>
  request(`/api/customers/${id}`, { method: 'DELETE' });

// ── Transactions ──────────────────────────────────────────────────────────────
export const fetchTransactions = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request(`/api/transactions${qs ? `?${qs}` : ''}`);
};

export const createTransaction = (body) =>
  request('/api/transactions', { method: 'POST', body });

// ── Reports ───────────────────────────────────────────────────────────────────
export const fetchDailySummary = (date) =>
  request(`/api/reports/daily${date ? `?date=${date}` : ''}`);

export const fetchWeeklyReport = () =>
  request('/api/reports/weekly');

export const fetchMonthlyReport = () =>
  request('/api/reports/monthly');
