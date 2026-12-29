const ADMIN_TOKEN_KEY = 'portfolio_admin_token_v1';

export function getAdminToken() {
  return sessionStorage.getItem(ADMIN_TOKEN_KEY);
}

export function clearAdminToken() {
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  // Remove the old client-only flag so it can never grant access after migration.
  sessionStorage.removeItem('portfolio_admin_session');
}

async function readResponse(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) clearAdminToken();
    throw new Error(payload.error || `Request failed (${response.status}).`);
  }
  return payload;
}

export async function loginAdmin(username, password) {
  const response = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const payload = await readResponse(response);
  if (typeof payload.token !== 'string' || !payload.token) throw new Error('The server returned an invalid login response.');
  sessionStorage.setItem(ADMIN_TOKEN_KEY, payload.token);
  return payload;
}

export async function adminRequest(path, options = {}) {
  const token = getAdminToken();
  if (!token) throw new Error('Your admin session has expired. Sign in again.');
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(path, { ...options, headers });
  return readResponse(response);
}

export async function verifyAdminSession() {
  return adminRequest('/api/admin/session');
}

export async function updateAdminCredentials({ currentPassword, newUsername, newPassword }) {
  const payload = await adminRequest('/api/admin/credentials', {
    method: 'PUT',
    body: JSON.stringify({ currentPassword, newUsername, newPassword }),
  });
  if (typeof payload.token === 'string' && payload.token) {
    sessionStorage.setItem(ADMIN_TOKEN_KEY, payload.token);
  }
  return payload;
}

export async function fetchPortfolioData() {
  const response = await fetch('/api/portfolio');
  return readResponse(response);
}

export async function savePortfolioSection(section, value) {
  return adminRequest(`/api/admin/portfolio/${encodeURIComponent(section)}`, {
    method: 'PUT',
    body: JSON.stringify({ value }),
  });
}
