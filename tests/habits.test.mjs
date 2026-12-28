import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const server = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
const office = readFileSync(new URL('../public/office.js', import.meta.url), 'utf8');
test('habits auto-summarize with pending confirmation', () => {
  assert.match(server, /summarizeHabits/);
  assert.match(server, /extractHabitCandidates/);
  assert.match(server, /'pending', 'auto'/);
  assert.match(server, /\/habits\/summarize/);
  assert.match(server, /status === 'confirmed'/);
  assert.match(server, /记住\[:：\]/);
});
test('office habits panel', () => {
  assert.match(office, /'habits'/);
  assert.match(office, /自动总结待确认/);
  assert.match(office, /立即总结/);
});
