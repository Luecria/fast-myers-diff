/** Node 22 grader entry: read diff cases and write JSON patch answers. */
import { existsSync, readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { run } from './solve.js';

try {
  const inputDir = resolve(process.env.MAKEFUN_INPUT_DIR || '/input');
  const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
  let inputPath = join(inputDir, 'cases.json');
  if (!existsSync(inputPath)) {
    const filename = readdirSync(inputDir).find((name) => name.endsWith('.json'));
    if (!filename) throw new Error(`No JSON case file found in ${inputDir}`);
    inputPath = join(inputDir, filename);
  }

  const parsed = JSON.parse(readFileSync(inputPath, 'utf8'));
  let cases;
  if (Array.isArray(parsed)) {
    cases = parsed;
  } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.cases)) {
    cases = parsed.cases;
  } else if (parsed && typeof parsed === 'object' &&
             typeof parsed.old === 'string' && typeof parsed.new === 'string') {
    cases = [parsed];
  } else {
    throw new Error('Expected an array of cases, an object with cases, or one old/new case');
  }

  const results = cases.map((entry, index) => {
    const value = typeof entry === 'string' ? JSON.parse(entry) : entry;
    if (!value || typeof value.old !== 'string' || typeof value.new !== 'string') {
      throw new Error(`Case ${index} must contain old and new strings`);
    }
    return run(value);
  });
  const content = JSON.stringify(results);
  mkdirSync(outputDir, { recursive: true });
  const expectedPath = join(outputDir, 'expected.json');
  const answersPath = join(outputDir, 'answers.json');
  writeFileSync(expectedPath, content, 'utf8');
  writeFileSync(answersPath, content, 'utf8');
  console.log(`Processed ${results.length} cases`);
  console.log(`Wrote ${expectedPath}`);
  console.log(`Wrote ${answersPath}`);
  process.exitCode = 0;
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
