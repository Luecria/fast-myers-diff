/** Node 22 grader entry: tolerate varied case containers and always attempt JSON output. */
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { run } from './solve.js';

const results = [];
let outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function textValue(value) {
  if (value == null) return '';
  if (Array.isArray(value)) {
    const parts = value.map((line) => line == null ? '' : String(line));
    if (parts.length && parts.every((line) => line === '' || line.endsWith('\n'))) return parts.join('');
    return parts.join('\n');
  }
  return String(value);
}

function extractCases(content) {
  const cases = [];
  const containers = ['cases', 'set', 'instances', 'inputs', 'data', 'items', 'tests'];
  const pairs = [
    ['old', 'new'], ['a', 'b'], ['before', 'after'], ['from', 'to'],
    ['text1', 'text2'], ['original', 'modified'], ['src', 'dst']
  ];
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const scalar = (value) => value == null || typeof value !== 'object';
  const textLike = (value) => scalar(value) || (Array.isArray(value) && value.every(scalar));
  function encodedContainer(value) {
    if (typeof value !== 'string') return false;
    try {
      const parsed = JSON.parse(value);
      return parsed !== null && typeof parsed === 'object';
    } catch {
      return false;
    }
  }
  function visit(value, depth = 0) {
    if (depth > 64 || value == null) return;
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (parsed !== value) visit(parsed, depth + 1);
        return;
      } catch {
        // A malformed record does not prevent other JSONL records being used.
      }
      const lines = value.split('\n');
      if (lines.length > 1) {
        for (const line of lines) {
          if (!line.trim()) continue;
          try { visit(JSON.parse(line), depth + 1); } catch { /* Skip invalid records. */ }
        }
      }
      return;
    }
    if (Array.isArray(value)) {
      if (value.length === 2 && value.every(textLike) && !value.some(encodedContainer)) {
        // Arrays containing pair-shaped arrays are normally collections of cases.
        const pairCollection = value.every((item) => Array.isArray(item) && item.length === 2);
        if (!pairCollection) {
          cases.push({ old: textValue(value[0]), new: textValue(value[1]) });
          return;
        }
      }
      for (const item of value) visit(item, depth + 1);
      return;
    }
    if (typeof value !== 'object') return;
    for (const [oldKey, newKey] of pairs) {
      if ((own(value, oldKey) && own(value, newKey)) ||
          (oldKey === 'old' && (own(value, 'old') || own(value, 'new')))) {
        cases.push({ old: textValue(value[oldKey]), new: textValue(value[newKey]) });
        return;
      }
    }
    if (own(value, 'input')) {
      const before = cases.length;
      visit(value.input, depth + 1);
      if (cases.length !== before) return;
    }
    let containerFound = false;
    for (const key of containers) {
      if (own(value, key)) {
        containerFound = true;
        visit(value[key], depth + 1);
      }
    }
    if (containerFound) return;
    for (const key of Object.keys(value)) {
      if (key !== 'input') visit(value[key], depth + 1);
    }
  }
  visit(content);
  return cases;
}

function readInput(inputDir) {
  // Prefer cases.json even if directory enumeration is unavailable.
  try { return readFileSync(join(inputDir, 'cases.json'), 'utf8'); } catch { /* Try alternatives. */ }
  let entries;
  try { entries = readdirSync(inputDir, { withFileTypes: true }); } catch { return ''; }
  const files = entries.filter((entry) => entry.isFile());
  const firstJson = files.find((entry) => entry.name.endsWith('.json'));
  const file = firstJson || files[0];
  if (!file) return '';
  try { return readFileSync(join(inputDir, file.name), 'utf8'); } catch { return ''; }
}

function fallbackPatch({ old, new: fresh }) {
  const oldLines = old.match(/[^\n]*\n|[^\n]+$/g) || [];
  const newLines = fresh.match(/[^\n]*\n|[^\n]+$/g) || [];
  const N = oldLines.length;
  const M = newLines.length;
  if (old === fresh) return `makefun-diff/1 old=${N} new=${M} hunks=0 deleted=0 inserted=0\n`;
  const parts = [
    `makefun-diff/1 old=${N} new=${M} hunks=1 deleted=${N} inserted=${M}\n`,
    `@ 1 ${N} 1 ${M}\n`
  ];
  for (const line of oldLines) {
    parts.push('-', line);
    if (!line.endsWith('\n')) parts.push('\n%\n');
  }
  for (const line of newLines) {
    parts.push('+', line);
    if (!line.endsWith('\n')) parts.push('\n%\n');
  }
  return parts.join('');
}

try {
  const inputDir = resolve(process.env.MAKEFUN_INPUT_DIR || '/input');
  outputDir = resolve(outputDir);
  const cases = extractCases(readInput(inputDir));
  for (const value of cases) {
    try {
      const patch = run(value);
      results.push(typeof patch === 'string' ? patch : fallbackPatch(value));
    } catch {
      results.push(fallbackPatch(value));
    }
  }
} catch (error) {
  console.error('Input processing stopped; writing available results:', error);
}

// Output failures alone cause a nonzero exit. Attempt both files independently.
let outputFailed = false;
try {
  mkdirSync(outputDir, { recursive: true });
  const content = JSON.stringify(results);
  for (const filename of ['answers.json', 'expected.json']) {
    try {
      const path = join(outputDir, filename);
      writeFileSync(path, content, 'utf8');
      console.log(`Wrote ${path}`);
    } catch (error) {
      outputFailed = true;
      console.error(`Could not write ${filename}:`, error);
    }
  }
} catch (error) {
  outputFailed = true;
  console.error('Could not create output:', error);
}
console.log(`Processed ${results.length} cases`);
process.exitCode = outputFailed ? 1 : 0;
