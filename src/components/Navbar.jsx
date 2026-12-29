import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';

const items = [
  { label: 'Home', id: 'home' },
  { label: 'About', id: 'about' },
  { label: 'Skills', id: 'skills' },
  { label: 'Projects', id: 'projects' },
  { label: 'Contact', id: 'contact' },
];

export default function Navbar() {
  const { settings, update } = usePortfolio();
  const [active, setActive] = useState('home');
  const [expanded, setExpanded] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.pathname !== '/') return undefined;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActive(visible.target.id);
    }, { rootMargin: '-20% 0px -55% 0px', threshold: [0, 0.15, 0.4] });
    items.forEach(({ id }) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, [location.pathname]);

  const goTo = (id) => {
    setExpanded(false);
    if (location.pathname !== '/') {
      navigate(`/#${id}`);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleTheme = () => update('settings', { ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' });

  return (
    <header className={`site-nav ${expanded ? 'is-expanded' : ''}`}>
      <Link className="nav-mark" to="/" aria-label="Melvin Raja home">MR<span>.</span></Link>
      <button className="mobile-menu-toggle" onClick={() => setExpanded((value) => !value)} aria-label={expanded ? 'Close menu' : 'Open menu'}>
        {expanded ? <X size={18} /> : <Menu size={18} />}
      </button>
      <nav className="nav-links" aria-label="Main navigation">
        {items.map(({ label, id }) => (
          <button key={id} className={`nav-link ${active === id && location.pathname === '/' ? 'active' : ''}`} onClick={() => goTo(id)}>
            {active === id && location.pathname === '/' && <span className="nav-active-dot" />}{label}
          </button>
        ))}
        <Link className={`nav-link ${location.pathname === '/projects' ? 'active' : ''}`} to="/projects" onClick={() => setExpanded(false)}>All work</Link>
      </nav>
      <div className="nav-actions">
        <button className="nav-icon-button" onClick={toggleTheme} aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}>
          {settings.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </header>
  );
}
