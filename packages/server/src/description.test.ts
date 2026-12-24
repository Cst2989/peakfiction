import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanDescription } from './titles';

test('descriptions become plain text and keep the line that names their source', () => {
  assert.equal(cleanDescription(null), null);
  assert.equal(cleanDescription('Too short.'), null);
  assert.equal(
    cleanDescription('A boy looks for a <b>radio host</b> called [Apollo](https://example.com/a).<br>\n\n\n\n(Source: K MANGA)'),
    'A boy looks for a radio host called Apollo.\n\n(Source: K MANGA)',
  );
  assert.equal(cleanDescription(`**Bold** start, then a long tale of ${'x'.repeat(5000)}`)?.length, 4000);
});
