import fs from 'fs';

const REQUIRED_FIELDS = ['problem'];
const MULTI_VALUE_FIELDS = ['revised', 'topic', 'tags'];

export function parseMetadata(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const match = content.match(/\/\*\*[\s\S]*?\*\//);
  
  if (!match) return null;
  
  const doc = match[0];
  const meta = {};
  
  const lines = doc
    .split('\n')
    .map(l => l.trim().replace(/^\*\s?/, '').replace(/^\/\*\*|\*\/$/g, '').trim())
    .filter(Boolean);
  
  for (const line of lines) {
    const fieldMatch = line.match(/^@(\w+)\s+(.+)$/);
    if (fieldMatch) {
      const [, key, value] = fieldMatch;
      if (MULTI_VALUE_FIELDS.includes(key)) {
        meta[key] = value.split(',').map(v => v.trim()).filter(Boolean);
      } else {
        meta[key] = value.trim();
      }
    }
  }
  
  if (!REQUIRED_FIELDS.every(f => meta[f])) {
    return null;
  }
  
  meta.filePath = filePath;
  meta.status = meta.status || (meta.solved === 'true' ? 'solved' : 'unknown');
  
  return meta;
}

export function validateMetadata(meta) {
  const errors = [];
  
  if (!meta.problem) {
    errors.push('Missing @problem');
  }
  
  if (meta.difficulty && !['easy', 'medium', 'hard'].includes(meta.difficulty.toLowerCase())) {
    errors.push(`Invalid @difficulty: ${meta.difficulty}`);
  }
  
  if (meta.date && isNaN(new Date(meta.date))) {
    errors.push(`Invalid @date: ${meta.date}`);
  }
  
  return { valid: errors.length === 0, errors };
}

export function updateMetadata(filePath, updates) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const match = content.match(/\/\*\*[\s\S]*?\*\//);
  
  if (!match) return false;
  
  let doc = match[0];
  
  for (const [key, value] of Object.entries(updates)) {
    const regex = new RegExp(`(@${key}\\s+)[^\\n]+`, 'g');
    const newValue = Array.isArray(value) ? value.join(', ') : value;
    
    if (regex.test(doc)) {
      doc = doc.replace(regex, `$1${newValue}`);
    } else {
      const lastLine = doc.lastIndexOf('*');
      const insertPos = doc.lastIndexOf('\n', lastLine);
      doc = doc.slice(0, insertPos) + `\n * @${key} ${newValue}` + doc.slice(insertPos);
    }
  }
  
  const newContent = content.replace(/\/\*\*[\s\S]*?\*\//, doc);
  fs.writeFileSync(filePath, newContent);
  
  return true;
}
