import React, { useState, useEffect, useCallback } from 'react';
import {
  fetchCustomers, createCustomer, updateCustomer, deleteCustomer,
  fetchCustomer, createTransaction,
} from '../api';
import { formatINR, formatDateTime, txnTypeLabel, txnBadgeClass } from '../utils';
import { useToast } from '../ToastContext';

export default function Customers() {
  const toast = useToast();
  const [customers, setCustomers] = useState([]);
  const [search,    setSearch]    = useState('');
  const [loading,   setLoading]   = useState(true);
  const [selected,  setSelected]  = useState(null);   // customer detail
  const [showAdd,   setShowAdd]   = useState(false);
  const [showPay,   setShowPay]   = useState(false);
  const [editMode,  setEditMode]  = useState(false);

  const load = useCallback(async (q = '') => {
    setLoading(true);
    try {
      const data = await fetchCustomers(q);
      setCustomers(data);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const handleSearch = (e) => {
    setSearch(e.target.value);
    load(e.target.value);
  };

  const openCustomer = async (id) => {
    try {
      const data = await fetchCustomer(id);
      setSelected(data);
      setEditMode(false);
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this customer and all their records?')) return;
    try {
      await deleteCustomer(id);
      toast('Customer deleted.', 'success');
      setSelected(null);
      load(search);
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 style={{ fontSize: '1.6rem' }}>Customers</h1>
          <p className="text-sm text-gray" style={{ marginTop: 2 }}>
            Manage customer accounts and credit balances
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
          ➕ Add Customer
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 420px' : '1fr', gap: 20 }}>

        {/* Customer list */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--gray-200)' }}>
            <div className="search-bar">
              <span className="search-icon">🔍</span>
              <input
                className="form-input"
                placeholder="Search customers by name…"
                value={search}
                onChange={handleSearch}
                style={{ paddingLeft: 38 }}
              />
            </div>
          </div>

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
              <div className="spinner" />
            </div>
          ) : customers.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">👥</div>
              <p>No customers found. Add your first customer!</p>
            </div>
          ) : (
            <div>
              {customers.map(c => (
                <div
                  key={c.id}
                  onClick={() => openCustomer(c.id)}
                  style={{
                    padding: '14px 20px',
                    borderBottom: '1px solid var(--gray-100)',
                    cursor: 'pointer',
                    background: selected?.id === c.id ? 'var(--green-50)' : 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    transition: 'background 0.15s',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{
                      width: 42, height: 42, borderRadius: '50%',
                      background: 'linear-gradient(135deg,#059669,#0d9488)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: '#fff', fontWeight: 700, fontSize: '1rem', flexShrink: 0,
                    }}>
                      {c.name[0].toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{c.name}</div>
                      <div className="text-xs text-gray">{c.phone || 'No phone'}</div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: c.balance > 0 ? 'var(--red-500)' : 'var(--green-700)' }}>
                      {formatINR(c.balance)}
                    </div>
                    <div className="text-xs text-gray">{c.balance > 0 ? 'pending' : 'clear'}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Customer detail panel */}
        {selected && (
          <CustomerDetail
            customer={selected}
            onClose={() => setSelected(null)}
            onEdit={() => setEditMode(true)}
            onDelete={() => handleDelete(selected.id)}
            onPayment={() => setShowPay(true)}
            onUpdate={async (fields) => {
              try {
                await updateCustomer(selected.id, fields);
                toast('Customer updated.', 'success');
                await openCustomer(selected.id);
                load(search);
                setEditMode(false);
              } catch (e) {
                toast(e.message, 'error');
              }
            }}
            editMode={editMode}
          />
        )}
      </div>

      {/* Add Customer Modal */}
      {showAdd && (
        <AddCustomerModal
          onClose={() => setShowAdd(false)}
          onSave={async (data) => {
            try {
              await createCustomer(data);
              toast(`Customer "${data.name}" added.`, 'success');
              load(search);
              setShowAdd(false);
            } catch (e) {
              toast(e.message, 'error');
            }
          }}
        />
      )}

      {/* Record Payment Modal */}
      {showPay && selected && (
        <PaymentModal
          customer={selected}
          onClose={() => setShowPay(false)}
          onSave={async ({ amount, description }) => {
            try {
              await createTransaction({
                customer_id: selected.id,
                type: 'payment',
                amount,
                description,
              });
              toast(`Payment of ${formatINR(amount)} recorded for ${selected.name}.`, 'success');
              await openCustomer(selected.id);
              load(search);
              setShowPay(false);
            } catch (e) {
              toast(e.message, 'error');
            }
          }}
        />
      )}
    </div>
  );
}

// ── Customer detail panel ─────────────────────────────────────────────────────
function CustomerDetail({ customer, onClose, onEdit, onDelete, onPayment, onUpdate, editMode }) {
  const [name,    setName]    = useState(customer.name);
  const [phone,   setPhone]   = useState(customer.phone || '');
  const [address, setAddress] = useState(customer.address || '');

  useEffect(() => {
    setName(customer.name);
    setPhone(customer.phone || '');
    setAddress(customer.address || '');
  }, [customer]);

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', alignSelf: 'start' }}>
      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg,var(--green-700),var(--teal-600))',
        padding: '20px 24px',
        color: '#fff',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
      }}>
        <div>
          <div style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 700, fontSize: '1.1rem' }}>
            {customer.name}
          </div>
          <div style={{ fontSize: '0.8rem', opacity: 0.8, marginTop: 2 }}>
            {customer.phone || 'No phone'} · {customer.address || 'No address'}
          </div>
        </div>
        <button
          onClick={onClose}
          style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff',
                   borderRadius: 8, padding: '4px 10px', cursor: 'pointer', fontSize: '1rem' }}
        >
          ✕
        </button>
      </div>

      {/* Balance */}
      <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--gray-100)', display: 'flex', gap: 12 }}>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div className="text-xs text-gray mb-1">OUTSTANDING</div>
          <div style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 700, fontSize: '1.4rem',
                        color: customer.balance > 0 ? 'var(--red-500)' : 'var(--green-700)' }}>
            {formatINR(customer.balance)}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button className="btn btn-primary btn-sm" onClick={onPayment}>💵 Record Payment</button>
          <button className="btn btn-secondary btn-sm" onClick={onEdit}>✏️ Edit</button>
          <button className="btn btn-danger btn-sm" onClick={onDelete}>🗑 Delete</button>
        </div>
      </div>

      {/* Edit form */}
      {editMode && (
        <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--gray-100)' }}>
          <div className="form-group">
            <label className="form-label">Name</label>
            <input className="form-input" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input className="form-input" value={phone} onChange={e => setPhone(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Address</label>
            <input className="form-input" value={address} onChange={e => setAddress(e.target.value)} />
          </div>
          <button className="btn btn-primary w-full" onClick={() => onUpdate({ name, phone, address })}>
            Save Changes
          </button>
        </div>
      )}

      {/* Transaction history */}
      <div style={{ padding: '16px 24px', maxHeight: 340, overflowY: 'auto' }}>
        <div className="section-title" style={{ marginBottom: 12 }}>Transaction History</div>
        {(!customer.transactions || customer.transactions.length === 0) ? (
          <div className="empty-state" style={{ padding: 20 }}>
            <p>No transactions yet.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {customer.transactions.map(t => (
              <div key={t.id} style={{
                display: 'flex', justifyContent: 'space-between',
                padding: '10px 12px', borderRadius: 8,
                background: t.type === 'payment' ? 'var(--green-50)' : 'var(--gray-50)',
                borderLeft: `3px solid ${t.type === 'payment' ? 'var(--green-500)' : t.type === 'sale_credit' ? 'var(--amber-500)' : 'var(--teal-500)'}`,
              }}>
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{txnTypeLabel(t.type)}</div>
                  <div className="text-xs text-gray">{formatDateTime(t.created_at)}</div>
                  {t.description && <div className="text-xs text-gray" style={{ marginTop: 2 }}>{t.description}</div>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem',
                                color: t.type === 'payment' ? 'var(--green-700)' : 'var(--red-500)' }}>
                    {t.type === 'payment' ? '−' : '+'}{formatINR(t.amount)}
                  </div>
                  <div className="text-xs text-gray">Bal: {formatINR(t.balance_after)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Add Customer Modal ────────────────────────────────────────────────────────
function AddCustomerModal({ onClose, onSave }) {
  const [name,    setName]    = useState('');
  const [phone,   setPhone]   = useState('');
  const [address, setAddress] = useState('');

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2 className="modal-title">➕ Add New Customer</h2>
        <div className="form-group">
          <label className="form-label">Customer Name *</label>
          <input className="form-input" placeholder="e.g. Ravi Kumar" value={name} onChange={e => setName(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">Phone Number</label>
          <input className="form-input" placeholder="10-digit mobile" value={phone} onChange={e => setPhone(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">Address</label>
          <input className="form-input" placeholder="Colony / area" value={address} onChange={e => setAddress(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!name.trim()} onClick={() => onSave({ name, phone, address })}>
            Save Customer
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Payment Modal ─────────────────────────────────────────────────────────────
function PaymentModal({ customer, onClose, onSave }) {
  const [amount,      setAmount]      = useState('');
  const [description, setDescription] = useState('');

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2 className="modal-title">💵 Record Payment – {customer.name}</h2>
        <div style={{ padding: '12px 16px', background: 'var(--amber-100)', borderRadius: 10, marginBottom: 20 }}>
          <div className="text-sm">Outstanding balance: <strong>{formatINR(customer.balance)}</strong></div>
        </div>
        <div className="form-group">
          <label className="form-label">Payment Amount (₹) *</label>
          <input
            className="form-input"
            type="number"
            placeholder="e.g. 500"
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />
          {customer.balance > 0 && (
            <button
              className="text-sm text-green"
              style={{ marginTop: 6, background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}
              onClick={() => setAmount(customer.balance)}
            >
              Pay full amount ({formatINR(customer.balance)})
            </button>
          )}
        </div>
        <div className="form-group">
          <label className="form-label">Note (optional)</label>
          <input className="form-input" placeholder="e.g. Cash payment" value={description} onChange={e => setDescription(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            disabled={!amount || +amount <= 0}
            onClick={() => onSave({ amount: +amount, description })}
          >
            Record Payment
          </button>
        </div>
      </div>
    </div>
  );
}
