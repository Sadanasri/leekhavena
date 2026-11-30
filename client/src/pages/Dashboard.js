import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchDailySummary,
  fetchTransactions,
  fetchWeeklyReport,
  fetchCustomers,
} from '../api';
import { formatINR, formatDateTime, txnTypeLabel, txnBadgeClass, todayISO } from '../utils';

export default function Dashboard() {
  const [summary,  setSummary]  = useState(null);
  const [txns,     setTxns]     = useState([]);
  const [weekly,   setWeekly]   = useState([]);
  const [topDebt,  setTopDebt]  = useState([]);
  const [loading,  setLoading]  = useState(true);

  const load = useCallback(async () => {
    try {
      const [s, t, w, c] = await Promise.all([
        fetchDailySummary(),
        fetchTransactions({ limit: 8 }),
        fetchWeeklyReport(),
        fetchCustomers(),
      ]);
      setSummary(s);
      setTxns(t);
      setWeekly(w);
      setTopDebt(
        [...c].sort((a, b) => b.balance - a.balance).slice(0, 5)
      );
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
      <div className="spinner" />
    </div>
  );

  const maxSales = Math.max(...weekly.map(w => w.sales || 0), 1);

  return (
    <div>
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 style={{ fontSize: '1.6rem' }}>Dashboard</h1>
          <p className="text-sm text-gray" style={{ marginTop: 2 }}>
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <Link to="/voice" className="btn btn-primary">
          🎙️ Record Sale
        </Link>
      </div>

      {/* Stats */}
      <div className="stat-grid">
        <StatCard icon="💰" color="green" label="Today's Sales" value={formatINR(summary?.totalSales)} sub={`${summary?.transactionCount || 0} transactions`} />
        <StatCard icon="💵" color="teal"  label="Cash Received"  value={formatINR(summary?.cashSales)} sub="direct cash sales" />
        <StatCard icon="📋" color="amber" label="Credit Sales"   value={formatINR(summary?.creditSales)} sub="given on credit" />
        <StatCard icon="⏳" color="red"   label="Pending Balance" value={formatINR(summary?.pendingBalance)} sub="from all customers" />
      </div>

      {/* Charts + top debtors */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 300px', gap: 20, marginBottom: 24 }}>
        {/* Weekly sales bar chart */}
        <div className="card">
          <div className="section-title">📈 Weekly Sales (last 7 days)</div>
          {weekly.length === 0 ? (
            <div className="empty-state"><p>No sales data yet</p></div>
          ) : (
            <div className="chart-bar">
              {weekly.map((w, i) => {
                const pct = ((w.sales || 0) / maxSales) * 100;
                const label = new Date(w.date).toLocaleDateString('en-IN', { weekday: 'short' });
                return (
                  <div key={i} className="chart-bar-item">
                    <div className="chart-bar-value">{w.sales > 0 ? formatINR(w.sales).replace('₹', '₹') : ''}</div>
                    <div className="chart-bar-fill" style={{ height: `${Math.max(pct, 3)}%` }} title={formatINR(w.sales)} />
                    <div className="chart-bar-label">{label}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top debtors */}
        <div className="card">
          <div className="section-title">🏆 Top Outstanding</div>
          {topDebt.length === 0 ? (
            <div className="empty-state"><p>No pending balances</p></div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {topDebt.map(c => (
                <div key={c.id} className="flex items-center justify-between"
                  style={{ padding: '10px 12px', background: '#f9fafb', borderRadius: 10 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{c.name}</div>
                    <div className="text-xs text-gray">{c.phone || 'No phone'}</div>
                  </div>
                  <div className="amount-negative" style={{ fontSize: '0.9rem' }}>
                    {formatINR(c.balance)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent transactions */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div className="section-title" style={{ marginBottom: 0 }}>🕐 Recent Transactions</div>
          <Link to="/transactions" className="btn btn-secondary btn-sm">View All</Link>
        </div>
        {txns.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <p>No transactions yet. <Link to="/voice">Record your first sale</Link>.</p>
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
                </tr>
              </thead>
              <tbody>
                {txns.map(t => (
                  <tr key={t.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(t.created_at)}</td>
                    <td>{t.customer_name || <span className="text-gray">Walk-in</span>}</td>
                    <td><span className={txnBadgeClass(t.type)}>{txnTypeLabel(t.type)}</span></td>
                    <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {t.description || '-'}
                    </td>
                    <td className="text-right font-semibold">
                      <span className={t.type === 'payment' ? 'amount-positive' : ''}>
                        {formatINR(t.amount)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon, color, label, value, sub }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${color}`}>{icon}</div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        <div className="stat-sub">{sub}</div>
      </div>
    </div>
  );
}
