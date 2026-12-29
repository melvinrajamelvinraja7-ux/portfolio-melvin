import { defaultPortfolio } from './defaultData';

const KEYS = ['profile', 'about', 'skills', 'projects', 'settings'];
const storageKey = (name) => `portfolio_${name}`;

function readValue(name) {
  try {
    const value = localStorage.getItem(storageKey(name));
    return value === null ? null : JSON.parse(value);
  } catch (error) {
    console.warn(`Could not read portfolio_${name}; using defaults.`, error);
    return null;
  }
}

export function getPortfolioData() {
  return Object.fromEntries(KEYS.map((name) => [name, readValue(name) ?? defaultPortfolio[name]]));
}

export function savePortfolioValue(name, value) {
  if (!KEYS.includes(name)) throw new Error(`Unsupported portfolio data key: ${name}`);
  try {
    localStorage.setItem(storageKey(name), JSON.stringify(value));
    return value;
  } catch (error) {
    if (error instanceof DOMException && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')) {
      throw new Error('Browser storage is full. Try a smaller image before saving.');
    }
    throw new Error('Unable to save changes in this browser.');
  }
}

export function resetPortfolioData() {
  KEYS.forEach((name) => localStorage.removeItem(storageKey(name)));
  return getPortfolioData();
}
