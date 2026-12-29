export function safeHttpUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

export function safeMailto(email) {
  if (typeof email !== 'string') return '';
  const trimmed = email.trim();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/u.test(trimmed)) return '';
  return `mailto:${encodeURIComponent(trimmed).replace(/%40/gi, '@')}`;
}

