import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';

const NAV = [
  { to: '/',           icon: '🏠', label: 'Dashboard'      },
  { to: '/voice',      icon: '🎙️', label: 'Voice Assistant' },
  { to: '/customers',  icon: '👥', label: 'Customers'       },
  { to: '/transactions',icon:'💳', label: 'Transactions'    },
  { to: '/reports',    icon: '📊', label: 'Reports'         },
];

export default function Layout({ children }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="app-layout">
      {/* Sidebar overlay (mobile) */}
      {open && (
        <div className="sidebar-overlay" onClick={() => setOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <div className="sidebar-logo-title">
            <span className="sidebar-logo-leaf">🌿</span>
            LekhaVaani
          </div>
          <div className="sidebar-tagline">Your Shop Accounts, Just a Voice Away.</div>
        </div>

        <nav className="sidebar-nav">
          {NAV.map(n => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setOpen(false)}
            >
              <span className="nav-icon">{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          © 2026 LekhaVaani<br />
          Made for Indian shopkeepers 🇮🇳
        </div>
      </aside>

      {/* Main */}
      <div className="main-content">
        <header className="top-bar">
          <button className="hamburger" onClick={() => setOpen(o => !o)} aria-label="Menu">
            ☰
          </button>
          <div style={{ flex: 1 }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              width: 36, height: 36, borderRadius: '50%',
              background: 'linear-gradient(135deg,#059669,#0d9488)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontWeight: 700, fontSize: '0.9rem'
            }}>
              S
            </div>
            <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#374151' }}>
              Shop Owner
            </span>
          </div>
        </header>

        <main className="page-content">
          {children}
        </main>
      </div>
    </div>
  );
}
