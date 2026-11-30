import React, { useState, useEffect, useCallback } from 'react';
import { fetchTransactions, fetchCustomers, createTransaction } from '../api';
import { formatINR, formatDateTime, txnTypeLabel, txnBadgeClass, todayISO } from '../utils';
import { useToast } from '../ToastContext';

export default function Transactions() {
  const toast = useToast();
  const [transactions, setTransactions] = useState([]);
  const [customers,    setCustomers]    = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [filterDate,   setFilterDate]   = useState('');
  const [showAdd,      setShowAdd]      = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterDate) params.date = filterDate;
      const [t, c] = await Promise.all([
        fetchTransactions({ limit: 100, ...params }),
        fetchCustomers(),
      ]);
      setTransactions(t);
      setCustomers(c);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast, filterDate]);

  useEffect(() => { load(); }, [load]);

  const totals = transactions.reduce((acc, t) => {
    if (t.type === 'sale_cash')   acc.cash   += t.amount;
    if (t.type === 'sale_credit') acc.credit += t.amount;
    if (t.type === 'payment')     acc.payment+= t.amount;
    return acc;
  }, { cash: 0, credit: 0, payment: 0 });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 style={{ fontSize: '1.6rem' }}>Transactions</h1>
          <p className="text-sm text-gray" style={{ marginTop: 2 }}>
            All cash sales, credit sales and payments
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
          ➕ Add Transaction
        </button>
      </div>

      {/* Quick totals */}
      <div className="stat-grid" style={{ marginBottom: 20 }}>
        <SmallStat icon="💵" label="Cash Sales"    value={formatINR(totals.cash)}    color="green" />
        <SmallStat icon="📋" label="Credit Sales"  value={formatINR(totals.credit)}  color="amber" />
        <SmallStat icon="✅" label="Payments In"   value={formatINR(totals.payment)} color="teal" />
        <SmallStat icon="🧾" label="Transactions"  value={transactions.length}       color="blue" />
      </div>

      {/* Filters */}
      <div className="card card-sm mb-4" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label className="form-label" style={{ marginBottom: 0 }}>📅 Date:</label>
            <input
              type="date"
              className="form-input"
              style={{ width: 180 }}
              value={filterDate}
              onChange={e => setFilterDate(e.target.value)}
            />
          </div>
          {filterDate && (
            <button className="btn btn-secondary btn-sm" onClick={() => setFilterDate('')}>
              Clear filter
            </button>
          )}
          <div style={{ marginLeft: 'auto', fontSize: '0.85rem', color: 'var(--gray-500)' }}>
            {transactions.length} records {filterDate ? `for ${filterDate}` : ''}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
            <div className="spinner" />
          </div>
        ) : transactions.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <p>No transactions found{filterDate ? ' for this date.' : '.'}</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Balance After</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map(t => (
                  <tr key={t.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
                      {formatDateTime(t.created_at)}
                    </td>
                    <td>
                      {t.customer_name
                        ? <span style={{ fontWeight: 600 }}>{t.customer_name}</span>
                        : <span className="text-gray">Walk-in</span>}
                    </td>
                    <td><span className={txnBadgeClass(t.type)}>{txnTypeLabel(t.type)}</span></td>
                    <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {t.description || '-'}
                    </td>
                    <td className="text-right">
                      <span style={{
                        fontWeight: 700,
                        color: t.type === 'payment' ? 'var(--green-700)' : 'var(--gray-800)'
                      }}>
                        {formatINR(t.amount)}
                      </span>
                    </td>
                    <td className="text-right">
                      {t.customer_id
                        ? <span style={{ color: t.balance_after > 0 ? 'var(--red-500)' : 'var(--green-700)', fontWeight: 600 }}>
                            {formatINR(t.balance_after)}
                          </span>
                        : <span className="text-gray">-</span>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Transaction Modal */}
      {showAdd && (
        <AddTransactionModal
          customers={customers}
          onClose={() => setShowAdd(false)}
          onSave={async (data) => {
            try {
              await createTransaction(data);
              toast('Transaction recorded successfully.', 'success');
              setShowAdd(false);
              load();
            } catch (e) {
              toast(e.message, 'error');
            }
          }}
        />
      )}
    </div>
  );
}

function SmallStat({ icon, label, value, color }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${color}`}>{icon}</div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value" style={{ fontSize: '1.2rem' }}>{value}</div>
      </div>
    </div>
  );
}

function AddTransactionModal({ customers, onClose, onSave }) {
  const [type,       setType]       = useState('sale_cash');
  const [customerId, setCustomerId] = useState('');
  const [amount,     setAmount]     = useState('');
  const [description,setDescription]= useState('');

  const needsCustomer = ['sale_credit', 'payment'].includes(type);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2 className="modal-title">➕ Add Transaction</h2>

        <div className="form-group">
          <label className="form-label">Transaction Type *</label>
          <select className="form-select" value={type} onChange={e => { setType(e.target.value); setCustomerId(''); }}>
            <option value="sale_cash">💵 Cash Sale</option>
            <option value="sale_credit">📋 Credit Sale</option>
            <option value="payment">✅ Payment Received</option>
            <option value="expense">💸 Expense</option>
          </select>
        </div>

        {needsCustomer && (
          <div className="form-group">
            <label className="form-label">Customer *</label>
            <select className="form-select" value={customerId} onChange={e => setCustomerId(e.target.value)}>
              <option value="">— Select customer —</option>
              {customers.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} (pending: ₹{c.balance})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="form-group">
          <label className="form-label">Amount (₹) *</label>
          <input
            className="form-input"
            type="number"
            min="0"
            step="0.01"
            placeholder="Enter amount"
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Description / Notes</label>
          <input
            className="form-input"
            placeholder="Optional note about this transaction"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
        </div>

        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            disabled={!amount || +amount <= 0 || (needsCustomer && !customerId)}
            onClick={() => onSave({ type, customer_id: customerId || null, amount: +amount, description })}
          >
            Save Transaction
          </button>
        </div>
      </div>
    </div>
  );
}
