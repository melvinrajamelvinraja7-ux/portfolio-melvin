import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { defaultPortfolio } from '../data/defaultData';
import { fetchPortfolioData, getAdminToken, savePortfolioSection } from '../services/api';

const PortfolioContext = createContext(null);
const KEYS = ['profile', 'about', 'skills', 'projects', 'settings'];
const THEME_STORAGE_KEY = 'portfolio_theme_v1';
const makeId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function readStoredTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access errors.
  }
  return null;
}

function mergeRemoteData(remote) {
  const next = {};
  for (const key of KEYS) {
    const value = remote?.[key];
    next[key] = value !== null && value !== undefined ? value : defaultPortfolio[key];
  }
  return next;
}

export function PortfolioProvider({ children }) {
  const [data, setData] = useState(defaultPortfolio);
  const [theme, setThemeState] = useState(() => readStoredTheme() || defaultPortfolio.settings?.theme || 'dark');
  const [notice, setNotice] = useState(null);
  const [syncStatus, setSyncStatus] = useState('loading');
  const dataRef = useRef(data);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    let active = true;
    fetchPortfolioData()
      .then((result) => {
        if (!active) return;
        if (result?.exists && result.data) {
          const merged = mergeRemoteData(result.data);
          setData(merged);
          if (!readStoredTheme() && (merged.settings?.theme === 'light' || merged.settings?.theme === 'dark')) {
            setThemeState(merged.settings.theme);
          }
        }
        setSyncStatus('synced');
      })
      .catch(() => {
        if (!active) return;
        setSyncStatus('offline');
      });
    return () => { active = false; };
  }, []);

  const notify = useCallback((message, type = 'success') => {
    setNotice({ message, type });
    window.setTimeout(() => setNotice(null), 3200);
  }, []);

  const update = useCallback(async (section, value) => {
    const current = dataRef.current;
    const next = typeof value === 'function' ? value(current[section]) : value;
    setSyncStatus('saving');
    try {
      const response = await savePortfolioSection(section, next);
      const savedValue = response?.value !== undefined ? response.value : next;
      setData((prev) => {
        const updated = { ...prev, [section]: savedValue };
        dataRef.current = updated;
        return updated;
      });
      if (section === 'settings' && (savedValue?.theme === 'light' || savedValue?.theme === 'dark')) {
        setThemeState(savedValue.theme);
        try { localStorage.setItem(THEME_STORAGE_KEY, savedValue.theme); } catch { /* ignore */ }
      }
      setSyncStatus('synced');
      return savedValue;
    } catch (error) {
      setSyncStatus('error');
      throw error;
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((currentTheme) => {
      const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = nextTheme;
      try { localStorage.setItem(THEME_STORAGE_KEY, nextTheme); } catch { /* ignore */ }
      if (getAdminToken()) {
        const nextSettings = { ...(dataRef.current.settings || {}), theme: nextTheme };
        savePortfolioSection('settings', nextSettings)
          .then((response) => {
            const savedValue = response?.value !== undefined ? response.value : nextSettings;
            setData((prev) => {
              const updated = { ...prev, settings: savedValue };
              dataRef.current = updated;
              return updated;
            });
          })
          .catch(() => { /* keep local toggle working even if backend is offline */ });
      }
      return nextTheme;
    });
  }, []);

  const actions = useMemo(() => ({
    update,
    toggleTheme,
    updateProfile: (changes) => update('profile', (current) => ({ ...current, ...changes, socials: { ...current.socials, ...(changes.socials || {}) } })),
    updateAbout: (changes) => update('about', (current) => ({ ...current, ...changes })),
    addSkill: (skill) => update('skills', (current) => [...current, { ...skill, id: makeId(), order: Number(skill.order) || current.length + 1 }]),
    editSkill: (id, changes) => update('skills', (current) => current.map((skill) => skill.id === id ? { ...skill, ...changes, order: Number(changes.order ?? skill.order) } : skill)),
    deleteSkill: (id) => update('skills', (current) => current.filter((skill) => skill.id !== id)),
    addProject: (project) => update('projects', (current) => [...current, { ...project, id: makeId(), technologies: Array.isArray(project.technologies) ? project.technologies : [] }]),
    editProject: (id, changes) => update('projects', (current) => current.map((project) => project.id === id ? { ...project, ...changes } : project)),
    deleteProject: (id) => update('projects', (current) => current.filter((project) => project.id !== id)),
    notify,
  }), [update, toggleTheme, notify]);

  const value = useMemo(() => ({ ...data, theme, ...actions, notice, syncStatus }), [data, theme, actions, notice, syncStatus]);
  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

export function usePortfolio() {
  const context = useContext(PortfolioContext);
  if (!context) throw new Error('usePortfolio must be used inside PortfolioProvider');
  return context;
}
