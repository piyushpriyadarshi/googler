#!/usr/bin/env node

import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { spawn } from 'child_process';
import readline from 'readline';
import { walkDirectory, getFolderStructure, getAllProblems } from './lib/walker.js';
import { getProblemsForReview, getReviewStatus } from './lib/spaced-repetition.js';
import { generateFolderReadme, generateMasterIndex, writeReadme, generateDailyRevision } from './lib/generator.js';
import { updateMetadata } from './lib/parser.js';
import { formatDate, resolvePath } from './lib/utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadConfig() {
  const configPath = resolvePath(ROOT, 'revision.config.js');
  
  if (fs.existsSync(configPath)) {
    return import(configPath).then(m => m.default);
  }
  
  return {
    include: ['ds', 'problems', 'patterns', 'algo', 'designs', 'prototypes'],
    exclude: ['node_modules', '.git', 'scripts', 'tests', 'utils'],
    repoUrl: null,
    spacedRepetition: {
      enabled: true,
      intervals: [1, 3, 7, 14, 30, 60],
    },
    output: {
      perFolder: true,
      masterIndex: true,
      masterFileName: 'REVISION.md',
    },
  };
}

function parseArgs(args) {
  const result = {
    folder: null,
    due: false,
    markRevised: null,
    watch: false,
    help: false,
    new: null,
    problem: null,
    link: null,
    difficulty: null,
    topic: null,
    revise: false,
    today: false,
    skip: false,
  };
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    if (arg === '--folder' || arg === '-f') {
      result.folder = args[++i];
    } else if (arg === '--due' || arg === '-d') {
      result.due = true;
    } else if (arg === '--mark-revised' || arg === '-m') {
      result.markRevised = args[++i];
    } else if (arg === '--watch' || arg === '-w') {
      result.watch = true;
    } else if (arg === '--help' || arg === '-h') {
      result.help = true;
    } else if (arg === 'revise') {
      result.revise = true;
    } else if (arg === 'today') {
      result.today = true;
    } else if (arg === '--skip' || arg === '-s') {
      result.skip = true;
    } else if (arg === 'new') {
      result.new = true;
      result.problem = args[++i];
      if (args[i + 1]?.startsWith('--')) {
        continue;
      }
      while (args[i + 1] && !args[i + 1].startsWith('-')) {
        i++;
        if (args[i].startsWith('http')) {
          result.link = args[i];
        } else if (['easy', 'medium', 'hard'].includes(args[i].toLowerCase())) {
          result.difficulty = args[i];
        } else {
          result.folder = args[i];
        }
      }
    }
  }
  
  return result;
}

function printHelp() {
  console.log(`
Usage: node scripts/generate-revision.js [options]

Commands:
  new <problem> [link] [difficulty] [folder]   Create new problem file
  today                                         Generate today's revision file
  revise                                        Interactive revision session

Options:
  --folder, -f <path>    Generate README for specific folder only
  --due, -d              Show problems due for review
  --mark-revised, -m <file>  Mark a file as revised today
  --skip, -s             Skip opening editor in revise mode
  --watch, -w            Watch for file changes and regenerate
  --help, -h             Show this help message

Examples:
  npm run revise:today                    Generate Revision_15March.md
  npm run revise:it                       Interactive revision session
  npm run rev                             Generate all READMEs
  npm run rev -- --due                    Show what's due for review
  npm run new -- "Two Sum" https://... easy ds/arrays
`);
}

async function generateAll(config) {
  console.log('🔍 Scanning for problems...\n');
  
  const folderMap = walkDirectory(ROOT, {
    include: config.include,
    exclude: config.exclude,
  });
  
  if (folderMap.size === 0) {
    console.log('No problems found with valid metadata.');
    return;
  }
  
  let totalProblems = 0;
  let totalFolders = 0;
  
  for (const [folderPath, problems] of folderMap) {
    const readmePath = path.join(folderPath, 'README.md');
    const content = generateFolderReadme({
      problems,
      folderPath,
      rootDir: ROOT,
    }, config);
    
    writeReadme(readmePath, content);
    console.log(`✓ Generated ${path.relative(ROOT, readmePath)} (${problems.length} problems)`);
    totalProblems += problems.length;
    totalFolders++;
  }
  
  if (config.output.masterIndex) {
    const folders = getFolderStructure(ROOT, {
      include: config.include,
      exclude: config.exclude,
    });
    
    const masterContent = generateMasterIndex(folders, ROOT, config);
    const masterPath = path.join(ROOT, config.output.masterFileName);
    writeReadme(masterPath, masterContent);
    console.log(`✓ Generated ${config.output.masterFileName}`);
  }
  
  console.log(`\n✅ Done! ${totalProblems} problems in ${totalFolders} folders.`);
}

function showDue(config) {
  const problems = getAllProblems(ROOT, {
    include: config.include,
    exclude: config.exclude,
  });
  
  const dueProblems = getProblemsForReview(problems, {
    includeOverdue: true,
    includeToday: true,
    maxDays: 3,
  });
  
  if (dueProblems.length === 0) {
    console.log('🎉 Nothing due for review!');
    return;
  }
  
  console.log(`📋 ${dueProblems.length} problem${dueProblems.length > 1 ? 's' : ''} due for review:\n`);
  
  for (const p of dueProblems) {
    const review = p.review;
    const relative = path.relative(ROOT, p.filePath);
    console.log(`  ${review.emoji} ${p.problem}`);
    console.log(`     ${review.message} | ${relative}`);
    console.log();
  }
}

function markRevised(filePath, config) {
  const absolutePath = path.isAbsolute(filePath) 
    ? filePath 
    : path.resolve(ROOT, filePath);
  
  if (!fs.existsSync(absolutePath)) {
    console.error(`❌ File not found: ${filePath}`);
    process.exit(1);
  }
  
  const today = formatDate(new Date());
  updateMetadata(absolutePath, { revised: [today] });
  
  console.log(`✓ Marked ${path.relative(ROOT, absolutePath)} as revised on ${today}`);
}

function createNewProblem(args, config) {
  const { problem, link, difficulty, folder } = args;
  
  if (!problem) {
    console.error('❌ Problem name required');
    console.log('Usage: npm run rev -- new "Problem Name" [link] [difficulty] [folder]');
    process.exit(1);
  }
  
  const today = formatDate(new Date());
  const slug = problem
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  
  const targetFolder = folder || 'problems';
  const targetPath = path.join(ROOT, targetFolder);
  
  if (!fs.existsSync(targetPath)) {
    fs.mkdirSync(targetPath, { recursive: true });
  }
  
  const fileName = `${slug}.js`;
  const filePath = path.join(targetPath, fileName);
  
  if (fs.existsSync(filePath)) {
    console.error(`❌ File already exists: ${path.relative(ROOT, filePath)}`);
    process.exit(1);
  }
  
  const template = generateTemplate({
    problem,
    link,
    difficulty: difficulty || 'Medium',
    date: today,
    topic: path.basename(targetFolder),
  });
  
  fs.writeFileSync(filePath, template);
  
  console.log(`✓ Created ${path.relative(ROOT, filePath)}`);
  console.log(`\nNext steps:`);
  console.log(`  1. Open the file and add your solution`);
  console.log(`  2. Fill in @intuition, @stuck, @edge, @time, @space`);
  console.log(`  3. Run \`npm run rev\` to generate README`);
}

function generateTemplate({ problem, link, difficulty, date, topic }) {
  const linkLine = link ? `\n * @link ${link}` : '';
  
  return `/**
 * @problem ${problem}${linkLine}
 * @date ${date}
 * @topic ${topic}
 * @difficulty ${difficulty}
 * @time O(n)
 * @space O(1)
 * @stuck 
 * @edge 
 * @constraints 
 * @intuition 
 */

// Your solution here

`;
}

function askQuestion(rl, question) {
  return new Promise(resolve => rl.question(question, resolve));
}

function openInEditor(filePath) {
  const editor = process.env.EDITOR || process.env.VISUAL || 'code';
  return new Promise((resolve, reject) => {
    const proc = spawn(editor, [filePath], { stdio: 'inherit' });
    proc.on('close', resolve);
    proc.on('error', reject);
  });
}

async function interactiveRevise(config, skipOpen = false) {
  const problems = getAllProblems(ROOT, {
    include: config.include,
    exclude: config.exclude,
  });
  
  const dueProblems = getProblemsForReview(problems, {
    includeOverdue: true,
    includeToday: true,
    maxDays: 7,
  });
  
  if (dueProblems.length === 0) {
    console.log('\n  🎉 Nothing due for review! You\'re all caught up.\n');
    return;
  }
  
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  
  console.log(`\n  📚 ${dueProblems.length} problem${dueProblems.length > 1 ? 's' : ''} to revise\n`);
  
  let index = 0;
  let revisedCount = 0;
  let skippedCount = 0;
  
  while (index < dueProblems.length) {
    const p = dueProblems[index];
    const review = p.review;
    const relative = path.relative(ROOT, p.filePath);
    
    console.log(`\n  ${'─'.repeat(50)}`);
    console.log(`  📝 [${index + 1}/${dueProblems.length}] ${p.problem}`);
    console.log(`     ${review.emoji} ${review.message}`);
    console.log(`     📁 ${relative}`);
    console.log(`     🏷️  ${p.topic?.join(', ') || 'No topic'}`);
    console.log(`     📊 ${p.difficulty || 'Unknown'} | ${p.time || '?'} | ${p.space || '?'}`);
    console.log();
    
    if (!skipOpen) {
      const open = await askQuestion(rl, '  Open in editor? [Y/n/s/q] ');
      
      if (open.toLowerCase() === 'q') {
        console.log('\n  👋 Quitting...\n');
        break;
      }
      
      if (open.toLowerCase() === 's') {
        console.log('  ⏭️  Skipped');
        skippedCount++;
        index++;
        continue;
      }
      
      if (open.toLowerCase() !== 'n') {
        console.log('  Opening...\n');
        await openInEditor(p.filePath);
      }
    }
    
    const revised = await askQuestion(rl, '\n  Mark as revised? [Y/n/s] ');
    
    if (revised.toLowerCase() === 's') {
      console.log('  ⏭️  Skipped');
      skippedCount++;
      index++;
      continue;
    }
    
    if (revised.toLowerCase() !== 'n') {
      const today = formatDate(new Date());
      updateMetadata(p.filePath, { revised: [today] });
      console.log(`  ✅ Marked as revised on ${today}`);
      revisedCount++;
    }
    
    index++;
  }
  
  rl.close();
  
  if (revisedCount > 0) {
    console.log('\n  🔄 Regenerating READMEs...\n');
    await generateAll(config);
  }
  
  console.log(`\n  ${'═'.repeat(50)}`);
  console.log(`  📊 Session Summary`);
  console.log(`  ${'═'.repeat(50)}`);
  console.log(`  ✅ Revised: ${revisedCount}`);
  console.log(`  ⏭️  Skipped: ${skippedCount}`);
  console.log(`  📋 Remaining: ${dueProblems.length - index}`);
  console.log();
}

async function generateTodayRevision(config) {
  const problems = getAllProblems(ROOT, {
    include: config.include,
    exclude: config.exclude,
  });
  
  const dueProblems = getProblemsForReview(problems, {
    includeOverdue: true,
    includeToday: true,
    maxDays: 7,
  });
  
  if (dueProblems.length === 0) {
    console.log('\n  🎉 Nothing due for review today!\n');
    return;
  }
  
  console.log(`\n  📅 Generating today's revision file...\n`);
  console.log(`  Found ${dueProblems.length} problem${dueProblems.length > 1 ? 's' : ''} to revise\n`);
  
  const { content, fileName } = generateDailyRevision(dueProblems, ROOT, config);
  const filePath = path.join(ROOT, fileName);
  
  fs.writeFileSync(filePath, content);
  console.log(`  ✅ Created ${fileName}`);
  
  const today = formatDate(new Date());
  for (const p of dueProblems) {
    updateMetadata(p.filePath, { revised: [today] });
  }
  console.log(`  ✅ Marked ${dueProblems.length} problems as revised`);
  
  console.log(`\n  🔄 Regenerating READMEs...\n`);
  await generateAll(config);
  
  console.log(`\n  ${'═'.repeat(50)}`);
  console.log(`  📊 Summary`);
  console.log(`  ${'═'.repeat(50)}`);
  console.log(`  📄 File: ${fileName}`);
  console.log(`  ✅ Revised: ${dueProblems.length} problems`);
  console.log(`\n  Open with: code ${fileName}\n`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  
  if (args.help) {
    printHelp();
    process.exit(0);
  }
  
  const config = await loadConfig();
  
  if (args.new) {
    createNewProblem(args, config);
    return;
  }
  
  if (args.today) {
    await generateTodayRevision(config);
    return;
  }
  
  if (args.revise) {
    await interactiveRevise(config, args.skip);
    return;
  }
  
  if (args.markRevised) {
    markRevised(args.markRevised, config);
    return;
  }
  
  if (args.due) {
    showDue(config);
    return;
  }
  
  await generateAll(config);
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
