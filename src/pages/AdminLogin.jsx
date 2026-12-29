import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, LoaderCircle, LockKeyhole } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { clearAdminToken, getAdminToken, loginAdmin, verifyAdminSession } from '../services/api';

export default function AdminLogin() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkingSession, setCheckingSession] = useState(Boolean(getAdminToken()));
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!getAdminToken()) {
      clearAdminToken();
      setCheckingSession(false);
      return;
    }
    verifyAdminSession()
      .then(() => navigate('/admin/dashboard', { replace: true }))
      .catch(() => clearAdminToken())
      .finally(() => setCheckingSession(false));
  }, [navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginAdmin(username.trim(), password);
      const rawDestination = location.state?.from?.pathname || '';
      const destination = rawDestination.startsWith('/admin') && !rawDestination.startsWith('//')
        ? rawDestination
        : '/admin/dashboard';
      navigate(destination, { replace: true });
    } catch (loginError) {
      setError(loginError.message || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (checkingSession) return <main className="admin-login-page"><div className="login-session-check"><LoaderCircle size={20} className="is-spinning" /> Checking admin session…</div></main>;

  return <main className="admin-login-page">
    <Link to="/" className="login-back"><ArrowLeft size={15} /> Back to portfolio</Link>
    <div className="login-shell">
      <div className="login-brand"><span>MR<span>.</span></span><i>PRIVATE STUDIO / 01</i></div>
      <div className="login-copy"><div className="login-lock"><LockKeyhole size={19} /></div><p className="eyebrow">WELCOME BACK</p><h1>YOUR WORK,<br /><span>YOUR WAY.</span></h1><p>Sign in to shape what the world sees.</p></div>
      <form className="login-form" onSubmit={handleSubmit}>
        <label>USERNAME<input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required /></label>
        <label>PASSWORD<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary" type="submit" disabled={submitting}>{submitting ? <><LoaderCircle size={16} className="is-spinning" /> Signing in…</> : <>Enter dashboard <ArrowUpRight size={17} /></>}</button>
      </form>
      <p className="login-security-note">SERVER-SIDE AUTHENTICATION · SCRYPT + HMAC-SIGNED SESSIONS</p>
    </div>
  </main>;
}
