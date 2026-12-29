import { useEffect, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PortfolioProvider } from './context/PortfolioContext';
import Toast from './components/Toast';
import Portfolio from './pages/Portfolio';
import ProjectsPage from './pages/ProjectsPage';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import { usePortfolio } from './context/PortfolioContext';
import { clearAdminToken, getAdminToken, verifyAdminSession } from './services/api';

function AppToast() {
  const { notice } = usePortfolio();
  return <Toast notice={notice} />;
}

function ProtectedAdmin() {
  const location = useLocation();
  const [status, setStatus] = useState(() => getAdminToken() ? 'checking' : 'anonymous');

  useEffect(() => {
    if (!getAdminToken()) {
      clearAdminToken();
      setStatus('anonymous');
      return;
    }
    let active = true;
    verifyAdminSession()
      .then(() => { if (active) setStatus('authenticated'); })
      .catch(() => { clearAdminToken(); if (active) setStatus('anonymous'); });
    return () => { active = false; };
  }, []);

  if (status === 'checking') return <main className="admin-login-page"><div className="login-session-check"><LoaderCircle size={20} className="is-spinning" /> Verifying admin session…</div></main>;
  if (status !== 'authenticated') return <Navigate to="/admin/login" state={{ from: location }} replace />;
  return <AdminDashboard />;
}

function NotFound() {
  return <main className="not-found"><p className="eyebrow">404 / NOT FOUND</p><h1>LOST IN<br />THE PROCESS.</h1><a className="button button-primary" href="/">Back to the portfolio ↗</a></main>;
}

export default function App() {
  return <PortfolioProvider><Routes>
    <Route path="/" element={<Portfolio />} />
    <Route path="/projects" element={<ProjectsPage />} />
    <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
    <Route path="/admin/login" element={<AdminLogin />} />
    <Route path="/admin/dashboard" element={<ProtectedAdmin />} />
    <Route path="*" element={<NotFound />} />
  </Routes><AppToast /></PortfolioProvider>;
}
