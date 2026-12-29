import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { defaultPortfolio } from '../data/defaultData';
import { fetchPortfolioData, savePortfolioSection } from '../services/api';

const PortfolioContext = createContext(null);
const KEYS = ['profile', 'about', 'skills', 'projects', 'settings'];
const makeId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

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
  const [notice, setNotice] = useState(null);
  const [syncStatus, setSyncStatus] = useState('loading');
  const dataRef = useRef(data);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    document.documentElement.dataset.theme = data.settings?.theme || 'dark';
  }, [data.settings?.theme]);

  useEffect(() => {
    let active = true;
    fetchPortfolioData()
      .then((result) => {
        if (!active) return;
        if (result?.exists && result.data) {
          setData(mergeRemoteData(result.data));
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
      setSyncStatus('synced');
      return savedValue;
    } catch (error) {
      setSyncStatus('error');
      throw error;
    }
  }, []);

  const actions = useMemo(() => ({
    update,
    updateProfile: (changes) => update('profile', (current) => ({ ...current, ...changes, socials: { ...current.socials, ...(changes.socials || {}) } })),
    updateAbout: (changes) => update('about', (current) => ({ ...current, ...changes })),
    addSkill: (skill) => update('skills', (current) => [...current, { ...skill, id: makeId(), order: Number(skill.order) || current.length + 1 }]),
    editSkill: (id, changes) => update('skills', (current) => current.map((skill) => skill.id === id ? { ...skill, ...changes, order: Number(changes.order ?? skill.order) } : skill)),
    deleteSkill: (id) => update('skills', (current) => current.filter((skill) => skill.id !== id)),
    addProject: (project) => update('projects', (current) => [...current, { ...project, id: makeId(), technologies: Array.isArray(project.technologies) ? project.technologies : [] }]),
    editProject: (id, changes) => update('projects', (current) => current.map((project) => project.id === id ? { ...project, ...changes } : project)),
    deleteProject: (id) => update('projects', (current) => current.filter((project) => project.id !== id)),
    notify,
  }), [update, notify]);

  const value = useMemo(() => ({ ...data, ...actions, notice, syncStatus }), [data, actions, notice, syncStatus]);
  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

export function usePortfolio() {
  const context = useContext(PortfolioContext);
  if (!context) throw new Error('usePortfolio must be used inside PortfolioProvider');
  return context;
}
