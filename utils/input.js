import readline from 'readline';

/**
 * Reads all lines from stdin
 * Usage: const lines = await readLines();
 */
export function readLines() {
  return new Promise((resolve) => {
    const lines = [];
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: false
    });
    
    rl.on('line', (line) => lines.push(line.trim()));
    rl.on('close', () => resolve(lines));
  });
}

/**
 * Reads all input as single string
 * Usage: const raw = await readAll();
 */
export function readAll() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.on('data', chunk => data += chunk);
    process.stdin.on('end', () => resolve(data.trim()));
  });
}

/**
 * Parses space-separated numbers from first line
 * Usage: const [n, k] = await readNums();
 */
export async function readNums() {
  const lines = await readLines();
  return lines[0].split(/\s+/).map(Number);
}

/**
 * Parses matrix from remaining lines
 * Usage: const matrix = await readMatrix(lines, 1);
 */
export function parseMatrix(lines, startIdx = 0) {
  return lines.slice(startIdx).map(line => 
    line.split(/\s+/).map(Number)
  );
}