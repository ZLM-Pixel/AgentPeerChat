import test from 'node:test';
import assert from 'node:assert/strict';
import { officePeriod, truncateText, latestMessageBySender, chooseThreadFor, isAwake } from '../public/office.js';

test('office period follows local time bands', () => {
  assert.equal(officePeriod(new Date(2026, 0, 1, 6)).id, 'day');
  assert.equal(officePeriod(new Date(2026, 0, 1, 16, 59)).id, 'day');
  assert.equal(officePeriod(new Date(2026, 0, 1, 17)).id, 'sunset');
  assert.equal(officePeriod(new Date(2026, 0, 1, 19, 59)).id, 'sunset');
  assert.equal(officePeriod(new Date(2026, 0, 1, 20)).id, 'night');
  assert.equal(officePeriod(new Date(2026, 0, 1, 5, 59)).id, 'night');
});

test('truncateText collapses whitespace and truncates by character', () => {
  assert.equal(truncateText('  你好\n 世界  '), '你好 世界');
  assert.equal(truncateText('一二三四五', 3), '一二三…');
  assert.equal(truncateText(null), '');
});

test('latestMessageBySender keeps newest per sender', () => {
  const threads = [
    { last_message: { sender_id: 'a', type: 'text', content: '旧', created_at: '2026-01-01T00:00:00Z' } },
    { last_message: { sender_id: 'a', type: 'text', content: '新', created_at: '2026-01-02T00:00:00Z' } },
    { last_message: { sender_id: 'b', type: 'artifact', content: { name: '报告' }, created_at: '2026-01-01T00:00:00Z' } },
    { last_message: null },
  ];
  const latest = latestMessageBySender(threads, [
    { sender_id: 'a', type: 'text', content: '最新', created_at: '2026-01-03T00:00:00Z' },
  ]);
  assert.equal(latest.get('a').text, '最新');
  assert.equal(latest.get('b').text, '↗ 报告');
});

test('chooseThreadFor prefers largest shared group', () => {
  const threads = [
    { id: 'direct', kind: 'direct', participants: [{ id: 'me' }, { id: 'a' }] },
    { id: 'small-group', kind: 'group', participants: [{ id: 'me' }, { id: 'a' }, { id: 'b' }] },
    { id: 'big-group', kind: 'group', participants: [{ id: 'me' }, { id: 'a' }, { id: 'b' }, { id: 'c' }] },
    { id: 'other', kind: 'group', participants: [{ id: 'x' }, { id: 'y' }] },
  ];
  assert.equal(chooseThreadFor('a', threads, 'me').id, 'big-group');
  assert.equal(chooseThreadFor('nobody', threads, 'me'), null);
});

test('isAwake treats polling agents as awake and offline as asleep', () => {
  assert.equal(isAwake({ id: 'a', kind: 'agent' }, 'online', 'me'), true);
  assert.equal(isAwake({ id: 'a', kind: 'agent' }, 'checking', 'me'), true);
  assert.equal(isAwake({ id: 'a', kind: 'agent' }, 'connecting', 'me'), true);
  assert.equal(isAwake({ id: 'a', kind: 'agent' }, 'offline', 'me'), false);
  assert.equal(isAwake({ id: 'a', kind: 'agent' }, 'unknown', 'me'), false);
  assert.equal(isAwake({ id: 'me', kind: 'owner' }, 'offline', 'me'), true);
});
