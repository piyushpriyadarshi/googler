import fs from 'fs';
import path from 'path';
import { parseMetadata } from './parser.js';

const DEFAULT_EXCLUDE = [
  'node_modules',
  '.git',
  'scripts',
  'tests',
  'utils',
];

const DEFAULT_INCLUDE = [
  'ds',
  'problems',
  'patterns',
  'algo',
  'designs',
  'prototypes',
];

export function walkDirectory(rootDir, options = {}) {
  const {
    include = DEFAULT_INCLUDE,
    exclude = DEFAULT_EXCLUDE,
    filePattern = /\.js$/,
    excludePattern = /\.(test|spec)\.js$/,
  } = options;

  const result = new Map();

  function walk(dir, depth = 0) {
    if (!fs.existsSync(dir)) return;
    
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        if (exclude.some(e => entry.name.includes(e))) continue;
        walk(fullPath, depth + 1);
      } else if (entry.isFile()) {
        if (!filePattern.test(entry.name)) continue;
        if (excludePattern.test(entry.name)) continue;
        
        const meta = parseMetadata(fullPath);
        if (!meta) continue;
        
        const folder = path.dirname(fullPath);
        if (!result.has(folder)) {
          result.set(folder, []);
        }
        result.get(folder).push(meta);
      }
    }
  }

  for (const inc of include) {
    const incPath = path.join(rootDir, inc);
    walk(incPath);
  }

  return result;
}

export function getAllProblems(rootDir, options = {}) {
  const folderMap = walkDirectory(rootDir, options);
  const all = [];
  
  for (const problems of folderMap.values()) {
    all.push(...problems);
  }
  
  return all;
}

export function getFolderStructure(rootDir, options = {}) {
  const folderMap = walkDirectory(rootDir, options);
  const structure = [];
  
  for (const [folder, problems] of folderMap) {
    const relative = path.relative(rootDir, folder);
    const parts = relative.split(path.sep);
    
    structure.push({
      path: folder,
      relative,
      depth: parts.length,
      name: parts[parts.length - 1] || parts[0],
      problemCount: problems.length,
      problems,
    });
  }
  
  return structure.sort((a, b) => a.relative.localeCompare(b.relative));
}
