#!/usr/bin/env node

import path from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';
import { config } from 'dotenv';
import { getAllProblems } from './lib/walker.js';
import { getProblemsForReview, getReviewStatus, getReviewStats } from './lib/spaced-repetition.js';
import { updateMetadata } from './lib/parser.js';
import { formatDate } from './lib/utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

config({ path: path.join(ROOT, '.env') });

async function loadConfig() {
    const configPath = path.join(ROOT, 'revision.config.js');
    if (existsSync(configPath)) {
        return import(configPath).then(m => m.default);
    }
    return {
        include: ['ds', 'problems', 'patterns', 'algo', 'designs', 'prototypes'],
        exclude: ['node_modules', '.git', 'scripts', 'tests', 'utils'],
        repoUrl: null,
    };
}

function getStreak(problems) {
    const today = formatDate(new Date());
    const revisedDates = new Set();
    
    for (const p of problems) {
        if (p.date) revisedDates.add(p.date);
        if (p.revised) {
            for (const d of p.revised) {
                revisedDates.add(d);
            }
        }
    }
    
    const sortedDates = Array.from(revisedDates).sort().reverse();
    let streak = 0;
    let checkDate = new Date(today);
    
    for (let i = 0; i < sortedDates.length; i++) {
        const checkStr = formatDate(checkDate);
        if (sortedDates.includes(checkStr)) {
            streak++;
            checkDate.setDate(checkDate.getDate() - 1);
        } else {
            break;
        }
    }
    
    return streak;
}

function generateEmailContent(dueProblems, allProblems, config) {
    const today = new Date();
    const dateStr = today.toLocaleDateString('en-US', { 
        weekday: 'long',
        day: 'numeric', 
        month: 'long',
        year: 'numeric'
    });
    
    const streak = getStreak(allProblems);
    const stats = getReviewStats(allProblems);
    
    const difficultyColors = {
        easy: '#22c55e',
        medium: '#eab308',
        hard: '#ef4444'
    };
    
    let problemsHtml = '';
    
    for (let i = 0; i < dueProblems.length; i++) {
        const p = dueProblems[i];
        const review = p.review;
        const diff = (p.difficulty || 'medium').toLowerCase();
        const color = difficultyColors[diff] || '#6b7280';
        const topic = p.topic?.[0] || 'General';
        
        const githubDevUrl = p.filePath 
            ? `https://github.dev/piyushpriyadarshi/googler/blob/main/${path.relative(ROOT, p.filePath)}`
            : '#';
        
        const urgencyBadge = review.urgency === 'overdue' 
            ? '<span style="background: #ef4444; color: white; padding: 2px 8px; border-radius: 4px;">OVERDUE</span>'
            : review.urgency === 'today'
            ? '<span style="background: #f97316; color: white; padding: 2px 8px; border-radius: 4px;">TODAY</span>'
            : '<span style="background: #eab308; color: white; padding: 2px 8px; border-radius: 4px;">SOON</span>';
        
        problemsHtml += `
            <div style="background: #f8fafc; border-radius: 8px; padding: 16px; margin-bottom: 12px; border-left: 4px solid ${color};">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <h3 style="margin: 0; font-size: 18px; color: #1e293b;">${i + 1}. ${p.problem}</h3>
                    ${urgencyBadge}
                </div>
                <div style="color: #64748b; margin-bottom: 12px;">
                    <span style="background: ${color}; color: white; padding: 2px 8px; border-radius: 4px; font-size: 12px; text-transform: uppercase;">${diff}</span>
                    <span style="margin-left: 8px;">${topic}</span>
                    <span style="margin-left: 8px;">⏱️ ${p.time || '?'} | 💾 ${p.space || '?'}</span>
                </div>
                <div style="margin-top: 12px;">
                    <a href="${githubDevUrl}" style="background: #3b82f6; color: white; padding: 8px 16px; border-radius: 6px; text-decoration: none; font-size: 14px; margin-right: 8px;">Open in GitHub.dev</a>
                    ${p.link ? `<a href="${p.link}" style="color: #3b82f6; text-decoration: none; font-size: 14px;">View Problem →</a>` : ''}
                </div>
            </div>
        `;
    }
    
    if (dueProblems.length === 0) {
        problemsHtml = `
            <div style="text-align: center; padding: 40px; background: #f0fdf4; border-radius: 8px;">
                <div style="font-size: 48px; margin-bottom: 16px;">🎉</div>
                <h3 style="color: #16a34a; margin: 0;">All caught up!</h3>
                <p style="color: #64748b; margin-top: 8px;">No problems due for revision today.</p>
            </div>
        `;
    }
    
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f1f5f9; margin: 0; padding: 20px;">
    <div style="max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%); border-radius: 12px; padding: 24px; margin-bottom: 24px; color: white;">
            <h1 style="margin: 0; font-size: 24px;">📅 Daily Revision</h1>
            <p style="margin: 8px 0 0 0; opacity: 0.9;">${dateStr}</p>
        </div>
        <div style="display: flex; gap: 12px; margin-bottom: 24px;">
            <div style="flex: 1; background: white; border-radius: 8px; padding: 16px; text-align: center; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                <div style="font-size: 32px;">🔥</div>
                <div style="font-size: 24px; font-weight: bold; color: #1e293b;">${streak}</div>
                <div style="color: #64748b; font-size: 12px;">Day Streak</div>
            </div>
            <div style="flex: 1; background: white; border-radius: 8px; padding: 16px; text-align: center; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                <div style="font-size: 32px;">📋</div>
                <div style="font-size: 24px; font-weight: bold; color: #1e293b;">${dueProblems.length}</div>
                <div style="color: #64748b; font-size: 12px;">Due Today</div>
            </div>
            <div style="flex: 1; background: white; border-radius: 8px; padding: 16px; text-align: center; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                <div style="font-size: 32px;">✅</div>
                <div style="font-size: 24px; font-weight: bold; color: #1e293b;">${stats.total}</div>
                <div style="color: #64748b; font-size: 12px;">Total Solved</div>
            </div>
        </div>
        <div style="background: white; border-radius: 12px; padding: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
            <h2 style="margin: 0 0 16px 0; font-size: 18px; color: #1e293b;">Today's Problems</h2>
            ${problemsHtml}
        </div>
        <div style="margin-top: 24px; padding: 16px; background: #f8fafc; border-radius: 8px; text-align: center;">
            <p style="margin: 0; color: #64748b; font-size: 14px;">
                📊 Stats: ${stats.total} total | 
                <span style="color: #22c55e;">${stats.easy || 0} easy</span> | 
                <span style="color: #eab308;">${stats.medium || 0} medium</span> | 
                <span style="color: #ef4444;">${stats.hard || 0} hard</span>
            </p>
        </div>
        <div style="margin-top: 24px; text-align: center; color: #94a3b8; font-size: 12px;">
            <p style="margin: 0;">Powered by GitHub Actions + Brevo</p>
        </div>
    </div>
</body>
</html>
    `;
}

function generateTextContent(dueProblems, allProblems) {
    const today = new Date();
    const dateStr = today.toLocaleDateString('en-US', { 
        weekday: 'long',
        day: 'numeric', 
        month: 'long',
        year: 'numeric'
    });
    
    const streak = getStreak(allProblems);
    const stats = getReviewStats(allProblems);
    
    let text = `📅 Daily Revision - ${dateStr}\n\n`;
    text += `🔥 Streak: ${streak} days | 📋 Due: ${dueProblems.length} | ✅ Total: ${stats.total}\n\n`;
    text += `${'='.repeat(50)}\n\n`;
    
    if (dueProblems.length === 0) {
        text += `🎉 All caught up! No problems due for revision today.\n`;
    } else {
        text += `Today's Problems:\n\n`;
        
        for (let i = 0; i < dueProblems.length; i++) {
            const p = dueProblems[i];
            const review = p.review;
            const topic = p.topic?.[0] || 'General';
            const urgency = review.urgency === 'overdue' ? '🔴 OVERDUE' : 
                            review.urgency === 'today' ? '🟠 TODAY' : '🟡 SOON';
            
            text += `${i + 1}. ${p.problem}\n`;
            text += `   ${p.difficulty || 'Medium'} | ${topic} | ${urgency}\n`;
            text += `   ${p.time || '?'} | ${p.space || '?'}\n`;
            if (p.link) text += `   ${p.link}\n`;
            text += `\n`;
        }
    }
    
    text += `${'='.repeat(50)}\n`;
    text += `📊 Stats: ${stats.total} total | Easy: ${stats.easy || 0} | Medium: ${stats.medium || 0} | Hard: ${stats.hard || 0}\n`;
    
    return text;
}

async function sendEmail(htmlContent, textContent) {
    const apiKey = process.env.BREVO_API_KEY;
    const emailTo = process.env.EMAIL_TO;
    const emailFrom = process.env.EMAIL_FROM || 'revision@googler.dev';
    
    if (!apiKey || !emailTo) {
        console.error('❌ Missing BREVO_API_KEY or EMAIL_TO');
        console.log('\n📧 Email preview (not sent):\n');
        console.log(textContent);
        return false;
    }
    
    const today = new Date().toLocaleDateString('en-US', { 
        day: 'numeric', 
        month: 'long',
        year: 'numeric'
    });
    
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
            'accept': 'application/json',
            'content-type': 'application/json',
            'api-key': apiKey,
        },
        body: JSON.stringify({
            sender: {
                name: 'Daily Revision',
                email: emailFrom
            },
            to: [
                {
                    email: emailTo,
                    name: 'Developer'
                }
            ],
            subject: `📅 Daily Revision - ${today}`,
            htmlContent,
            textContent
        })
    });
    
    if (!response.ok) {
        const error = await response.text();
        console.error('❌ Failed to send email:', error);
        return false;
    }
    
    console.log('✅ Email sent successfully!');
    return true;
}

async function main() {
    console.log('📧 Daily Revision Email\n');
    console.log('═'.repeat(50));
    
    const config = await loadConfig();
    
    const problems = getAllProblems(ROOT, {
        include: config.include,
        exclude: config.exclude
    });
    
    const dueProblems = getProblemsForReview(problems, {
        includeOverdue: true,
        includeToday: true,
        maxDays: 7
    });
    
    console.log(`\n📊 Found ${dueProblems.length} problems due for revision`);
    console.log(`📋 Total problems: ${problems.length}\n`);
    
    const htmlContent = generateEmailContent(dueProblems, problems, config);
    const textContent = generateTextContent(dueProblems, problems);
    
    const emailSent = await sendEmail(htmlContent, textContent);
    
    const autoMark = process.env.AUTO_MARK_REVISED === 'true';
    
    if (autoMark && dueProblems.length > 0) {
        console.log('\n🔄 Auto-marking problems as revised...');
        const today = formatDate(new Date());
        
        for (const p of dueProblems) {
            updateMetadata(p.filePath, { revised: [today] });
            console.log(`  ✓ ${p.problem}`);
        }
        
        console.log(`\n✅ Marked ${dueProblems.length} problems as revised`);
    }
    
    console.log('\n' + '═'.repeat(50));
    console.log('✅ Done!');
}

main().catch(err => {
    console.error('Error:', err.message);
    process.exit(1);
});
