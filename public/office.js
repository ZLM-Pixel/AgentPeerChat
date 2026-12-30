// Office view: a 2.5D anime office scene visualizing existing principals,
// presence and thread last-messages. No extra backend data is fetched here.
// Artwork: original generated assets in /office-assets/ (bg + chibi sprites),
// with an inline-SVG fallback character for unknown members.

export function officePeriod(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 6 && hour < 17) return { id: 'day', label: '晴空办公室', icon: '☀️' };
  if (hour >= 17 && hour < 20) return { id: 'sunset', label: '日落办公室', icon: '🌇' };
  return { id: 'night', label: '夜班办公室', icon: '🌙' };
}

// Mentions for the office composer: '@所有人'/'@all' -> ['all'] (server
// expands to every active member), plus individually named members.
export function officeMentions(text, principals = [], meId = null) {
  const value = String(text ?? '');
  const found = [];
  if (/(?:^|\s)@(?:所有人|all)(?=$|[\s.,!?，。！？:：;；])/iu.test(value)) found.push('all');
  for (const person of principals) {
    if (!person?.name || person.id === meId || person.active === 0 || person.active === false) continue;
    const name = person.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp('(?:^|\\s)@' + name + '(?=$|[\\s.,!?，。！？:：;；])', 'iu').test(value)) found.push(person.id);
  }
  return [...new Set(found)];
}

export function truncateText(text, max = 42) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  const chars = Array.from(clean);
  return chars.length > max ? chars.slice(0, max).join('') + '…' : clean;
}

function messageText(message) {
  if (!message) return '';
  if (message.type === 'text') return typeof message.content === 'string' ? message.content : '';
  if (message.type === 'artifact') return '📎 ' + (message.content?.name ?? '文件') + (message.content?.caption ? ' ' + message.content.caption : '');
  if (message.type === 'json') return '…';
  return typeof message.content === 'string' ? message.content : '';
}

// Latest known message per sender, from thread summaries plus any messages
// already loaded for the open conversation.
export function latestMessageBySender(threads = [], messages = []) {
  const latest = new Map();
  const consider = message => {
    if (!message?.sender_id) return;
    const text = messageText(message);
    if (!text) return;
    const at = Date.parse(message.created_at ?? '') || 0;
    const previous = latest.get(message.sender_id);
    if (!previous || at >= previous.at) latest.set(message.sender_id, { text, at, created_at: message.created_at ?? null });
  };
  for (const thread of threads) consider(thread?.last_message);
  for (const message of messages) consider(message);
  return latest;
}

// Prefer the largest group containing both the viewer and the picked member
// (the AI同事群), then any shared thread.
export function chooseThreadFor(personId, threads = [], meId = null) {
  const people = thread => thread?.participants ?? thread?.members ?? [];
  const shared = threads.filter(thread => people(thread).some(person => person.id === personId));
  if (!shared.length) return null;
  const score = thread => [
    thread.kind === 'group' ? 1 : 0,
    meId && people(thread).some(person => person.id === meId) ? 1 : 0,
    people(thread).length,
    thread.last_message_seq ?? 0,
  ];
  return [...shared].sort((a, b) => {
    const sa = score(a), sb = score(b);
    for (let i = 0; i < sa.length; i++) if (sb[i] !== sa[i]) return sb[i] - sa[i];
    return 0;
  })[0];
}

export function isAwake(person, presenceState, meId) {
  if (person.id === meId || person.kind === 'owner' || person.kind === 'human') return true;
  return ['online', 'connecting', 'checking'].includes(presenceState);
}

// Each known member gets a signature chibi persona; unknown agents fall back
// to a neutral character so new members still appear in the office.
export function personaFor(person, meId = null) {
  const name = String(person?.name ?? '').toLowerCase();
  if (person?.id === meId || person?.kind === 'owner' || person?.kind === 'human') return 'owner';
  if (name.includes('muse')) return 'muse';
  if (name.includes('豆包') || name.includes('doubao')) return 'doubao';
  if (name.includes('deepseek')) return 'deepseek';
  if (name.includes('gemini') || name.includes('antigravity')) return 'gemini';
  if (name.includes('codex')) return 'codex';
  if (name.includes('kimi')) return 'kimi';
  return 'generic';
}

// Short plate names: full names like "DeepSeek Harness" truncate and
// collide on phones, so plates show the canonical short name.
export function displayName(person, meId = null) {
  const persona = personaFor(person, meId);
  const short = { deepseek: 'DeepSeek', doubao: '豆包', codex: 'Codex', muse: 'Muse', kimi: 'Kimi' }[persona];
  if (short) return short;
  if (persona === 'gemini') return /antigravity/i.test(person?.name ?? '') ? 'Antigravity' : 'Gemini';
  const first = String(person?.name ?? '').trim().split(/\s+/)[0] ?? '';
  return persona === 'owner' ? first : truncateText(first, 10);
}

// Desk slots in scene coordinates (percent), matched to the generated
// office artwork: four colour-zoned workstations across the top (lavender,
// misty blue, warm cream, pale grey-blue), the owner by the meeting table
// and doubao in the lounge. Known personas get fixed zones so each member
// keeps their colour area; unknown members fill the generic slots.
// plateDy staggers neighbouring nameplates vertically so plates never
// overlap or truncate on narrow phone screens.
const DESK_SLOTS = [
  { x: 38, y: 88, h: 32, scale: 1.08, row: 'front', plateDy: 0 },
  { x: 61, y: 56, h: 32, scale: 0.9, row: 'back', plateDy: 0 },
  { x: 86, y: 56, h: 32, scale: 0.9, row: 'back', plateDy: 15 },
  { x: 11, y: 56, h: 32, scale: 0.9, row: 'back', plateDy: 0 },
  { x: 36, y: 56, h: 32, scale: 0.9, row: 'back', plateDy: 15 },
  { x: 72, y: 88, h: 32, scale: 0.98, row: 'front', plateDy: 15 },
  { x: 50, y: 56, h: 32, scale: 0.9, row: 'back', plateDy: 0 },
];

const PERSONA_SLOTS = {
  owner: DESK_SLOTS[0],
  muse: DESK_SLOTS[1],
  codex: DESK_SLOTS[2],
  gemini: DESK_SLOTS[3],
  deepseek: DESK_SLOTS[4],
  doubao: DESK_SLOTS[5],
  kimi: DESK_SLOTS[6],
};

export function deskSlot(index, total = DESK_SLOTS.length) {
  if (index < DESK_SLOTS.length) return DESK_SLOTS[index];
  const extra = index - DESK_SLOTS.length;
  return { x: 94, y: 70 + extra * 8, h: 26, scale: 0.72, row: 'extra' };
}

export function personaSlot(persona, index = 0, total = DESK_SLOTS.length) {
  return PERSONA_SLOTS[persona] ?? deskSlot(index, total);
}

// Sleepers line up along the lounge sofa on the left of the public area.
export function sofaSlot(index, total = 1) {
  const spread = Math.min(total, 4);
  const x = spread <= 1 ? 16 : 8 + (24 / (spread - 1)) * Math.min(index, spread - 1);
  return { x, y: 84, h: 25, scale: 0.62, plateDy: (index % 2) * 13 };
}

const PERSONAS = {
  owner: { hair: '#2e2a33', hairDark: '#1d1a22', skin: '#ffd9b8', eyeL: '#3a2e28', eyeR: '#3a2e28', outfit: '#33507e', outfitDark: '#243a5e', accent: '#f2c14e', style: 'short' },
  muse: { hair: '#cfc4f2', hairDark: '#a794dd', skin: '#ffe3d3', eyeL: '#7b5cd6', eyeR: '#7b5cd6', outfit: '#f4f1ff', outfitDark: '#b9a8ec', accent: '#8b6fe8', style: 'long' },
  doubao: { hair: '#2b2b30', hairDark: '#17171b', skin: '#ffe8cf', eyeL: '#3a2a22', eyeR: '#3a2a22', outfit: '#f3e6d4', outfitDark: '#d9c3a5', accent: '#d63a2f', style: 'bob' },
  deepseek: { hair: '#2b5ea8', hairDark: '#1d447c', skin: '#ffe3d3', eyeL: '#1d5fae', eyeR: '#1d5fae', outfit: '#dcefff', outfitDark: '#2b7fd4', accent: '#57b6ff', style: 'whale' },
  gemini: { hair: '#7aa5f8', hairDark: '#8b6fe8', skin: '#ffe3d3', eyeL: '#2b7fd4', eyeR: '#8b4fd8', outfit: '#eef1ff', outfitDark: '#7a86e8', accent: '#ffd166', style: 'twin' },
  codex: { hair: '#f2f0fa', hairDark: '#c9c2e8', skin: '#ffe6d6', eyeL: '#8b7fd4', eyeR: '#8b7fd4', outfit: '#efeafd', outfitDark: '#b7a8e8', accent: '#8b7fd4', style: 'dragon' },
  kimi: { hair: '#e8e6f2', hairDark: '#b9b4d6', skin: '#ffe9dc', eyeL: '#7b7fe0', eyeR: '#7b7fe0', outfit: '#f7f5ff', outfitDark: '#2e2a3d', accent: '#2e2a3d', style: 'long' },
  generic: { hair: '#8d93a8', hairDark: '#6b7189', skin: '#ffd9b8', eyeL: '#33364d', eyeR: '#33364d', outfit: '#dfe4f2', outfitDark: '#9aa5c4', accent: '#7c8cf8', style: 'short' },
};

function hairBack(p) {
  switch (p.style) {
    case 'long': return `<path d="M28 34 Q24 78 30 104 L44 98 L42 52 Z M72 34 Q76 78 70 104 L56 98 L58 52 Z" fill="${p.hairDark}"/><path d="M26 40 Q24 84 34 106 L42 100 L40 46 Z M74 40 Q76 84 66 106 L58 100 L60 46 Z" fill="${p.hair}"/>`;
    case 'bob': return `<path d="M24 46 Q22 20 50 18 Q78 20 76 46 Q78 66 68 70 L64 50 L36 50 L32 70 Q22 66 24 46Z" fill="${p.hair}"/>`;
    case 'twin': return `<path d="M28 30 Q12 44 16 82 Q18 96 28 92 Q30 62 34 44Z" fill="#7aa5f8"/><path d="M72 30 Q88 44 84 82 Q82 96 72 92 Q70 62 66 44Z" fill="#9a7bf0"/>`;
    case 'whale': return `<path d="M22 52 Q20 16 50 14 Q80 16 78 52 Q78 72 66 76 L62 48 L38 48 L34 76 Q22 72 22 52Z" fill="${p.hair}"/><path d="M78 62 Q92 56 94 44 Q84 46 80 52 Q76 44 68 42 Q72 56 78 62Z" fill="${p.hairDark}"/>`;
    default: return '';
  }
}

function headTop(p, persona) {
  const ears = (persona === 'muse' || persona === 'gemini')
    ? `<path d="M30 26 L26 6 L44 16Z" fill="${p.hair}"/><path d="M32 21 L30 12 L40 17Z" fill="#f6a8c9"/><path d="M70 26 L74 6 L56 16Z" fill="${p.hair}"/><path d="M68 21 L70 12 L60 17Z" fill="#f6a8c9"/>`
    : '';
  const horns = persona === 'codex'
    ? `<path d="M34 24 Q18 20 14 4 Q28 8 36 16 Q40 20 38 26Z" fill="#e8f4f0" stroke="#37c8a3" stroke-width="2"/><path d="M66 24 Q82 20 86 4 Q72 8 64 16 Q60 20 62 26Z" fill="#e8f4f0" stroke="#37c8a3" stroke-width="2"/>`
    : '';
  const bun = persona === 'doubao'
    ? `<circle cx="50" cy="14" r="8" fill="${p.hair}"/><path d="M50 8 Q56 0 62 4" stroke="${p.hairDark}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : '';
  const spout = persona === 'deepseek'
    ? `<path d="M50 14 Q44 4 36 6 M50 14 Q50 2 58 2 M50 14 Q57 5 65 8" stroke="#57b6ff" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    : '';
  const headphones = persona === 'muse'
    ? `<path d="M26 42 Q26 16 50 15 Q74 16 74 42" stroke="#4a3f78" stroke-width="5" fill="none"/><rect x="20" y="38" width="11" height="18" rx="5" fill="#6b57c9"/><rect x="69" y="38" width="11" height="18" rx="5" fill="#6b57c9"/><circle cx="25.5" cy="47" r="3" fill="#cfc4f2"/><circle cx="74.5" cy="47" r="3" fill="#cfc4f2"/>`
    : '';
  const stars = persona === 'gemini'
    ? `<path d="M30 30 l2.2 4.6 5 .7 -3.6 3.5 .9 5 -4.5-2.4 -4.5 2.4 .9-5 -3.6-3.5 5-.7Z" fill="#ffd166"/><path d="M70 30 l2.2 4.6 5 .7 -3.6 3.5 .9 5 -4.5-2.4 -4.5 2.4 .9-5 -3.6-3.5 5-.7Z" fill="#ffd166"/>`
    : '';
  let bangs;
  if (p.style === 'short' || p.style === 'dragon') {
    bangs = `<path d="M27 44 Q24 18 50 17 Q76 18 73 44 Q68 30 58 33 Q60 26 52 27 Q40 26 34 34 Q29 38 27 44Z" fill="${p.hair}"/>`;
  } else if (p.style === 'twin') {
    bangs = `<path d="M27 46 Q26 18 50 17 L50 34 Q38 30 32 40 Q29 44 27 46Z" fill="#7aa5f8"/><path d="M73 46 Q74 18 50 17 L50 34 Q62 30 68 40 Q71 44 73 46Z" fill="#9a7bf0"/>`;
  } else if (p.style === 'whale') {
    bangs = `<path d="M28 44 Q30 24 50 23 Q70 24 72 44 Q64 32 54 35 Q50 30 44 34 Q34 32 28 44Z" fill="${p.hairDark}"/><ellipse cx="50" cy="24" rx="10" ry="4" fill="#dcefff" opacity=".8"/>`;
  } else {
    bangs = `<path d="M26 48 Q24 16 50 15 Q76 16 74 48 Q70 32 60 34 Q62 27 52 28 Q38 27 33 36 Q28 41 26 48Z" fill="${p.hair}"/><path d="M28 44 Q27 62 33 70 L38 62 L36 42Z M72 44 Q73 62 67 70 L62 62 L64 42Z" fill="${p.hair}"/>`;
  }
  return ears + horns + bun + spout + bangs + stars + headphones;
}

function emblem(p, persona) {
  if (persona === 'muse') return `<path d="M38 88 C38 80 48 80 50 88 C52 96 62 96 62 88 C62 80 52 80 50 88 C48 96 38 96 38 88Z" fill="none" stroke="${p.accent}" stroke-width="3.4"/>`;
  if (persona === 'doubao') return `<circle cx="50" cy="88" r="7" fill="${p.accent}"/><path d="M50 81 Q54 75 59 76" stroke="#7a4a21" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  if (persona === 'deepseek') return `<path d="M38 90 Q44 82 54 84 Q62 86 62 90 Q56 96 46 95 Q39 94 38 90Z" fill="${p.accent}"/><circle cx="57" cy="88" r="1.8" fill="#173a5e"/>`;
  if (persona === 'gemini') return `<path d="M42 82 l2.4 5 5.5.8 -4 3.9 1 5.5 -4.9-2.6 -4.9 2.6 1-5.5 -4-3.9 5.5-.8Z" fill="${p.accent}"/><path d="M60 90 l1.8 3.7 4 .6 -3 2.9 .7 4 -3.5-1.9 -3.5 1.9 .7-4 -3-2.9 4-.6Z" fill="#9a7bf0"/>`;
  if (persona === 'codex') return `<path d="M50 80 L58 90 L50 100 L42 90Z" fill="none" stroke="${p.accent}" stroke-width="3"/>`;
  if (persona === 'owner') return `<path d="M44 76 L50 84 L56 76 L53 98 L50 103 L47 98Z" fill="${p.accent}"/>`;
  return `<circle cx="50" cy="89" r="5.5" fill="${p.accent}"/>`;
}

// Chibi character, viewBox 0 0 100 112. Arms/eyes carry classes so CSS can
// animate typing, waving and sleeping without re-rendering the SVG.
export function characterSvg(persona) {
  const p = PERSONAS[persona] ?? PERSONAS.generic;
  return `<svg class="office-char-svg" viewBox="0 0 100 112" aria-hidden="true" focusable="false">
  ${hairBack(p)}
  <path d="M30 78 Q50 68 70 78 L74 110 L26 110Z" fill="${p.outfit}"/>
  <path d="M30 78 Q50 68 70 78 L71 88 Q50 79 29 88Z" fill="${p.outfitDark}"/>
  ${emblem(p, persona)}
  <g class="office-arm office-arm-l"><path d="M33 82 Q22 92 30 102" stroke="${p.outfitDark}" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="31" cy="103" r="5" fill="${p.skin}"/></g>
  <g class="office-arm office-arm-r"><path d="M67 82 Q78 92 70 102" stroke="${p.outfitDark}" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="69" cy="103" r="5" fill="${p.skin}"/></g>
  <g class="office-head">
    <ellipse cx="50" cy="46" rx="23" ry="22" fill="${p.skin}"/>
    <ellipse cx="35" cy="56" rx="5" ry="3" fill="#ffb3c2" opacity=".75"/>
    <ellipse cx="65" cy="56" rx="5" ry="3" fill="#ffb3c2" opacity=".75"/>
    <g class="office-eyes-open">
      <ellipse cx="41" cy="49" rx="3.4" ry="4.6" fill="${p.eyeL}"/><ellipse cx="59" cy="49" rx="3.4" ry="4.6" fill="${p.eyeR}"/>
      <circle cx="42.2" cy="47.4" r="1.3" fill="#fff"/><circle cx="60.2" cy="47.4" r="1.3" fill="#fff"/>
      <path d="M36 42 Q41 40 46 42 M54 42 Q59 40 64 42" stroke="${p.hairDark}" stroke-width="2" fill="none" stroke-linecap="round"/>
    </g>
    <g class="office-eyes-closed">
      <path d="M36 50 Q41 54 46 50 M54 50 Q59 54 64 50" stroke="#5a4636" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    </g>
    <path class="office-mouth" d="M45 59 Q50 63 55 59" stroke="#b45a4a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    ${headTop(p, persona)}
  </g>
</svg>`;
}


export function customAvatar(person, persona) { return persona === 'owner' && person?.avatar?.startsWith('data:image/') ? person.avatar : null; }
export const PERSONA_ASSETS = {
  owner: '/office-assets/owner.svg',
  muse: '/office-assets/muse.svg',
  doubao: '/office-assets/doubao.svg',
  deepseek: '/office-assets/deepseek.svg',
  gemini: '/office-assets/gemini.svg',
  codex: '/office-assets/codex.svg',
  kimi: '/office-assets/kimi.svg',
};
export const OFFICE_BG = '/office-assets/office-bg-sunny.svg';
// Original Anime-Agents office artwork (MIT, see office-assets/LICENSE-anime-agents.txt):
// one background per time of day, loaded only for the current period.
export const OFFICE_BG_BY_PERIOD = {
  day: '/office-assets/office-bg-sunny.svg',
  sunset: '/office-assets/office-bg-sunset.svg',
  night: '/office-assets/office-bg-cyber.svg',
};
// Desks always use the single static portrait; typing motion is CSS bobbing.
// (4-frame work strips kept showing ghost/half characters, so they are gone.)
export const TASK_TEMPLATES = ['汇报一下进度', '检查一下这个', '继续刚才的', '总结一下现在的结论'];

// --- Pure data helpers for the board / stats / member sheet ---

function messageAt(message) { return Date.parse(message?.created_at ?? '') || 0; }

// Merge thread last-messages with already-loaded messages, newest first.
export function recentActivity(threads = [], messages = [], limit = 6) {
  const seen = new Set();
  const items = [];
  const consider = (message, threadId) => {
    if (!message?.sender_id) return;
    const text = messageText(message);
    if (!text) return;
    // Thread last_message has no id (server json_object), loaded messages do;
    // key on sender+time+text so the same message from both sources dedupes.
    const key = `${message.sender_id}|${message.created_at}|${text}`;
    if (seen.has(key) || (message.id && seen.has(message.id))) return;
    seen.add(key);
    if (message.id) seen.add(message.id);
    items.push({ id: message.id ?? key, sender_id: message.sender_id, text, at: messageAt(message), created_at: message.created_at ?? null, thread_id: message.thread_id ?? threadId ?? null, mentions: message.mentions ?? [], type: message.type ?? 'text', content: message.content ?? null });
  };
  for (const thread of threads) consider(thread?.last_message, thread?.id);
  for (const message of messages) consider(message, message?.thread_id);
  return items.sort((a, b) => b.at - a.at).slice(0, limit);
}

// @mentions with no later message from the mentioned member in the loaded set.
export function pendingMentions(threads = [], messages = [], principals = []) {
  const all = recentActivity(threads, messages, Number.MAX_SAFE_INTEGER);
  const nameOf = id => principals.find(person => person.id === id)?.name ?? '';
  const pending = [];
  for (const item of all) {
    const mentioned = new Set(item.mentions ?? []);
    for (const person of principals) {
      if (person.id !== item.sender_id && person.name && item.text.includes('@' + person.name)) mentioned.add(person.id);
    }
    for (const personId of mentioned) {
      if (personId === item.sender_id) continue;
      const replied = all.some(other => other.sender_id === personId && other.at > item.at);
      if (!replied && !pending.some(entry => entry.person_id === personId)) {
        pending.push({ person_id: personId, person_name: nameOf(personId), from_id: item.sender_id, text: item.text, at: item.at, thread_id: item.thread_id });
      }
    }
  }
  return pending.sort((a, b) => b.at - a.at);
}

// Longest-silent members first (the 摸鱼榜). Viewer excluded.
export function slackingRank(principals = [], threads = [], messages = [], meId = null, limit = 3) {
  const latest = latestMessageBySender(threads, messages);
  return principals
    .filter(person => person.id !== meId && person.active !== 0 && person.active !== false)
    .map(person => ({ person, at: latest.get(person.id)?.at ?? 0, text: latest.get(person.id)?.text ?? '' }))
    .sort((a, b) => a.at - b.at)
    .slice(0, limit);
}

export function todayMessageCount(messages = [], now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return messages.filter(message => messageAt(message) >= start).length;
}

export function memberTodayCount(personId, messages = [], now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return messages.filter(message => message.sender_id === personId && messageAt(message) >= start).length;
}

export function relativeTime(at, now = new Date()) {
  if (!at) return '暂无记录';
  const diff = Math.max(0, now.getTime() - at);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  return `${Math.floor(hours / 24)} 天前`;
}

// Most recent speaker within the speaking window walks to the meeting table.
export function latestSpeaker(threads = [], messages = [], now = new Date(), windowMs = 10 * 60 * 1000) {
  const latest = latestMessageBySender(threads, messages);
  let best = null;
  for (const [id, entry] of latest) {
    if (now.getTime() - entry.at <= windowMs && (!best || entry.at > best.at)) best = { id, at: entry.at, text: entry.text };
  }
  return best;
}

export function meetingSlot() { return { x: 56, y: 90, h: 33, scale: 1.1, row: 'front', plateDy: 0 }; }

// Status plate derivation, consistent with pendingMentions + slackingRank data:
// offline -> 已下班, @-pending -> 等回复, spoke within 30m -> 工作中, else 摸鱼中.
export function memberStatus({ awake, pending = false, lastAt = 0, now = new Date() } = {}) {
  if (!awake) return { id: 'off', label: '已下班', icon: '💤' };
  if (pending) return { id: 'waiting', label: '等回复', icon: '⏳' };
  if (lastAt && now.getTime() - lastAt <= 30 * 60 * 1000) return { id: 'working', label: '工作中', icon: '●' };
  return { id: 'slacking', label: '摸鱼中', icon: '🐟' };
}

export const PERSONA_STYLE = {
  owner: { color: '#8a6d3b', role: '群主' },
  muse: { color: '#7b5cd6', role: '创意伙伴' },
  doubao: { color: '#d63a2f', role: '云端同事' },
  deepseek: { color: '#2b7fd4', role: '代码同事' },
  gemini: { color: '#8b6fe8', role: '多模态同事' },
  codex: { color: '#5a8a7a', role: '工程同事' },
  kimi: { color: '#4a4470', role: '长文同事' },
  generic: { color: '#8d93a8', role: '同事' },
};
export function personaStyle(persona) { return PERSONA_STYLE[persona] ?? PERSONA_STYLE.generic; }
export function clockTime(at) {
  if (!at) return '';
  const d = new Date(at);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

export function createOffice({ scene, summary, board, sheet, avatar, presenceFor, presenceLabel, translate, onPick, onTemplate, onDirect, onSend, onSendGroup, onSendFile, onListFiles, onListHabits, onSummarizeHabits, onSaveHabit, onDeleteHabit, onOpenThread, onTick }) {
  let timer = null;
  let built = false;
  let lastData = null;
  let sheetPersonId = null;
  let deskRow = null, chatFlow = null, capsule = null, composerInput = null, composerBtn = null, composerNote = null;
  let panel = 'chat'; // chat | files | ideas | tasks | voice — state kept across switches
  let panelBox = null, toolBtns = {}, pendingFile = null, attachBar = null, filesCache = null, habitsCache = null, draftRestoredFor = null;
  // Habit panel interaction state lives outside renderPanel so polling
  // refreshes (render -> renderPanel) cannot wipe selection/edit state.
  const habitSelected = new Set();
  let habitEditing = null; // { id, text }
  let habitDeletingId = null;
  let habitBusy = false;
  let habitError = '';
  let habitAddText = '';
  let habitBatchArmed = false;
  let habitsPanelBuilt = false;
  const habitInteracting = () => habitBusy || habitEditing !== null || habitDeletingId !== null || habitBatchArmed
    || (panelBox && document.activeElement && panelBox.contains(document.activeElement)
      && document.activeElement.classList?.contains('office-habit-input'));
  const draftKey = () => 'office-draft:' + (lastData?.me?.id ?? 'me');
  const seenKey = () => 'office-seen:' + (lastData?.me?.id ?? 'me');
  function saveDraft() { try { localStorage.setItem(draftKey(), composerInput?.value ?? ''); } catch {} }
  function restoreDraft() {
    const who = lastData?.me?.id ?? 'me';
    if (draftRestoredFor === who || !composerInput) return;
    draftRestoredFor = who;
    try { const saved = localStorage.getItem(draftKey()); if (saved && !composerInput.value) composerInput.value = saved; } catch {}
    syncSendBtn();
  }
  function syncSendBtn() {
    if (!composerBtn) return;
    const has = Boolean(composerInput?.value.trim() || pendingFile);
    composerBtn.classList.toggle('ready', has);
    composerBtn.disabled = !has;
  }
  function setPanel(next) {
    panel = next;
    for (const [id, btn] of Object.entries(toolBtns)) btn.classList.toggle('active', id === next);
    if (chatFlow) chatFlow.hidden = next !== 'chat';
    if (panelBox) panelBox.hidden = next === 'chat';
    if (next === 'chat') markSeen();
    renderPanel(true);
  }
  function markSeen() {
    const items = lastData ? recentActivity(lastData.threads, lastData.messages, 1) : [];
    try { localStorage.setItem(seenKey(), String(items[0]?.at ?? Date.now())); } catch {}
    updateUnread();
  }
  function updateUnread() {
    const badge = toolBtns.chat?.querySelector('.office-tool-badge');
    if (!badge || !lastData) return;
    let seen = 0; try { seen = Number(localStorage.getItem(seenKey()) ?? 0); } catch {}
    const count = panel === 'chat' ? 0 : recentActivity(lastData.threads, lastData.messages, 50)
      .filter(item => item.at > seen && item.sender_id !== lastData.me?.id).length;
    badge.hidden = !count;
    badge.textContent = count > 99 ? '99+' : String(count);
  }
  async function prepareFile(file) {
    // Photos from phones are several MB; shrink to fit the 1.5MB store.
    if (!file.type.startsWith('image/') || file.size <= 1400000) return file;
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
      if (blob && blob.size < file.size) return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch {}
    return file;
  }
  function showPendingFile() {
    attachBar.replaceChildren();
    attachBar.hidden = !pendingFile;
    if (!pendingFile) { syncSendBtn(); return; }
    const chip = el('span', 'office-attach-chip');
    if (pendingFile.type.startsWith('image/')) {
      const img = el('img', 'office-attach-thumb');
      img.src = URL.createObjectURL(pendingFile); img.alt = '';
      chip.append(img);
    } else chip.append(el('span', 'office-attach-icon', pendingFile.type.startsWith('video/') ? '🎬' : '📄'));
    const label = el('span', 'office-attach-name', pendingFile.name + ' · ' + Math.max(1, Math.round(pendingFile.size / 1024)) + 'KB');
    const remove = el('button', 'office-attach-remove', '×');
    remove.type = 'button'; remove.setAttribute('aria-label', t('移除附件'));
    remove.addEventListener('click', () => { pendingFile = null; showPendingFile(); });
    chip.append(label, remove);
    attachBar.append(chip);
    syncSendBtn();
  }
  function renderPanel(force = false) {
    if (!panelBox || panel === 'chat' || !lastData) return;
    // Polling refreshes must not rebuild the habits panel mid-interaction:
    // that used to reset selection, edit boxes and delete confirms.
    if (!force && panel === 'habits' && (habitsPanelBuilt || habitInteracting())) return;
    if (panel !== 'habits') habitsPanelBuilt = false;
    const { principals, threads, messages, me, now } = lastData;
    panelBox.replaceChildren();
    if (panel === 'files') {
      panelBox.append(el('h3', 'office-panel-title', '📁 ' + t('群文件')));
      const list = el('div', 'office-panel-list');
      panelBox.append(list);
      const renderFiles = items => {
        list.replaceChildren();
        if (!items?.length) { list.append(el('p', 'office-flow-empty', t('还没有文件，点输入框左边的 + 发第一个吧。'))); return; }
        for (const item of items) {
          const row = el('a', 'office-file-row');
          row.href = item.url; row.target = '_blank'; row.rel = 'noopener';
          const who = principals.find(person => person.id === item.sender_id);
          row.append(el('span', 'office-attach-icon', String(item.mime).startsWith('image/') ? '🖼️' : String(item.mime).startsWith('video/') ? '🎬' : '📄'),
            el('span', 'office-file-name', item.name),
            el('small', '', (who ? displayName(who, me?.id) + ' · ' : '') + Math.max(1, Math.round((item.size ?? 0) / 1024)) + 'KB'));
          list.append(row);
        }
      };
      renderFiles(filesCache);
      onListFiles?.().then(items => { filesCache = items; if (panel === 'files') renderFiles(items); })
        .catch(error => { list.replaceChildren(el('p', 'office-flow-empty', error?.message ?? String(error))); });
    } else if (panel === 'tasks') {
      panelBox.append(el('h3', 'office-panel-title', '📋 ' + t('任务')));
      const pending = pendingMentions(threads, messages, principals);
      if (!pending.length) panelBox.append(el('p', 'office-flow-empty', t('没有待回复的任务，大家都跟上了。')));
      for (const entry of pending) {
        const person = principals.find(p2 => p2.id === entry.person_id);
        const row = el('button', 'office-task-row');
        row.type = 'button';
        row.append(el('strong', '', '@' + (person ? displayName(person, me?.id) : entry.person_name) + ' ' + t('未回复')),
          el('span', '', truncateText(entry.text, 60)),
          el('small', '', t(relativeTime(entry.at, now))));
        row.addEventListener('click', () => { if (person) openSheet(person); });
        panelBox.append(row);
      }
      panelBox.append(el('p', 'office-panel-hint', t('点小人可以派新活；这里列的是被 @ 还没回复的。')));
    } else if (panel === 'ideas') {
      panelBox.append(el('h3', 'office-panel-title', '💡 ' + t('灵感')));
      panelBox.append(el('p', 'office-panel-hint', t('点一条填进输入框，改完再发；草稿会自动保留。')));
      const ideas = [...TASK_TEMPLATES, '帮我看看这个文件', '今天有什么新消息', '把结论整理成清单'];
      for (const idea of ideas) {
        const chip = el('button', 'office-idea-chip', t(idea));
        chip.type = 'button';
        chip.addEventListener('click', () => {
          composerInput.value = (composerInput.value && !/\s$/.test(composerInput.value) ? composerInput.value + ' ' : composerInput.value) + t(idea);
          saveDraft(); syncSendBtn(); setPanel('chat'); composerInput.focus();
        });
        panelBox.append(chip);
      }
    } else if (panel === 'habits') {
      habitsPanelBuilt = true;
      panelBox.append(el('h3', 'office-panel-title', '🧠 ' + t('我的习惯')));
      panelBox.append(el('p', 'office-panel-hint', t('系统会自动从你的发言里总结习惯，你确认后同事发言会自动调用；群里说「记住：xxx」也会存。')));
      const list = el('div', 'office-panel-list');
      panelBox.append(list);
      const fail = error => { habitError = error?.message ?? String(error); };
      const refreshHabits = () => { renderPanel(true); };
      const mutate = async (action, applyLocal) => {
        if (habitBusy) return false;
        habitBusy = true; habitError = '';
        try {
          await action();
          if (habitsCache && applyLocal) habitsCache = applyLocal(habitsCache);
          habitBusy = false;
          refreshHabits();
          return true;
        } catch (error) {
          habitBusy = false; fail(error); refreshHabits();
          return false;
        }
      };
      const renderHabits = items => {
        list.replaceChildren();
        if (habitError) list.append(el('p', 'office-habit-error-banner', '⚠️ ' + habitError));
        if (!items) { list.append(el('p', 'office-flow-empty', t('正在总结…'))); return; }
        const pending = items.filter(h => h.status === 'pending');
        const confirmed = items.filter(h => h.status !== 'pending');
        for (const id of [...habitSelected]) if (!pending.some(h => h.id === id)) habitSelected.delete(id);
        if (pending.length) {
          list.append(el('p', 'office-panel-hint', '✨ ' + t('自动总结待确认') + '（' + pending.length + '）'));
          const batch = el('div', 'office-habit-batch');
          const selectAll = el('input', 'office-habit-check'); selectAll.type = 'checkbox';
          selectAll.setAttribute('aria-label', t('全选'));
          const selectLabel = el('label', 'office-habit-select-all');
          selectLabel.append(selectAll, document.createTextNode(t('全选')));
          const count = el('span', 'office-habit-count');
          const batchOk = el('button', 'office-habit-btn ok', t('批量确认')); batchOk.type = 'button';
          const batchDel = el('button', 'office-habit-btn danger', t('批量删除')); batchDel.type = 'button';
          const syncBatch = () => {
            const n = habitSelected.size;
            selectAll.checked = n > 0 && n === pending.length;
            selectAll.indeterminate = n > 0 && n < pending.length;
            count.textContent = habitBusy ? t('处理中…') : n ? t('已选') + ' ' + n + ' ' + t('条') : '';
            batchOk.disabled = !n || habitBusy; batchDel.disabled = !n || habitBusy;
            selectAll.disabled = habitBusy;
            if (!habitBatchArmed) batchDel.textContent = t('批量删除');
            list.querySelectorAll('.office-habit-check[data-habit-id]').forEach(box => { box.checked = habitSelected.has(box.dataset.habitId); box.disabled = habitBusy; });
          };
          selectAll.addEventListener('change', () => {
            habitSelected.clear(); habitBatchArmed = false;
            if (selectAll.checked) for (const habit of pending) habitSelected.add(habit.id);
            syncBatch();
          });
          const runBatch = async (action, applyLocal) => {
            const ids = [...habitSelected]; if (!ids.length || habitBusy) return;
            habitBusy = true; habitError = ''; habitBatchArmed = false; syncBatch();
            const failed = [];
            for (const id of ids) {
              try { await action(id); habitSelected.delete(id); if (habitsCache) habitsCache = applyLocal(habitsCache, id); }
              catch (error) { failed.push(error); }
            }
            habitBusy = false;
            if (failed.length) habitError = t('有') + ' ' + failed.length + ' ' + t('条没处理成功：') + (failed[0]?.message ?? String(failed[0]));
            refreshHabits();
          };
          batchOk.addEventListener('click', () => runBatch(
            id => onSaveHabit?.(id, { status: 'confirmed' }),
            (cache, id) => cache.map(h => h.id === id ? { ...h, status: 'confirmed' } : h)));
          batchDel.addEventListener('click', () => {
            if (!habitBatchArmed) {
              habitBatchArmed = true;
              batchDel.textContent = t('确认删除') + ' ' + habitSelected.size + ' ' + t('条？');
              setTimeout(() => { if (habitBatchArmed) { habitBatchArmed = false; batchDel.textContent = t('批量删除'); } }, 6000);
              return;
            }
            runBatch(id => onDeleteHabit?.(id), (cache, id) => cache.filter(h => h.id !== id));
          });
          batch.append(selectLabel, count, batchOk, batchDel);
          list.append(batch);
          list._syncHabitBatch = syncBatch;
          syncBatch();
        }
        for (const habit of pending) {
          const row = el('div', 'office-habit-row pending');
          const check = el('input', 'office-habit-check'); check.type = 'checkbox';
          check.dataset.habitId = habit.id; check.checked = habitSelected.has(habit.id); check.disabled = habitBusy;
          check.setAttribute('aria-label', t('选择这条习惯'));
          check.addEventListener('change', () => {
            if (check.checked) habitSelected.add(habit.id); else habitSelected.delete(habit.id);
            habitBatchArmed = false;
            list._syncHabitBatch?.();
          });
          row.append(check, el('span', 'office-habit-text', habit.text));
          const ok = el('button', 'office-habit-btn ok', t('确认')); ok.type = 'button'; ok.disabled = habitBusy;
          ok.addEventListener('click', () => mutate(
            () => onSaveHabit?.(habit.id, { status: 'confirmed' }),
            cache => cache.map(h => h.id === habit.id ? { ...h, status: 'confirmed' } : h)));
          const no = el('button', 'office-habit-btn danger', t('删除')); no.type = 'button'; no.disabled = habitBusy;
          no.addEventListener('click', () => mutate(
            () => onDeleteHabit?.(habit.id),
            cache => { habitSelected.delete(habit.id); return cache.filter(h => h.id !== habit.id); }));
          row.append(ok, no); list.append(row);
        }
        if (confirmed.length) list.append(el('p', 'office-panel-hint', '✅ ' + t('已生效') + '（' + confirmed.length + '）'));
        if (!confirmed.length && !pending.length) list.append(el('p', 'office-flow-empty', t('还没有习惯，多聊聊会自动总结。')));
        for (const habit of confirmed) {
          const row = el('div', 'office-habit-row');
          if (habitEditing?.id === habit.id) {
            const input = el('input', 'office-habit-input'); input.value = habitEditing.text;
            input.setAttribute('aria-label', t('编辑习惯'));
            input.addEventListener('input', () => { habitEditing.text = input.value; });
            const save = el('button', 'office-habit-btn ok', t('保存')); save.type = 'button'; save.disabled = habitBusy;
            const cancel = el('button', 'office-habit-btn', t('取消')); cancel.type = 'button'; cancel.disabled = habitBusy;
            cancel.addEventListener('click', () => { habitEditing = null; refreshHabits(); });
            save.addEventListener('click', async () => {
              const text = input.value.trim(); if (!text) { input.focus(); return; }
              const done = await mutate(() => onSaveHabit?.(habit.id, { text }),
                cache => cache.map(h => h.id === habit.id ? { ...h, text } : h));
              if (done) habitEditing = null;
              refreshHabits();
            });
            input.addEventListener('keydown', event => { if (event.key === 'Enter') save.click(); if (event.key === 'Escape') cancel.click(); });
            row.append(input, save, cancel);
            list.append(row);
            if (document.activeElement !== input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
            continue;
          }
          if (habitDeletingId === habit.id) {
            row.append(el('span', 'office-habit-text', t('删除这条习惯？')));
            const yes = el('button', 'office-habit-btn danger', t('确认删除')); yes.type = 'button'; yes.disabled = habitBusy;
            const cancel = el('button', 'office-habit-btn', t('取消')); cancel.type = 'button'; cancel.disabled = habitBusy;
            cancel.addEventListener('click', () => { habitDeletingId = null; refreshHabits(); });
            yes.addEventListener('click', async () => {
              const done = await mutate(() => onDeleteHabit?.(habit.id),
                cache => cache.filter(h => h.id !== habit.id));
              if (done) habitDeletingId = null;
              refreshHabits();
            });
            row.append(yes, cancel);
            list.append(row);
            continue;
          }
          row.append(el('span', 'office-habit-text', habit.text));
          const edit = el('button', 'office-habit-btn', t('编辑')); edit.type = 'button'; edit.disabled = habitBusy;
          edit.addEventListener('click', () => { habitEditing = { id: habit.id, text: habit.text }; habitDeletingId = null; refreshHabits(); });
          const del = el('button', 'office-habit-btn danger', t('删除')); del.type = 'button'; del.disabled = habitBusy;
          del.addEventListener('click', () => { habitDeletingId = habit.id; habitEditing = null; refreshHabits(); });
          row.append(edit, del);
          list.append(row);
        }
      };
      renderHabits(habitsCache);
      const signature = items => (items ?? []).map(h => h.id + ':' + h.status + ':' + h.text).join('|');
      onListHabits?.().then(items => {
        const changed = signature(items) !== signature(habitsCache);
        habitsCache = items;
        // Don't yank the panel out from under an in-progress edit/delete.
        if (panel === 'habits' && changed && !habitInteracting()) renderHabits(items);
      }).catch(error => { if (!habitsCache) { fail(error); if (panel === 'habits') renderHabits([]); } });
      const actions = el('div', 'office-habit-actions');
      const sum = el('button', 'office-habit-btn ok', '✨ ' + t('立即总结')); sum.type = 'button'; sum.disabled = habitBusy;
      sum.addEventListener('click', async () => {
        if (habitBusy) return;
        habitBusy = true; habitError = ''; sum.disabled = true; sum.textContent = t('总结中…');
        try { habitsCache = await onSummarizeHabits?.(); }
        catch (error) { fail(error); }
        habitBusy = false;
        if (panel === 'habits') refreshHabits();
      });
      const addInput = el('input', 'office-habit-input');
      addInput.placeholder = t('手动补充一条习惯…');
      addInput.value = habitAddText;
      addInput.addEventListener('input', () => { habitAddText = addInput.value; });
      const add = el('button', 'office-habit-btn', t('添加')); add.type = 'button'; add.disabled = habitBusy;
      const doAdd = async () => {
        const text = addInput.value.trim(); if (!text || habitBusy) return;
        const done = await mutate(() => onSaveHabit?.(null, { text }), null);
        if (done) { habitAddText = ''; habitsCache = null; refreshHabits(); }
      };
      add.addEventListener('click', doAdd);
      addInput.addEventListener('keydown', event => { if (event.key === 'Enter') doAdd(); });
      actions.append(sum, addInput, add);
      panelBox.append(actions);
    } else if (panel === 'voice') {
      panelBox.append(el('h3', 'office-panel-title', '🎤 ' + t('语音')));
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Recognition) {
        panelBox.append(el('p', 'office-panel-hint', t('这个浏览器不支持语音输入，可以用输入法自带的语音转文字。')));
      } else {
        const btn = el('button', 'office-voice-btn', t('点一下开始说话'));
        btn.type = 'button';
        const status = el('p', 'office-panel-hint', t('说完会自动填进输入框，确认后再发送。'));
        btn.addEventListener('click', () => {
          const recognition = new Recognition();
          recognition.lang = 'zh-CN'; recognition.interimResults = true;
          btn.disabled = true; btn.textContent = t('正在听…');
          recognition.onresult = event => {
            const text = [...event.results].map(result => result[0].transcript).join('');
            composerInput.value = text; saveDraft(); syncSendBtn();
          };
          recognition.onend = () => { btn.disabled = false; btn.textContent = t('点一下开始说话'); if (composerInput.value) setPanel('chat'); };
          recognition.onerror = () => { status.textContent = t('没听清，再试一次或打字吧。'); };
          recognition.start();
        });
        panelBox.append(btn, status);
      }
    }
  }

  const desks = new Map();
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const t = translate ?? (text => text);

  function buildRoom() {
    scene.replaceChildren();
    const head = el('div', 'office-headrow');
    head.append(el('h2', 'office-headtitle', t('AI 办公室')));
    capsule = el('span', 'office-capsule');
    head.append(capsule);
    deskRow = el('div', 'office-desks');
    chatFlow = el('div', 'office-flow');
    panelBox = el('div', 'office-panel');
    panelBox.hidden = true;
    attachBar = el('div', 'office-attach-bar');
    attachBar.hidden = true;
    const composer = el('form', 'office-composer');
    const plus = el('button', 'office-plus', '+');
    plus.type = 'button';
    plus.setAttribute('aria-label', t('添加附件'));
    const attachMenu = el('div', 'office-attach-menu');
    attachMenu.hidden = true;
    const pickers = [
      ['📷', '相机', 'image/*', 'environment'],
      ['🖼️', '照片', 'image/*', null],
      ['🎬', '视频', 'video/*', null],
      ['📄', '文件', '*/*', null],
    ];
    for (const [icon, label, accept, capture] of pickers) {
      const item = el('button', 'office-attach-item');
      item.type = 'button';
      item.append(el('span', 'office-attach-item-icon', icon), el('small', '', t(label)));
      const input = el('input');
      input.type = 'file'; input.accept = accept; input.hidden = true;
      if (capture) input.setAttribute('capture', capture);
      input.addEventListener('change', async () => {
        const file = input.files?.[0];
        input.value = '';
        attachMenu.hidden = true;
        if (!file) return;
        pendingFile = await prepareFile(file);
        if (pendingFile.size > 1500000) {
          composerNote.textContent = t('这个文件超过 1.5MB 发不了，压缩一下或发链接吧。');
          pendingFile = null; showPendingFile(); return;
        }
        composerNote.textContent = '';
        showPendingFile();
        composerInput.focus();
      });
      item.addEventListener('click', () => input.click());
      attachMenu.append(item, input);
    }
    plus.addEventListener('click', () => { attachMenu.hidden = !attachMenu.hidden; });
    document.addEventListener('click', event => {
      if (!attachMenu.hidden && !attachMenu.contains(event.target) && event.target !== plus) attachMenu.hidden = true;
    });
    composerInput = el('input', 'office-composer-input');
    composerInput.placeholder = t('和同事们说点什么…');
    composerInput.setAttribute('aria-label', t('和同事们说点什么…'));
    composerInput.enterKeyHint = 'send';
    const mentionMenu = el('div', 'office-mention-menu');
    mentionMenu.hidden = true;
    const hideMentions = () => { mentionMenu.hidden = true; };
    const showMentions = () => {
      const caret = composerInput.selectionStart ?? composerInput.value.length;
      const match = /(?:^|\s)@([^@\n]{0,40})$/u.exec(composerInput.value.slice(0, caret));
      if (!match || !lastData) { hideMentions(); return; }
      const query = match[1].trim().toLocaleLowerCase();
      const people = (lastData.principals ?? []).filter(person =>
        person.id !== lastData.me?.id && person.active !== 0 && person.active !== false &&
        person.name.toLocaleLowerCase().includes(query));
      const options = [];
      if ('所有人'.includes(query) || 'all'.startsWith(query)) options.push({ id: 'all', name: t('所有人'), hint: t('通知全员') });
      for (const person of people) options.push({ id: person.id, name: person.name, hint: person.kind === 'agent' ? t('Agent') : t('Member') });
      if (!options.length) { hideMentions(); return; }
      const at = composerInput.value.slice(0, caret).lastIndexOf('@');
      mentionMenu.replaceChildren(el('div', 'office-mention-heading', t('Mention a member')));
      for (const option of options.slice(0, 12)) {
        const item = el('button', 'office-mention-item' + (option.id === 'all' ? ' office-mention-all' : ''));
        item.type = 'button';
        item.append(el('span', 'office-mention-avatar', option.id === 'all' ? '📣' : Array.from(option.name)[0]),
          el('strong', '', option.name), el('small', '', option.hint));
        item.addEventListener('mousedown', event => event.preventDefault());
        item.addEventListener('click', () => {
          const insertion = '@' + option.name + ' ';
          composerInput.value = composerInput.value.slice(0, at) + insertion + composerInput.value.slice(caret);
          hideMentions(); saveDraft(); syncSendBtn(); composerInput.focus();
          const pos = at + insertion.length;
          composerInput.setSelectionRange(pos, pos);
        });
        mentionMenu.append(item);
      }
      mentionMenu.hidden = false;
    };
    composerInput.addEventListener('input', () => { saveDraft(); syncSendBtn(); showMentions(); });
    composerInput.addEventListener('click', showMentions);
    composerInput.addEventListener('keydown', event => { if (event.key === 'Escape') hideMentions(); });
    document.addEventListener('pointerdown', event => {
      if (!mentionMenu.hidden && !mentionMenu.contains(event.target) && event.target !== composerInput) hideMentions();
    });
    composerBtn = el('button', 'office-composer-send', t('发送'));
    composerBtn.type = 'submit';
    composerBtn.disabled = true;
    composer.append(plus, composerInput, composerBtn);
    composerNote = el('p', 'office-composer-note');
    composerNote.setAttribute('role', 'status');
    composer.addEventListener('submit', async event => {
      event.preventDefault();
      const text = composerInput.value.trim();
      if (!text && !pendingFile) return;
      composerBtn.disabled = true;
      composerNote.textContent = pendingFile ? t('正在发送文件…') : '';
      try {
        if (pendingFile) {
          if (!onSendFile) throw new Error(t('文件发送暂未开通'));
          await onSendFile(pendingFile, text);
          pendingFile = null; showPendingFile(); filesCache = null;
        } else if (onSendGroup) await onSendGroup(text, officeMentions(text, lastData?.principals ?? [], lastData?.me?.id));
        composerInput.value = '';
        saveDraft(); syncSendBtn();
        composerNote.textContent = t('✓ 已发送到群聊');
        setPanel('chat');
        onTick?.(true);
      } catch (error) {
        composerNote.textContent = error?.message ?? String(error);
      } finally { syncSendBtn(); }
    });
    const tools = el('div', 'office-toolbar');
    const toolDefs = [['💬', '聊天', 'chat'], ['📁', '文件', 'files'], ['💡', '灵感', 'ideas'], ['📋', '任务', 'tasks'], ['🧠', '习惯', 'habits'], ['🎤', '语音', 'voice']];
    toolBtns = {};
    for (const [icon, label, id] of toolDefs) {
      const btn = el('button', 'office-tool' + (id === panel ? ' active' : ''));
      btn.type = 'button';
      const badge = el('i', 'office-tool-badge');
      badge.hidden = true;
      btn.append(el('span', 'office-tool-icon', icon), el('small', '', t(label)), badge);
      btn.addEventListener('click', () => setPanel(id));
      toolBtns[id] = btn;
      tools.append(btn);
    }
    // Keep the composer above the phone keyboard.
    if (window.visualViewport) {
      const fit = () => {
        const gap = window.innerHeight - window.visualViewport.height - window.visualViewport.offsetTop;
        scene.style.paddingBottom = gap > 60 ? (gap + 14) + 'px' : '';
        if (gap > 60 && panel === 'chat') chatFlow.scrollTop = chatFlow.scrollHeight;
      };
      window.visualViewport.addEventListener('resize', fit);
      window.visualViewport.addEventListener('scroll', fit);
    }
    scene.append(head, deskRow, chatFlow, panelBox, attachBar, mentionMenu, composer, attachMenu, composerNote, tools);
    built = true;
  }

  function ensureDesk(person) {
    let desk = desks.get(person.id);
    if (!desk) {
      const node = el('button', 'office-desk');
      node.type = 'button';
      node.dataset.principalId = person.id;
      const char = el('span', 'office-desk-char');
      const laptop = el('span', 'office-laptop');
      laptop.setAttribute('aria-hidden', 'true');
      laptop.append(el('i', 'office-laptop-screen'), el('i', 'office-laptop-base'));
      const plate = el('span', 'office-desk-plate');
      const dot = el('i', 'office-desk-dot');
      const plateName = el('strong', 'office-desk-name');
      plateName.dataset.userContent = '';
      plate.append(dot, plateName);
      const state = el('small', 'office-desk-state');
      node.append(char, laptop, plate, state);
      desk = { node, char, plateName, dot, state, person, persona: null };
      node.addEventListener('click', () => openSheet(desk.person));
      node.addEventListener('contextmenu', event => event.preventDefault());
      desks.set(person.id, desk);
      deskRow.append(node);
    }
    desk.person = person;
    return desk;
  }

  function setCharacter(desk, persona, person) {
    const custom = null; // desk keeps chibi sprite; custom avatar shows in chat/sheet
    const key = persona;
    if (desk.persona === key) return;
    desk.persona = key;
    desk.node.dataset.persona = persona;
    const asset = custom ?? PERSONA_ASSETS[persona];
    if (asset) {
      const img = el('img', 'office-desk-img' + (custom ? ' office-desk-img-custom' : ''));
      img.src = asset; img.alt = ''; img.draggable = false; img.loading = 'lazy';
      desk.char.replaceChildren(img);
    } else desk.char.innerHTML = characterSvg(persona);
  }

  function closeSheet() {
    sheetPersonId = null;
    if (sheet) { sheet.hidden = true; sheet.replaceChildren(); }
  }
  function openSheet(person) { sheetPersonId = person.id; renderSheet(); }

  function renderSheet() {
    if (!sheet || !sheetPersonId || !lastData) return;
    const { principals, threads, messages, me, now } = lastData;
    const person = principals.find(entry => entry.id === sheetPersonId);
    if (!person) { closeSheet(); return; }
    const status = person.kind === 'agent' ? presenceFor(person) : { state: 'online', label: 'Online' };
    const awake = isAwake(person, status.state, me?.id);
    const latest = latestMessageBySender(threads, messages).get(person.id);
    const todayCount = memberTodayCount(person.id, messages, now);
    const recent = recentActivity(threads, messages, Number.MAX_SAFE_INTEGER)
      .filter(item => item.sender_id === person.id).slice(0, 3);
    const persona = personaFor(person, me?.id);
    sheet.replaceChildren();
    const card = el('div', 'office-sheet-card');
    const head = el('div', 'office-sheet-head');
    if (customAvatar(person, persona) || PERSONA_ASSETS[persona]) {
      const img = el('img', 'office-sheet-avatar' + (customAvatar(person, persona) ? ' office-avatar-custom' : ''));
      img.src = customAvatar(person, persona) ?? PERSONA_ASSETS[persona]; img.alt = '';
      head.append(img);
    } else if (avatar) {
      const chip = avatar(person);
      chip.classList.add('office-sheet-avatar-chip');
      head.append(chip);
    }
    const titleBox = el('div', 'office-sheet-title');
    const name = el('strong', '', person.id === me?.id ? person.name + t('（我）') : t('给 {0} 派活', person.name));
    name.dataset.userContent = '';
    titleBox.append(name, el('small', '', `${awake ? '●' : '💤'} ${t(status.label)} · ${t('最后发言')} ${t(relativeTime(latest?.at ?? 0, now))} · ${t('今日发言')} ${todayCount} ${t('条')}`));
    const close = el('button', 'office-sheet-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', t('关闭'));
    close.addEventListener('click', closeSheet);
    head.append(titleBox, close);
    card.append(head);
    if (recent.length) {
      const list = el('div', 'office-sheet-recent');
      list.append(el('p', 'office-sheet-label', t('最近发言')));
      for (const item of recent) {
        const row = el('button', 'office-sheet-msg');
        row.type = 'button';
        const text = el('span', '', truncateText(item.text, 60));
        text.dataset.userContent = '';
        row.append(text, el('small', '', t(relativeTime(item.at, now))));
        row.addEventListener('click', () => { closeSheet(); if (item.thread_id) onOpenThread?.(item.thread_id); });
        list.append(row);
      }
      card.append(list);
    }
    if (person.id !== me?.id) {
      const task = el('div', 'office-sheet-task');
      const steps = el('div', 'office-sheet-steps');
      for (const step of ['1 点小人', '2 写任务', '3 点发送']) steps.append(el('span', 'office-sheet-step', t(step)));
      task.append(steps);
      task.append(el('p', 'office-sheet-hint', t('在下面写要他做的事，点发送就会在群里 @ 他，他看到就会回复。')));
      const input = el('textarea', 'office-sheet-input');
      input.rows = 2;
      input.placeholder = t('例如：帮我检查一下刚才的方案');
      input.setAttribute('aria-label', t('给 {0} 派活', person.name));
      task.append(input);
      const row = el('div', 'office-sheet-template-row');
      for (const template of TASK_TEMPLATES) {
        const chip = el('button', 'office-template-chip', t(template));
        chip.type = 'button';
        chip.addEventListener('click', () => { input.value = t(template); input.focus(); });
        row.append(chip);
      }
      task.append(row);
      const feedback = el('p', 'office-sheet-feedback');
      feedback.setAttribute('role', 'status');
      const send = el('button', 'office-sheet-send', t('在群里 @ 他派活'));
      send.type = 'button';
      send.addEventListener('click', async () => {
        const text = input.value.trim();
        if (!text) { feedback.textContent = t('先写一句要他做的事'); feedback.classList.add('error'); input.focus(); return; }
        send.disabled = true; send.textContent = t('发送中…');
        feedback.textContent = ''; feedback.classList.remove('error');
        try {
          if (onSend) await onSend(person, text);
          else onPick(person);
          feedback.textContent = t('✓ 已派活给 {0}，正在打开群聊…', person.name);
          setTimeout(closeSheet, 650);
        } catch (error) {
          feedback.textContent = error?.message ?? String(error);
          feedback.classList.add('error');
          send.disabled = false; send.textContent = t('在群里 @ 他派活');
        }
      });
      task.append(send, feedback);
      const actions = el('div', 'office-sheet-actions');
      if (onDirect) {
        const direct = el('button', 'office-sheet-btn', t('私聊他'));
        direct.type = 'button';
        direct.addEventListener('click', () => { closeSheet(); onDirect(person); });
        actions.append(direct);
      }
      task.append(actions);
      card.append(task);
    } else {
      const actions = el('div', 'office-sheet-actions');
      const pick = el('button', 'office-sheet-primary', t('进群聊'));
      pick.type = 'button';
      pick.addEventListener('click', () => { closeSheet(); onPick(person); });
      actions.append(pick);
      card.append(actions);
    }
    sheet.append(card);
    sheet.hidden = false;
  }

  function renderBoard(data, awakeCount, total) {
    if (!board) return;
    const { principals, threads, messages, me, now } = data;
    const pending = pendingMentions(threads, messages, principals);
    const slackers = slackingRank(principals, threads, messages, me?.id, 3);
    board.replaceChildren();
    const stats = el('div', 'office-stats');
    const stat = (value, label) => {
      const chip = el('div', 'office-stat');
      chip.append(el('strong', '', String(value)), el('small', '', label));
      return chip;
    };
    stats.append(
      stat(todayMessageCount(messages, now), t('今日群消息')),
      stat(`${awakeCount}/${total}`, t('当前在岗')),
      stat(pending.length, t('被 @ 未回复')),
    );
    board.append(stats);
    const slackBox = el('section', 'office-slack');
    slackBox.append(el('h3', '', '🐟 ' + t('摸鱼榜')));
    const slackLines = [t('摸鱼冠军，沙发都快躺出坑了'), t('正在蓄力，马上干活'), t('偶尔冒泡，状态良好')];
    slackers.forEach((entry, index) => {
      const row = el('button', 'office-slack-row');
      row.type = 'button';
      const who = el('strong', '', `${index + 1}. ${displayName(entry.person, me?.id)}`);
      who.dataset.userContent = '';
      row.append(who, el('small', '', `${t('最后发言')} ${t(relativeTime(entry.at, now))} · ${slackLines[index] ?? ''}`));
      row.addEventListener('click', () => openSheet(entry.person));
      slackBox.append(row);
    });
    board.append(slackBox);
  }

  function renderFlow(data) {
    const { principals, threads, messages, me, now } = data;
    const items = recentActivity(threads, messages, 30).reverse();
    const pending = pendingMentions(threads, messages, principals);
    // Preserve the reader's place across re-renders; only follow new
    // messages when already near the bottom (or on first render).
    const prevTop = chatFlow.scrollTop;
    const nearBottom = !chatFlow.childElementCount ||
      chatFlow.scrollHeight - prevTop - chatFlow.clientHeight < 80;
    chatFlow.replaceChildren();
    if (!items.length) {
      chatFlow.append(el('p', 'office-flow-empty', t('群里还没有消息，在下面说第一句吧。')));
      return;
    }
    for (const item of items) {
      const person = principals.find(entry => entry.id === item.sender_id);
      const persona = person ? personaFor(person, me?.id) : 'generic';
      const style = personaStyle(persona);
      const row = el('div', 'office-msg' + (item.sender_id === me?.id ? ' office-msg-me' : ''));
      const avatarBox = el('button', 'office-msg-avatar');
      avatarBox.type = 'button';
      if (person) avatarBox.addEventListener('click', () => openSheet(person));
      if (customAvatar(person, persona) || PERSONA_ASSETS[persona]) {
        const img = el('img', 'office-msg-avatar-img');
        img.src = customAvatar(person, persona) ?? PERSONA_ASSETS[persona]; img.alt = ''; img.draggable = false; img.loading = 'lazy';
        avatarBox.append(img);
      } else if (person && avatar) avatarBox.append(avatar(person));
      else avatarBox.innerHTML = characterSvg(persona);
      const body = el('div', 'office-msg-body');
      const meta = el('div', 'office-msg-meta');
      const nick = el('strong', 'office-msg-nick', person ? displayName(person, me?.id) : item.sender_id);
      nick.style.color = style.color;
      nick.dataset.userContent = '';
      meta.append(nick, el('span', 'office-msg-role', t(style.role)), el('time', 'office-msg-time', clockTime(item.at)));
      const bubble = el('button', 'office-msg-bubble' + (/(?:^|\s)@所有人(?=$|[\s.,!?，。！？:：;；])/u.test(item.text) ? ' office-msg-all' : ''), truncateText(item.text, 220));
      bubble.type = 'button';
      bubble.dataset.userContent = '';
      bubble.title = t('长按复制');
      let pressTimer = null, copied = false;
      const copyBubble = async () => {
        try { await navigator.clipboard.writeText(item.text); copied = true; composerNote.textContent = t('✓ 已复制'); }
        catch { composerNote.textContent = t('复制失败，长按文字手动复制吧'); }
      };
      bubble.addEventListener('pointerdown', () => { copied = false; pressTimer = setTimeout(copyBubble, 550); });
      for (const name of ['pointerup', 'pointerleave', 'pointercancel']) bubble.addEventListener(name, () => clearTimeout(pressTimer));
      bubble.addEventListener('contextmenu', event => { event.preventDefault(); copyBubble(); });
      bubble.addEventListener('click', () => {
        if (copied) return;
        if (item.type === 'artifact' && item.content?.url) window.open(item.content.url, '_blank', 'noopener');
        else if (item.thread_id) onOpenThread?.(item.thread_id);
      });
      body.append(meta, bubble);
      const hit = pending.find(entry => entry.from_id === item.sender_id && entry.at === item.at);
      if (hit) body.append(el('em', 'office-feed-badge', `@${displayName(principals.find(p => p.id === hit.person_id) ?? { name: hit.person_name }, me?.id)} ${t('未回复')}`));
      row.append(avatarBox, body);
      chatFlow.append(row);
    }
    chatFlow.scrollTop = nearBottom ? chatFlow.scrollHeight : prevTop;
  }

  function render({ principals = [], threads = [], messages = [], me = null, now = new Date() } = {}) {
    if (!scene) return;
    if (!built) buildRoom();
    lastData = { principals, threads, messages, me, now };
    const members = principals.filter(person => person.active !== 0 && person.active !== false);
    const order = { owner: 0, muse: 1, doubao: 2, deepseek: 3, gemini: 4, codex: 5, kimi: 6, generic: 7 };
    const ordered = [...members].sort((a, b) =>
      (order[personaFor(a, me?.id)] ?? 7) - (order[personaFor(b, me?.id)] ?? 7));
    const latest = latestMessageBySender(threads, messages);
    const speaker = latestSpeaker(threads, messages, now);
    const pendingIds = new Set(pendingMentions(threads, messages, principals).map(entry => entry.person_id));
    const seen = new Set();
    let awakeCount = 0;
    ordered.forEach((person, index) => {
      seen.add(person.id);
      const status = person.kind === 'agent' ? presenceFor(person) : { state: 'online', label: 'Online' };
      const awake = isAwake(person, status.state, me?.id);
      if (awake) awakeCount++;
      const desk = ensureDesk(person);
      deskRow.append(desk.node);
      const persona = personaFor(person, me?.id);
      setCharacter(desk, persona, person);
      const plateText = displayName(person, me?.id) + (person.id === me?.id ? t('（我）') : '');
      desk.plateName.textContent = plateText;
      // Shrink long names so the full name always fits the narrow desk plate.
      const len = [...plateText].length;
      desk.plateName.style.fontSize = len <= 4 ? '11px' : len <= 5 ? '10px' : len <= 6 ? '9px' : len <= 8 ? '8px' : '6.8px';
      const last = latest.get(person.id);
      const member = memberStatus({ awake, pending: pendingIds.has(person.id), lastAt: last?.at ?? 0, now });
      desk.state.textContent = member.icon + ' ' + t(member.label);
      desk.node.dataset.status = member.id;
      desk.dot.dataset.status = member.id;
      const speaking = Boolean(speaker && speaker.id === person.id && awake);
      desk.node.classList.toggle('awake', awake);
      desk.node.classList.toggle('asleep', !awake);
      desk.node.classList.toggle('speaking', speaking);
      desk.node.style.setProperty('--delay', `${(index * 0.37) % 2.4}s`);
      desk.node.setAttribute('aria-label', `${person.name} · ${t(status.label)}`);
      desk.node.title = person.kind === 'agent' ? presenceLabel(person) : person.name;
    });
    for (const [id, desk] of desks) if (!seen.has(id)) { desk.node.remove(); desks.delete(id); }
    if (!ordered.length) deskRow.append(el('p', 'office-empty', t('还没有成员，先去联系人页连接你的 Agent。')));
    capsule.textContent = t('在岗 {0}/{1}', awakeCount, ordered.length);
    if (summary) summary.textContent = t('点小人派活、看状态，在下面直接发群消息');
    restoreDraft();
    renderFlow(lastData);
    if (panel !== 'chat') renderPanel();
    updateUnread();
    renderBoard(lastData, awakeCount, ordered.length);
    if (sheetPersonId) renderSheet();
  }

  return {
    render,
    closeSheet,
    start() {
      if (timer) return;
      timer = setInterval(() => { if (!document.hidden) onTick?.(); }, 60000);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
      closeSheet();
    },
  };
}
