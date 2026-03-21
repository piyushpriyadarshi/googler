import path from 'path';
import fs from 'fs';
import {
  formatDate,
  getDifficultyEmoji,
  getStatusEmoji,
  relativePath,
  ensureDir,
  slugify,
} from './utils.js';
import { getReviewStatus, getReviewStats } from './spaced-repetition.js';

export function generateFolderReadme(folderData, config) {
  const { problems, folderPath, rootDir } = folderData;
  const { repoUrl } = config;
  
  const problemsWithReview = problems.map(p => ({
    ...p,
    review: getReviewStatus(p),
  }));
  
  problemsWithReview.sort((a, b) => {
    const urgencyOrder = { overdue: 0, today: 1, soon: 2, later: 3, unknown: 4 };
    const urgencyDiff = (urgencyOrder[a.review.urgency] ?? 4) - (urgencyOrder[b.review.urgency] ?? 4);
    if (urgencyDiff !== 0) return urgencyDiff;
    return (a.date || '').localeCompare(b.date || '');
  });
  
  const stats = getReviewStats(problems);
  const folderName = path.basename(folderPath);
  
  let md = `# ${formatFolderName(folderName)}\n\n`;
  
  md += `> 📊 **Stats**: ${stats.total} problem${stats.total !== 1 ? 's' : ''}`;
  md += ` | ${getDifficultyBreakdown(problems)}`;
  md += `\n`;
  
  if (stats.overdue + stats.today > 0) {
    md += `> 🔴 **Due for review**: ${stats.overdue + stats.today} problem${stats.overdue + stats.today !== 1 ? 's' : ''}\n`;
  }
  md += `\n---\n\n`;
  
  md += `## 📋 Quick Reference\n\n`;
  md += `| Problem | Difficulty | Status | Review | File |\n`;
  md += `|---------|------------|--------|--------|------|\n`;
  
  for (const p of problemsWithReview) {
    const relative = relativePath(rootDir, p.filePath);
    const fileUrl = repoUrl ? `${repoUrl}/${relative}` : null;
    const fileLink = fileUrl ? `[${path.basename(p.filePath)}](${fileUrl})` : path.basename(p.filePath);
    
    const diffEmoji = getDifficultyEmoji(p.difficulty);
    const statusEmoji = getStatusEmoji(p.status);
    const reviewBadge = formatReviewBadge(p.review);
    
    md += `| ${p.problem} | ${diffEmoji} ${p.difficulty || '-'} | ${statusEmoji} | ${reviewBadge} | ${fileLink} |\n`;
  }
  
  md += `\n---\n\n`;
  
  for (const p of problemsWithReview) {
    md += generateProblemSection(p, rootDir, config);
  }
  
  return md;
}

function formatFolderName(name) {
  return name
    .split(/[-_]/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function getDifficultyBreakdown(problems) {
  const counts = { easy: 0, medium: 0, hard: 0 };
  for (const p of problems) {
    const d = (p.difficulty || '').toLowerCase();
    if (counts.hasOwnProperty(d)) counts[d]++;
  }
  const parts = [];
  if (counts.easy) parts.push(`Easy: ${counts.easy}`);
  if (counts.medium) parts.push(`Medium: ${counts.medium}`);
  if (counts.hard) parts.push(`Hard: ${counts.hard}`);
  return parts.join(', ') || 'No difficulty set';
}

function formatReviewBadge(review) {
  if (!review.nextReview) return '⚪ Unscheduled';
  
  const { urgency, daysUntilReview, message } = review;
  
  switch (urgency) {
    case 'overdue':
      return `🔴 **${Math.abs(daysUntilReview)}d overdue**`;
    case 'today':
      return `🟠 **Today**`;
    case 'soon':
      return `🟡 ${daysUntilReview}d`;
    default:
      return `🟢 ${daysUntilReview}d`;
  }
}

function generateProblemSection(problem, rootDir, config) {
  const { repoUrl } = config;
  const relative = relativePath(rootDir, problem.filePath);
  const fileUrl = repoUrl ? `${repoUrl}/${relative}` : null;
  
  const tags = [
    problem.difficulty?.toLowerCase(),
    ...(problem.topic || []).map(t => t.toLowerCase().replace(/\s+/g, '')),
  ].filter(Boolean).map(t => `\`#${slugify(t)}\``).join(' ');
  
  const review = getReviewStatus(problem);
  const reviewBadge = formatReviewBadgeInline(review);
  
  let md = `## ${problem.problem}\n\n`;
  
  let headerLinks = [];
  if (problem.link) {
    const linkLabel = problem.link.includes('leetcode') ? 'LeetCode' : 
                      problem.link.includes('codeforces') ? 'Codeforces' : 
                      problem.link.includes('hackerrank') ? 'HackerRank' : 'Link';
    headerLinks.push(`[${linkLabel}](${problem.link})`);
  }
  if (fileUrl) {
    headerLinks.push(`[Code](${fileUrl})`);
  }
  
  md += `${tags} | ${headerLinks.join(' · ')} | ${reviewBadge}\n\n`;
  
  if (problem.description) {
    md += `> ${problem.description}\n\n`;
  }
  
  md += `<details>\n`;
  md += `<summary>💡 Solution</summary>\n\n`;
  
  if (problem.constraints) {
    const constraints = parseConstraints(problem.constraints);
    md += `> [!NOTE] Constraints\n`;
    md += `> \n`;
    for (const c of constraints) {
      md += `> - ${c}\n`;
    }
    md += `\n`;
  }
  
  if (problem.intuition) {
    md += `### Intuition\n\n${problem.intuition}\n\n`;
  }
  
  if (problem.stuck) {
    md += `> [!WARNING] Where I Got Stuck\n`;
    md += `> ${problem.stuck}\n\n`;
  }
  
  if (problem.edge) {
    const edges = parseConstraints(problem.edge);
    md += `> [!CAUTION] Edge Cases\n`;
    md += `> \n`;
    for (const e of edges) {
      md += `> - ${e}\n`;
    }
    md += `\n`;
  }
  
  md += `| Time | Space | Solved | Revised |\n`;
  md += `|------|-------|--------|--------|\n`;
  const solvedDate = problem.date || '-';
  const revisedDates = problem.revised?.length ? problem.revised.join(', ') : '-';
  md += `| ${problem.time || '-'} | ${problem.space || '-'} | ${solvedDate} | ${revisedDates} |\n`;
  
  md += `\n</details>\n\n`;
  
  return md;
}

function parseConstraints(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    return value.split(/[|,]/).map(c => c.trim()).filter(Boolean);
  }
  return [];
}

function formatReviewBadgeInline(review) {
  if (!review.nextReview) return '⚪ Unscheduled';
  
  const { urgency, daysUntilReview } = review;
  
  switch (urgency) {
    case 'overdue':
      return `🔴 **${Math.abs(daysUntilReview)}d overdue**`;
    case 'today':
      return `🟠 **Today**`;
    case 'soon':
      return `🟡 ${daysUntilReview}d`;
    default:
      return `🟢 ${daysUntilReview}d`;
  }
}

export function generateMasterIndex(folders, rootDir, config) {
  let md = `# 📚 Revision Index\n\n`;
  md += `> Generated: ${formatDate(new Date())}\n\n`;
  
  const allProblems = folders.flatMap(f => f.problems);
  const stats = getReviewStats(allProblems);
  
  md += `## 📊 Overview\n\n`;
  md += `| Metric | Count |\n`;
  md += `|--------|-------|\n`;
  md += `| Total Problems | ${stats.total} |\n`;
  md += `| Overdue | ${stats.overdue} |\n`;
  md += `| Due Today | ${stats.today} |\n`;
  md += `| Due Soon | ${stats.soon} |\n`;
  md += `| Up to Date | ${stats.later} |\n\n`;
  
  md += `## 📁 Folders\n\n`;
  
  for (const folder of folders) {
    const relative = relativePath(rootDir, folder.path);
    const folderStats = getReviewStats(folder.problems);
    const dueCount = folderStats.overdue + folderStats.today;
    
    md += `### [${formatFolderName(folder.name)}](./${relative}/README.md)\n`;
    md += `${folderStats.total} problems`;
    if (dueCount > 0) {
      md += ` | 🔴 ${dueCount} due`;
    }
    md += `\n\n`;
  }
  
  return md;
}

export function writeReadme(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content);
}

export function generateDailyRevision(problems, rootDir, config) {
  const { repoUrl } = config;
  const today = new Date();
  const dateStr = today.toLocaleDateString('en-US', { 
    day: '2-digit', 
    month: 'long',
    year: 'numeric'
  });
  const fileDateStr = today.toLocaleDateString('en-US', { 
    day: '2-digit', 
    month: 'long'
  }).replace(' ', '');
  
  const problemsWithReview = problems.map(p => ({
    ...p,
    review: getReviewStatus(p),
  }));
  
  problemsWithReview.sort((a, b) => {
    const urgencyOrder = { overdue: 0, today: 1, soon: 2, later: 3, unknown: 4 };
    const urgencyDiff = (urgencyOrder[a.review.urgency] ?? 4) - (urgencyOrder[b.review.urgency] ?? 4);
    if (urgencyDiff !== 0) return urgencyDiff;
    return (a.date || '').localeCompare(b.date || '');
  });
  
  const totalProblems = problemsWithReview.length;
  const overdueCount = problemsWithReview.filter(p => p.review.urgency === 'overdue').length;
  const todayCount = problemsWithReview.filter(p => p.review.urgency === 'today').length;
  const soonCount = problemsWithReview.filter(p => p.review.urgency === 'soon').length;
  
  let md = `# 📅 Revision - ${dateStr}\n\n`;
  
  md += `> 📊 **${totalProblems} problem${totalProblems !== 1 ? 's' : ''}** to revise\n`;
  md += `> 🔴 Overdue: ${overdueCount} | 🟠 Today: ${todayCount} | 🟡 Soon: ${soonCount}\n\n`;
  
  md += `---\n\n`;
  
  md += `## 📋 Quick Reference\n\n`;
  md += `| # | Problem | Difficulty | Topic | Link |\n`;
  md += `|---|---------|------------|-------|------|\n`;
  
  for (let i = 0; i < problemsWithReview.length; i++) {
    const p = problemsWithReview[i];
    const relative = relativePath(rootDir, p.filePath);
    const fileUrl = repoUrl ? `${repoUrl}/${relative}` : null;
    
    const diffEmoji = getDifficultyEmoji(p.difficulty);
    const topic = p.topic?.[0] || '-';
    
    let links = [];
    if (p.link) {
      links.push(`[Problem](${p.link})`);
    }
    if (fileUrl) {
      links.push(`[Code](${fileUrl})`);
    }
    
    md += `| ${i + 1} | ${p.problem} | ${diffEmoji} ${p.difficulty || '-'} | ${topic} | ${links.join(' · ')} |\n`;
  }
  
  md += `\n---\n\n`;
  
  for (const p of problemsWithReview) {
    md += generateProblemSection(p, rootDir, config);
  }
  
  md += `---\n\n`;
  md += `> ✅ All problems marked as revised on ${formatDate(today)}\n`;
  
  return {
    content: md,
    fileName: `Revision_${fileDateStr}.md`,
  };
}
