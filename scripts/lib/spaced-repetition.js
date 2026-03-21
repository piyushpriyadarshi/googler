import { daysUntil, formatDate } from './utils.js';

const DEFAULT_INTERVALS = [1, 3, 7, 14, 30, 60];

export function calculateNextReview(meta, intervals = DEFAULT_INTERVALS) {
  const { date, revised } = meta;
  
  if (!date) return null;
  
  const allDates = [date, ...(revised || [])].filter(Boolean).sort();
  const revisionCount = allDates.length - 1;
  
  const lastDate = allDates[allDates.length - 1];
  const intervalIndex = Math.min(revisionCount, intervals.length - 1);
  const intervalDays = intervals[intervalIndex];
  
  const nextReview = new Date(lastDate);
  nextReview.setDate(nextReview.getDate() + intervalDays);
  
  return {
    nextReview: formatDate(nextReview),
    lastRevised: lastDate,
    revisionCount,
    intervalDays,
    daysUntilReview: daysUntil(nextReview),
  };
}

export function getReviewStatus(meta, intervals = DEFAULT_INTERVALS) {
  const review = calculateNextReview(meta, intervals);
  
  if (!review) {
    return {
      status: 'unscheduled',
      urgency: 'unknown',
      emoji: '⚪',
    };
  }
  
  const { daysUntilReview } = review;
  
  if (daysUntilReview < 0) {
    return {
      ...review,
      status: 'overdue',
      urgency: 'overdue',
      emoji: '🔴',
      message: `${Math.abs(daysUntilReview)} days overdue`,
    };
  }
  
  if (daysUntilReview === 0) {
    return {
      ...review,
      status: 'today',
      urgency: 'today',
      emoji: '🟠',
      message: 'Review today',
    };
  }
  
  if (daysUntilReview <= 2) {
    return {
      ...review,
      status: 'soon',
      urgency: 'soon',
      emoji: '🟡',
      message: `Review in ${daysUntilReview} day${daysUntilReview > 1 ? 's' : ''}`,
    };
  }
  
  return {
    ...review,
    status: 'later',
    urgency: 'later',
    emoji: '🟢',
    message: `Review in ${daysUntilReview} days`,
  };
}

export function getProblemsForReview(problems, options = {}) {
  const { includeOverdue = true, includeToday = true, maxDays = null } = options;
  
  return problems
    .map(p => ({ ...p, review: getReviewStatus(p) }))
    .filter(p => {
      if (!p.review.nextReview) return false;
      
      const { urgency, daysUntilReview } = p.review;
      
      if (urgency === 'overdue') return includeOverdue;
      if (urgency === 'today') return includeToday;
      if (maxDays !== null) return daysUntilReview <= maxDays;
      
      return false;
    })
    .sort((a, b) => a.review.daysUntilReview - b.review.daysUntilReview);
}

export function getReviewStats(problems) {
  const stats = {
    total: problems.length,
    scheduled: 0,
    overdue: 0,
    today: 0,
    soon: 0,
    later: 0,
    unscheduled: 0,
    easy: 0,
    medium: 0,
    hard: 0,
  };
  
  for (const p of problems) {
    const review = getReviewStatus(p);
    stats.scheduled++;
    stats[review.urgency]++;
    
    const diff = (p.difficulty || '').toLowerCase();
    if (diff === 'easy') stats.easy++;
    else if (diff === 'medium') stats.medium++;
    else if (diff === 'hard') stats.hard++;
  }
  
  return stats;
}
