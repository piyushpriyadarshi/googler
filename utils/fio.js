import * as fs from 'fs';

const data = fs.readFileSync(0, 'utf-8'); // 0 = stdin
const lines = data.trim().split('\n');

export const input = {
  lines,
  line: (idx) => lines[idx],
  nums: (idx) => lines[idx].split(/\s+/).map(Number),
  matrix: (start, end) => lines.slice(start, end).map(l => l.split(/\s+/).map(Number)),
  all: () => data
};