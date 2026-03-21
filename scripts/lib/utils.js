import path from 'path';
import fs from 'fs';

export function resolvePath(...segments) {
  return path.resolve(...segments);
}

export function relativePath(from, to) {
  return path.relative(from, to);
}

export function formatDate(date) {
  if (!date) return null;
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysBetween(date1, date2) {
  const d1 = date1 instanceof Date ? date1 : new Date(date1);
  const d2 = date2 instanceof Date ? date2 : new Date(date2);
  const diffTime = Math.abs(d2 - d1);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export function daysUntil(date) {
  if (!date) return Infinity;
  const target = date instanceof Date ? date : new Date(date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  const diff = target - today;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function getUrgency(daysUntilReview) {
  if (daysUntilReview < 0) return 'overdue';
  if (daysUntilReview === 0) return 'today';
  if (daysUntilReview <= 2) return 'soon';
  return 'later';
}

export function getUrgencyEmoji(urgency) {
  switch (urgency) {
    case 'overdue': return '🔴';
    case 'today': return '🟠';
    case 'soon': return '🟡';
    default: return '🟢';
  }
}

export function getDifficultyEmoji(difficulty) {
  switch (difficulty?.toLowerCase()) {
    case 'easy': return '🟢';
    case 'medium': return '🟡';
    case 'hard': return '🔴';
    default: return '⚪';
  }
}

export function getStatusEmoji(status) {
  switch (status?.toLowerCase()) {
    case 'solved': return '✅';
    case 'revising': return '🔄';
    case 'stuck': return '❌';
    default: return '❓';
  }
}

export function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

export function groupBy(array, keyFn) {
  return array.reduce((acc, item) => {
    const key = keyFn(item);
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});
}

export function slugify(text) {
  return text
    ?.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || '';
}
