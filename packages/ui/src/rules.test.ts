// Interface rules that can be checked by reading the code. They fail the build, so a slip is caught before it ships.
// The rules themselves are written out in ARCHITECTURE.md under "Interface rules".
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const SRC = new URL('.', import.meta.url).pathname;
function files(dir: string, ends: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path, ends) : path.endsWith(ends) ? [path] : [];
  });
}
const screens = files(SRC, '.tsx').filter((f) => !f.includes('Gallery') && !f.endsWith('.native.tsx'));
const variantOf = (line: string): string => /variant="(\w+)"/.exec(line)?.[1] ?? (/variant=\{/.test(line) ? 'varies' : 'primary');
const at = (file: string, i: number) => `${file.replace(SRC, '')}:${i + 1}`;

test('a row of buttons has one filled button, and it comes first', () => {
  const wrong: string[] = [];
  for (const file of screens) {
    const lines = readFileSync(file, 'utf8').split('\n');
    for (let i = 0; i < lines.length; i++) {
      // A run of buttons on neighbouring lines is one row of actions.
      if (!/^\s*(\{[^<]*)?<Button\b/.test(lines[i] ?? '') || /^\s*(\{[^<]*)?<Button\b/.test(lines[i - 1] ?? '')) continue;
      const run: string[] = [];
      for (let j = i; /^\s*(\{[^<]*)?<Button\b/.test(lines[j] ?? ''); j++) run.push(variantOf(lines[j] ?? ''));
      // Two branches of one choice (this button or that) are not a row.
      if (/^\s*[?:]/.test(lines[i] ?? '') || /^\s*[?:]/.test(lines[i + 1] ?? '')) continue;
      const filled = run.filter((v) => v === 'primary').length;
      if (filled > 1) wrong.push(`${at(file, i)}: ${filled} filled buttons in one row`);
      if (filled === 1 && run[0] !== 'primary') wrong.push(`${at(file, i)}: the filled button is not first`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('"Show more" buttons are small and outlined everywhere', () => {
  const wrong: string[] = [];
  for (const file of screens) {
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (!/<Button\b/.test(line) || !/Show (more|all|fewer|less)/.test(line)) return;
      if (!/size="sm"/.test(line) || variantOf(line) !== 'secondary') wrong.push(at(file, i));
    });
  }
  assert.deepEqual(wrong, []);
});

test('rows of actions are spaced the same', () => {
  const wrong: string[] = [];
  for (const file of files(SRC, '.styles.ts')) {
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      const gap = /^\s*(actions|pickActions): \{[^}]*gap: t\.space\[(\d)\]/.exec(line);
      if (gap && gap[2] !== '3') wrong.push(`${at(file, i)}: gap is space[${gap[2]}], rows of buttons use space[3]`);
    });
  }
  assert.deepEqual(wrong, []);
});

test('a section keeps its parts apart', () => {
  const section = readFileSync(join(SRC, 'components/Section/Section.styles.ts'), 'utf8');
  assert.match(section, /body: \{ gap: t\.space\[3\] \}/);
});
