export const OFFICIAL_INSTAGRAM = {
  handle: 'bennettuniv',
  displayHandle: '@bennettuniv',
  url: 'https://www.instagram.com/bennettuniv/',
  label: 'Bennett University Instagram',
} as const;

const STORAGE_PREFIX = 'bc_student_instagram_';

export function normalizeInstagramHandle(raw: string): string {
  const trimmed = raw.trim().replace(/^@+/, '');
  const extracted = trimmed
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .split(/[/?#]/)[0]
    .trim();
  // Instagram usernames allow letters, numbers, periods, and underscores (max 30 chars)
  return extracted.replace(/[^a-zA-Z0-9._]/g, '').slice(0, 30);
}

export function getInstagramProfileUrl(handle: string): string {
  const clean = normalizeInstagramHandle(handle);
  if (!clean) return OFFICIAL_INSTAGRAM.url;
  return `https://www.instagram.com/${clean}/`;
}

export function loadSavedInstagramHandle(userId: string): string {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    return raw ? normalizeInstagramHandle(raw) : '';
  } catch {
    return '';
  }
}

export function saveInstagramHandle(userId: string, handle: string): string {
  const clean = normalizeInstagramHandle(handle);
  try {
    if (clean) {
      window.localStorage.setItem(`${STORAGE_PREFIX}${userId}`, clean);
    } else {
      window.localStorage.removeItem(`${STORAGE_PREFIX}${userId}`);
    }
  } catch {
    // Ignore storage quota errors
  }
  return clean;
}
