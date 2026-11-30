import React, { useState, useEffect, useCallback } from 'react';
import { fetchDailySummary, fetchWeeklyReport, fetchMonthlyReport, fetchCustomers } from '../api';
import { formatINR, formatDate } from '../utils';

export default function Reports() {
  const [tab,     setTab]     = useState('daily');
  const [daily,   setDaily]   = useState(null);
  const [weekly,  setWeekly]  = useState([]);
  const [monthly, setMonthly] = useState([]);
  const [topOwing,setTopOwing]= useState([]);
  const [loading, setLoading] = useState(true);
  const [date,    setDate]    = useState(new Date().toISOString().slice(0,10));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [d, w, m, c] = await Promise.all([
        fetchDailySummary(date),
        fetchWeeklyReport(),
        fetchMonthlyReport(),
        fetchCustomers(),
      ]);
      setDaily(d);
      setWeekly(w);
      setMonthly(m);
      setTopOwing([...c].filter(x => x.balance > 0).sort((a,b) => b.balance - a.balance));
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div className="mb-6">
        <h1 style={{ fontSize: '1.6rem' }}>Reports</h1>
        <p className="text-sm text-gray" style={{ marginTop: 2 }}>
          Sales summaries, credit analysis and payment tracking
        </p>
      </div>

      <div className="report-tabs">
        {[
          { key: 'daily',   label: '📅 Daily'   },
          { key: 'weekly',  label: '📆 Weekly'  },
          { key: 'monthly', label: '📊 Monthly' },
          { key: 'pending', label: '⏳ Pending' },
        ].map(t => (
          <button
            key={t.key}
            className={`report-tab ${tab === t.key ? 'active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
          <div className="spinner" />
        </div>
      ) : (
        <>
          {tab === 'daily'   && <DailyReport   daily={daily}   date={date} onDateChange={setDate} />}
          {tab === 'weekly'  && <WeeklyReport  weekly={weekly} />}
          {tab === 'monthly' && <MonthlyReport monthly={monthly} />}
          {tab === 'pending' && <PendingReport customers={topOwing} />}
        </>
      )}
    </div>
  );
}

// ── Daily ─────────────────────────────────────────────────────────────────────
function DailyReport({ daily, date, onDateChange }) {
  if (!daily) return null;
  return (
    <div>
      <div className="card card-sm mb-4" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <label className="form-label" style={{ marginBottom: 0 }}>📅 Select Date:</label>
          <input
            type="date"
            className="form-input"
            style={{ width: 200 }}
            value={date}
            onChange={e => onDateChange(e.target.value)}
          />
        </div>
      </div>

      <div className="stat-grid">
        <StatCard icon="💰" color="green" label="Total Sales"    value={formatINR(daily.totalSales)}    sub="cash + credit" />
        <StatCard icon="💵" color="teal"  label="Cash Sales"     value={formatINR(daily.cashSales)}     sub="direct payments" />
        <StatCard icon="📋" color="amber" label="Credit Sales"   value={formatINR(daily.creditSales)}   sub="given on credit" />
        <StatCard icon="✅" color="blue"  label="Payments In"    value={formatINR(daily.payments)}      sub="received today" />
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="section-title">📊 Daily Summary – {formatDate(date)}</div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginTop: 8 }}>
          <SumRow label="Total Sales"          value={formatINR(daily.totalSales)}      positive />
          <SumRow label="Cash Collected"       value={formatINR(daily.cashSales)}       positive />
          <SumRow label="Given on Credit"      value={formatINR(daily.creditSales)}     />
          <SumRow label="Payments Received"    value={formatINR(daily.payments)}        positive />
          <SumRow label="Total Transactions"   value={daily.transactionCount + ' txns'} />
          <SumRow label="Total Pending (All)"  value={formatINR(daily.pendingBalance)}  negative />
        </div>
      </div>
    </div>
  );
}

function SumRow({ label, value, positive, negative }) {
  return (
    <div style={{ padding: '12px 16px', background: 'var(--gray-50)', borderRadius: 10 }}>
      <div className="text-xs text-gray mb-1">{label}</div>
      <div style={{
        fontFamily: 'Poppins,sans-serif', fontWeight: 700, fontSize: '1.1rem',
        color: positive ? 'var(--green-700)' : negative ? 'var(--red-500)' : 'var(--gray-800)',
      }}>
        {value}
      </div>
    </div>
  );
}

// ── Weekly ────────────────────────────────────────────────────────────────────
function WeeklyReport({ weekly }) {
  const maxSales = Math.max(...weekly.map(w => w.sales || 0), 1);
  const totalSales = weekly.reduce((s, w) => s + (w.sales || 0), 0);
  const totalPay   = weekly.reduce((s, w) => s + (w.payments || 0), 0);

  return (
    <div>
      <div className="stat-grid mb-4" style={{ marginBottom: 20 }}>
        <StatCard icon="💰" color="green" label="Total Sales (7d)"    value={formatINR(totalSales)} />
        <StatCard icon="✅" color="teal"  label="Payments In (7d)"    value={formatINR(totalPay)} />
        <StatCard icon="📋" color="amber" label="Days with Sales"      value={weekly.filter(w => w.sales > 0).length} />
        <StatCard icon="📈" color="blue"  label="Daily Avg Sales"      value={formatINR(totalSales / 7)} />
      </div>

      <div className="card">
        <div className="section-title">📆 Last 7 Days Sales</div>
        <div className="chart-bar" style={{ height: 180 }}>
          {weekly.map((w, i) => {
            const pct = ((w.sales || 0) / maxSales) * 100;
            const label = new Date(w.date).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit' });
            return (
              <div key={i} className="chart-bar-item">
                <div className="chart-bar-value">{w.sales > 0 ? formatINR(w.sales) : ''}</div>
                <div className="chart-bar-fill" style={{ height: `${Math.max(pct, 3)}%` }} />
                <div className="chart-bar-label">{label}</div>
              </div>
            );
          })}
        </div>

        <hr className="divider" />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th className="text-right">Sales</th>
                <th className="text-right">Payments</th>
                <th className="text-right">Net</th>
              </tr>
            </thead>
            <tbody>
              {weekly.map((w, i) => (
                <tr key={i}>
                  <td>{new Date(w.date).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })}</td>
                  <td className="text-right amount-positive">{formatINR(w.sales)}</td>
                  <td className="text-right">{formatINR(w.payments)}</td>
                  <td className="text-right font-semibold">{formatINR((w.sales || 0) + (w.payments || 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Monthly ───────────────────────────────────────────────────────────────────
function MonthlyReport({ monthly }) {
  const totalSales = monthly.reduce((s, m) => s + (m.sales || 0), 0);
  const totalPay   = monthly.reduce((s, m) => s + (m.payments || 0), 0);

  return (
    <div>
      <div className="stat-grid mb-4" style={{ marginBottom: 20 }}>
        <StatCard icon="💰" color="green" label="Total Sales (All Time)" value={formatINR(totalSales)} />
        <StatCard icon="✅" color="teal"  label="Total Payments (All)"   value={formatINR(totalPay)} />
        <StatCard icon="📅" color="amber" label="Months Recorded"        value={monthly.length} />
      </div>

      <div className="card">
        <div className="section-title">📊 Monthly Breakdown</div>
        {monthly.length === 0 ? (
          <div className="empty-state"><p>No data yet.</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  <th className="text-right">Total Sales</th>
                  <th className="text-right">Payments In</th>
                  <th className="text-right">Net</th>
                </tr>
              </thead>
              <tbody>
                {monthly.map((m, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 600 }}>
                      {new Date(m.month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                    </td>
                    <td className="text-right amount-positive">{formatINR(m.sales)}</td>
                    <td className="text-right">{formatINR(m.payments)}</td>
                    <td className="text-right font-bold">{formatINR((m.sales || 0) + (m.payments || 0))}</td>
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

// ── Pending ───────────────────────────────────────────────────────────────────
function PendingReport({ customers }) {
  const total = customers.reduce((s, c) => s + c.balance, 0);

  return (
    <div>
      <div className="stat-grid mb-4" style={{ marginBottom: 20 }}>
        <StatCard icon="⏳" color="red"   label="Total Pending"       value={formatINR(total)} negative />
        <StatCard icon="👥" color="amber" label="Customers with Dues" value={customers.length} />
        <StatCard icon="💰" color="green" label="Avg Outstanding"
          value={customers.length ? formatINR(total / customers.length) : '₹0'} />
      </div>

      <div className="card">
        <div className="section-title">⏳ Customer-wise Outstanding Balance</div>
        {customers.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">🎉</div>
            <p>No pending balances! All customers are clear.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Customer Name</th>
                  <th>Phone</th>
                  <th className="text-right">Outstanding</th>
                  <th className="text-right">% of Total</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c, i) => (
                  <tr key={c.id}>
                    <td>{i + 1}</td>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td>{c.phone || '-'}</td>
                    <td className="text-right amount-negative">{formatINR(c.balance)}</td>
                    <td className="text-right">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end' }}>
                        <div style={{
                          height: 6, background: 'var(--gray-200)', borderRadius: 3, flex: 1, maxWidth: 80, overflow: 'hidden'
                        }}>
                          <div style={{
                            height: '100%',
                            width: `${(c.balance / total * 100).toFixed(0)}%`,
                            background: 'var(--red-500)',
                            borderRadius: 3,
                          }} />
                        </div>
                        {(c.balance / total * 100).toFixed(1)}%
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: 'var(--gray-50)' }}>
                  <td colSpan={3} style={{ fontWeight: 700, padding: '12px 16px' }}>Total</td>
                  <td className="text-right" style={{ fontWeight: 700, color: 'var(--red-500)' }}>
                    {formatINR(total)}
                  </td>
                  <td className="text-right" style={{ fontWeight: 700 }}>100%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Shared stat card ──────────────────────────────────────────────────────────
function StatCard({ icon, color, label, value, sub, negative }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${color}`}>{icon}</div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value" style={{ fontSize: '1.3rem', color: negative ? 'var(--red-500)' : undefined }}>
          {value}
        </div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  );
}
