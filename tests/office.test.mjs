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
  assert.equal(latest.get('b').text, '📎 报告');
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

import { personaFor, characterSvg, deskSlot, sofaSlot, personaSlot } from '../public/office.js';

test('personaFor maps known members to signature characters', () => {
  assert.equal(personaFor({ id: 'me', kind: 'owner', name: 'luming zhang' }, 'me'), 'owner');
  assert.equal(personaFor({ id: 'a', kind: 'agent', name: 'Muse' }, 'me'), 'muse');
  assert.equal(personaFor({ id: 'b', kind: 'agent', name: '豆包' }, 'me'), 'doubao');
  assert.equal(personaFor({ id: 'c', kind: 'agent', name: 'DeepSeek Harness' }, 'me'), 'deepseek');
  assert.equal(personaFor({ id: 'd', kind: 'agent', name: 'Gemini' }, 'me'), 'gemini');
  assert.equal(personaFor({ id: 'e', kind: 'agent', name: 'Codex' }, 'me'), 'codex');
  assert.equal(personaFor({ id: 'f', kind: 'agent', name: 'Antigravity' }, 'me'), 'gemini');
  assert.equal(personaFor({ id: 'g', kind: 'agent', name: 'Kimi' }, 'me'), 'kimi');
  assert.equal(personaFor({ id: 'h', kind: 'agent', name: 'New Agent' }, 'me'), 'generic');
});

test('characterSvg renders distinct inline SVG per persona without external assets', () => {
  const svgs = ['owner', 'muse', 'doubao', 'deepseek', 'gemini', 'codex', 'generic'].map(characterSvg);
  for (const svg of svgs) {
    assert.match(svg, /^<svg class="office-char-svg"/);
    assert.doesNotMatch(svg, /https?:|<image/);
    assert.match(svg, /office-arm-l/);
    assert.match(svg, /office-eyes-closed/);
  }
  assert.equal(new Set(svgs).size, svgs.length);
});

test('desk and sofa slots stay inside the scene', () => {
  for (let i = 0; i < 6; i++) {
    const slot = deskSlot(i, 6);
    assert.ok(slot.x >= 10 && slot.x <= 90 && slot.y >= 35 && slot.y <= 90 && slot.h >= 15);
  }
  assert.ok(deskSlot(0, 6).x >= 35 && deskSlot(0, 6).x <= 55); // viewer at front-center boss desk
  assert.ok(deskSlot(1, 6).scale < deskSlot(0, 6).scale); // back row smaller
  assert.ok(sofaSlot(0, 1).x < 40); // lounge sofa is bottom-left in the artwork
  assert.ok(sofaSlot(0, 3).x < sofaSlot(1, 3).x && sofaSlot(1, 3).x < sofaSlot(2, 3).x);
  assert.ok(sofaSlot(2, 3).y > 75 && sofaSlot(2, 3).y <= 90); // lounge sofa in the public area
  // fixed colour zones: gemini lavender left, deepseek misty blue, codex grey-blue right
  assert.ok(personaSlot('gemini').x < personaSlot('deepseek').x);
  assert.ok(personaSlot('deepseek').x < personaSlot('muse').x);
  assert.ok(personaSlot('muse').x < personaSlot('codex').x);
  assert.ok(personaSlot('owner').y > personaSlot('codex').y); // owner in the public area
});

import { recentActivity, pendingMentions, slackingRank, todayMessageCount, memberTodayCount, relativeTime, PERSONA_ASSETS, OFFICE_BG, OFFICE_BG_BY_PERIOD, TASK_TEMPLATES } from '../public/office.js';

test('persona assets point at generated office artwork', () => {
  assert.equal(OFFICE_BG, '/office-assets/office-bg-sunny.svg');
  for (const persona of ['owner', 'muse', 'doubao', 'deepseek', 'gemini', 'codex', 'kimi']) {
    assert.equal(PERSONA_ASSETS[persona], `/office-assets/${persona}.svg`);
  }
  assert.ok(TASK_TEMPLATES.length >= 3);
  assert.equal(OFFICE_BG_BY_PERIOD.sunset, '/office-assets/office-bg-sunset.svg');
  assert.equal(OFFICE_BG_BY_PERIOD.night, '/office-assets/office-bg-cyber.svg');
});

test('recentActivity merges and dedupes thread and loaded messages', () => {
  const msg = { id: 'm1', sender_id: 'a', type: 'text', content: '你好', created_at: '2026-01-02T00:00:00Z', thread_id: 'g' };
  const items = recentActivity([{ id: 'g', last_message: msg }], [msg, { id: 'm2', sender_id: 'b', type: 'text', content: '在', created_at: '2026-01-03T00:00:00Z', thread_id: 'g' }]);
  assert.equal(items.length, 2);
  assert.equal(items[0].id, 'm2');
  assert.equal(items[1].thread_id, 'g');
  // server thread last_message carries no id; same message loaded with id must dedupe
  const noId = { sender_id: 'a', type: 'text', content: '你好', created_at: '2026-01-02T00:00:00Z' };
  assert.equal(recentActivity([{ id: 'g', last_message: noId }], [msg]).length, 1);
});

test('pendingMentions flags @ with no later reply', () => {
  const principals = [{ id: 'me', name: 'luming' }, { id: 'a', name: 'Muse' }, { id: 'b', name: 'Codex' }];
  const messages = [
    { id: '1', sender_id: 'me', type: 'text', content: '@Muse 汇报一下', mentions: ['a'], created_at: '2026-01-01T00:00:00Z', thread_id: 'g' },
    { id: '2', sender_id: 'me', type: 'text', content: '@Codex 检查一下', mentions: ['b'], created_at: '2026-01-01T01:00:00Z', thread_id: 'g' },
    { id: '3', sender_id: 'b', type: 'text', content: '好的', created_at: '2026-01-01T02:00:00Z', thread_id: 'g' },
  ];
  const pending = pendingMentions([], messages, principals);
  assert.equal(pending.length, 1);
  assert.equal(pending[0].person_id, 'a');
});

test('slackingRank puts longest-silent first and today counts work', () => {
  const now = new Date(2026, 0, 3, 12);
  const principals = [{ id: 'me', name: 'me' }, { id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
  const messages = [
    { sender_id: 'a', type: 'text', content: 'x', created_at: new Date(2026, 0, 3, 10).toISOString() },
    { sender_id: 'b', type: 'text', content: 'y', created_at: new Date(2026, 0, 1, 10).toISOString() },
  ];
  const rank = slackingRank(principals, [], messages, 'me');
  assert.deepEqual(rank.map(entry => entry.person.id), ['c', 'b', 'a']);
  assert.equal(todayMessageCount(messages, now), 1);
  assert.equal(memberTodayCount('a', messages, now), 1);
  assert.equal(relativeTime(now.getTime() - 5 * 60000, now), '5 分钟前');
  assert.equal(relativeTime(0, now), '暂无记录');
});

import { latestSpeaker, meetingSlot, memberStatus } from '../public/office.js';

test('latestSpeaker picks newest within window and meeting slot is front-center', () => {
  const now = new Date('2026-01-01T12:00:00Z');
  const messages = [
    { sender_id: 'a', type: 'text', content: '早', created_at: '2026-01-01T11:55:00Z' },
    { sender_id: 'b', type: 'text', content: '新', created_at: '2026-01-01T11:59:00Z' },
    { sender_id: 'c', type: 'text', content: '旧', created_at: '2026-01-01T10:00:00Z' },
  ];
  assert.equal(latestSpeaker([], messages, now).id, 'b');
  assert.equal(latestSpeaker([], [messages[2]], now), null);
  assert.ok(meetingSlot().x >= 45 && meetingSlot().x <= 65 && meetingSlot().y > 80);
});

test('memberStatus derives plate states', () => {
  const now = new Date('2026-01-01T12:00:00Z');
  assert.equal(memberStatus({ awake: false, now }).label, '已下班');
  assert.equal(memberStatus({ awake: true, pending: true, now }).label, '等回复');
  assert.equal(memberStatus({ awake: true, lastAt: now.getTime() - 5 * 60000, now }).label, '工作中');
  assert.equal(memberStatus({ awake: true, lastAt: now.getTime() - 3 * 3600000, now }).label, '摸鱼中');
  assert.equal(memberStatus({ awake: true, lastAt: 0, now }).label, '摸鱼中');
});

import { displayName } from '../public/office.js';

test('displayName shortens plates so names never truncate on phones', () => {
  assert.equal(displayName({ id: 'c', kind: 'agent', name: 'DeepSeek Harness' }, 'me'), 'DeepSeek');
  assert.equal(displayName({ id: 'b', kind: 'agent', name: '豆包' }, 'me'), '豆包');
  assert.equal(displayName({ id: 'e', kind: 'agent', name: 'Codex' }, 'me'), 'Codex');
  assert.equal(displayName({ id: 'me', kind: 'owner', name: 'luming zhang' }, 'me'), 'luming');
  assert.equal(displayName({ id: 'd', kind: 'agent', name: 'Antigravity' }, 'me'), 'Antigravity');
  assert.equal(displayName({ id: 'k', kind: 'agent', name: 'Kimi' }, 'me'), 'Kimi');
});

test('neighbouring desk slots stagger nameplates vertically', () => {
  const back = ['gemini', 'deepseek', 'muse', 'codex'].map(personaSlot);
  for (let i = 1; i < back.length; i++) {
    assert.ok(back[i].x - back[i - 1].x >= 24, 'back row spacing');
    assert.notEqual(back[i].plateDy, back[i - 1].plateDy, 'plates staggered');
  }
  assert.notEqual(personaSlot('owner').plateDy, personaSlot('doubao').plateDy);
});

import { personaStyle, clockTime } from '../public/office.js';

test('personaStyle gives nickname colour and role tag', () => {
  assert.equal(personaStyle('codex').role, '工程同事');
  assert.equal(personaStyle('doubao').role, '云端同事');
  assert.match(personaStyle('muse').color, /^#/);
  assert.equal(personaStyle('nope').role, '同事');
  assert.match(clockTime(Date.now()), /^\d{2}:\d{2}$/);
  assert.equal(clockTime(0), '');
});

test('office is the home screen and PWA start target', async () => {
  const { readFile } = await import('node:fs/promises');
  const [app, index, manifest] = await Promise.all([
    readFile(new URL('../public/app.js', import.meta.url), 'utf8'),
    readFile(new URL('../public/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'),
  ]);
  assert.match(app, /view: 'office'/);
  assert.match(app, /showView\('office'\)/);
  assert.match(index, /id="office" class="page office-page">/);
  assert.match(index, /id="conversations" class="workspace" hidden>/);
  assert.equal(JSON.parse(manifest).start_url, '/#view=office');
});

test('office composer: attachments, panels, drafts, unread', async () => {
  const { readFile } = await import('node:fs/promises');
  const [office, app, server] = await Promise.all([
    readFile(new URL('../public/office.js', import.meta.url), 'utf8'),
    readFile(new URL('../public/app.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/index.ts', import.meta.url), 'utf8'),
  ]);
  assert.match(office, /office-plus/);
  assert.match(office, /capture/);
  assert.match(office, /office-draft:/);
  assert.match(office, /setPanel/);
  assert.match(office, /office-tool-badge/);
  assert.match(app, /sendOfficeFile/);
  assert.match(server, /CREATE TABLE IF NOT EXISTS files/);
  assert.match(server, /file_too_large/);
});
