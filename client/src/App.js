import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import './index.css';

import { ToastProvider } from './ToastContext';
import Layout           from './Layout';
import Dashboard        from './pages/Dashboard';
import VoiceAssistant   from './pages/VoiceAssistant';
import Customers        from './pages/Customers';
import Transactions     from './pages/Transactions';
import Reports          from './pages/Reports';

export default function App() {
  return (
    <ToastProvider>
      <Router>
        <Layout>
          <Routes>
            <Route path="/"             element={<Dashboard />}      />
            <Route path="/voice"        element={<VoiceAssistant />} />
            <Route path="/customers"    element={<Customers />}      />
            <Route path="/transactions" element={<Transactions />}   />
            <Route path="/reports"      element={<Reports />}        />
          </Routes>
        </Layout>
      </Router>
    </ToastProvider>
  );
}
