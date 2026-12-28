// Office view: a 2.5D anime office scene visualizing existing principals,
// presence and thread last-messages. No extra backend data is fetched here.
// All artwork is inline SVG/CSS; no external images or fonts.

export function officePeriod(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 6 && hour < 17) return { id: 'day', label: '晴空办公室', icon: '☀️' };
  if (hour >= 17 && hour < 20) return { id: 'sunset', label: '日落办公室', icon: '🌇' };
  return { id: 'night', label: '夜班办公室', icon: '🌙' };
}

export function truncateText(text, max = 42) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  const chars = Array.from(clean);
  return chars.length > max ? chars.slice(0, max).join('') + '…' : clean;
}

function messageText(message) {
  if (!message) return '';
  if (message.type === 'text') return typeof message.content === 'string' ? message.content : '';
  if (message.type === 'artifact') return '↗ ' + (message.content?.name ?? 'Deliverable');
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
  return 'generic';
}

// Desk slots in scene coordinates (percent). The viewer (first) sits at the
// front-center boss desk; the rest fill the back row, then the front sides.
const DESK_SLOTS = [
  { x: 50, y: 64, scale: 1.08, row: 'front' },
  { x: 17, y: 39, scale: 0.78, row: 'back' },
  { x: 50, y: 39, scale: 0.78, row: 'back' },
  { x: 83, y: 39, scale: 0.78, row: 'back' },
  { x: 17, y: 64, scale: 0.98, row: 'front' },
  { x: 83, y: 64, scale: 0.98, row: 'front' },
];

export function deskSlot(index, total = DESK_SLOTS.length) {
  if (index < DESK_SLOTS.length) return DESK_SLOTS[index];
  const extra = index - DESK_SLOTS.length;
  const col = extra % 3;
  const row = Math.floor(extra / 3);
  return { x: 17 + col * 33, y: 78 + row * 12, scale: 0.72, row: 'extra' };
}

// Sleepers line up along the lounge sofa at the bottom of the scene.
export function sofaSlot(index, total = 1) {
  const spread = Math.min(total, 5);
  const x = spread <= 1 ? 50 : 24 + (52 / (spread - 1)) * Math.min(index, spread - 1);
  return { x, y: 90, scale: 0.62 };
}

const PERSONAS = {
  owner: { hair: '#2e2a33', hairDark: '#1d1a22', skin: '#ffd9b8', eyeL: '#3a2e28', eyeR: '#3a2e28', outfit: '#33507e', outfitDark: '#243a5e', accent: '#f2c14e', style: 'short' },
  muse: { hair: '#cfc4f2', hairDark: '#a794dd', skin: '#ffe3d3', eyeL: '#7b5cd6', eyeR: '#7b5cd6', outfit: '#f4f1ff', outfitDark: '#b9a8ec', accent: '#8b6fe8', style: 'long' },
  doubao: { hair: '#ffb26b', hairDark: '#f28c3c', skin: '#ffe8cf', eyeL: '#8a4b1f', eyeR: '#8a4b1f', outfit: '#ffd9ae', outfitDark: '#f28c3c', accent: '#f28c3c', style: 'bob' },
  deepseek: { hair: '#2b5ea8', hairDark: '#1d447c', skin: '#ffe3d3', eyeL: '#1d5fae', eyeR: '#1d5fae', outfit: '#dcefff', outfitDark: '#2b7fd4', accent: '#57b6ff', style: 'whale' },
  gemini: { hair: '#7aa5f8', hairDark: '#8b6fe8', skin: '#ffe3d3', eyeL: '#2b7fd4', eyeR: '#8b4fd8', outfit: '#eef1ff', outfitDark: '#7a86e8', accent: '#ffd166', style: 'twin' },
  codex: { hair: '#eef1f6', hairDark: '#c3ccd9', skin: '#ffe6d6', eyeL: '#1f8a70', eyeR: '#1f8a70', outfit: '#23424a', outfitDark: '#17303a', accent: '#37c8a3', style: 'dragon' },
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

export function deskSvg() {
  return `<svg class="office-desk-svg" viewBox="0 0 170 96" aria-hidden="true" focusable="false">
  <rect x="62" y="4" width="46" height="38" rx="10" fill="#6a5cc4"/>
  <rect x="68" y="10" width="34" height="26" rx="7" fill="#7d6fd4"/>
  <path d="M8 52 L162 52 L154 66 L16 66Z" fill="#b9834f"/>
  <path d="M8 52 L162 52 L160 57 L10 57Z" fill="#d29c61"/>
  <rect x="20" y="66" width="7" height="26" fill="#7c5527"/>
  <rect x="143" y="66" width="7" height="26" fill="#7c5527"/>
  <g class="office-lamp"><path d="M26 52 L34 30" stroke="#3c405a" stroke-width="4" stroke-linecap="round"/><path d="M27 22 L44 26 L38 36 L24 32Z" fill="#f2c14e"/><circle class="office-lamp-glow" cx="36" cy="34" r="17" fill="#ffd98a" opacity="0"/></g>
  <g class="office-monitor-g">
    <rect x="104" y="10" width="52" height="36" rx="4" fill="#23263a"/>
    <rect class="office-screen-rect" x="108" y="14" width="44" height="28" rx="2" fill="#31456e"/>
    <g class="office-code" stroke-linecap="round" stroke-width="3">
      <path d="M112 20 h18" stroke="#7fe3ae"/><path d="M112 26 h26" stroke="#8ec9ee"/>
      <path d="M118 32 h14" stroke="#f6a8c9"/><path d="M112 38 h21" stroke="#ffd166"/>
    </g>
    <rect x="126" y="46" width="8" height="6" fill="#23263a"/>
  </g>
  <rect class="office-keyboard" x="52" y="54" width="52" height="8" rx="3" fill="#3c405a"/>
  <path d="M57 58 h42" stroke="#8d93b8" stroke-width="2" stroke-dasharray="4 3"/>
  <g><rect x="140" y="42" width="11" height="10" rx="2" fill="#e86a92"/><path d="M151 44 q6 2 0 6" stroke="#e86a92" stroke-width="2.6" fill="none"/></g>
  <rect x="14" y="44" width="16" height="8" rx="1.5" fill="#7aa5f8" transform="rotate(-6 22 48)"/>
</svg>`;
}

export function roomSvg() {
  return `<svg class="office-room-svg" viewBox="0 0 400 500" preserveAspectRatio="none" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="office-sky-day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fc3f2"/><stop offset="1" stop-color="#d8f1fc"/></linearGradient>
    <linearGradient id="office-sky-sunset" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b4a8a"/><stop offset=".55" stop-color="#e88ca0"/><stop offset="1" stop-color="#f7b267"/></linearGradient>
    <linearGradient id="office-sky-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1230"/><stop offset="1" stop-color="#2b3565"/></linearGradient>
    <clipPath id="office-window-clip"><rect x="112" y="18" width="176" height="150" rx="10"/></clipPath>
  </defs>
  <g clip-path="url(#office-window-clip)">
    <rect class="office-sky office-sky-day" x="112" y="18" width="176" height="150" fill="url(#office-sky-day)"/>
    <rect class="office-sky office-sky-sunset" x="112" y="18" width="176" height="150" fill="url(#office-sky-sunset)"/>
    <rect class="office-sky office-sky-night" x="112" y="18" width="176" height="150" fill="url(#office-sky-night)"/>
    <g class="office-sun"><circle cx="248" cy="58" r="17" fill="#ffe27a"/><circle cx="248" cy="58" r="25" fill="#ffe27a" opacity=".3"/></g>
    <g class="office-moon"><circle cx="252" cy="52" r="14" fill="#f5f0d8"/><circle cx="246" cy="48" r="12" fill="#232c5c"/></g>
    <g class="office-stars" fill="#fff"><circle cx="132" cy="40" r="1.8"/><circle cx="168" cy="66" r="1.4"/><circle cx="206" cy="34" r="1.8"/><circle cx="272" cy="88" r="1.4"/><circle cx="146" cy="96" r="1.3"/><circle cx="228" cy="78" r="1.3"/></g>
    <g class="office-clouds" fill="#ffffff" opacity=".92">
      <ellipse cx="152" cy="58" rx="24" ry="10"/><ellipse cx="168" cy="50" rx="16" ry="9"/>
      <ellipse cx="238" cy="96" rx="20" ry="8"/><ellipse cx="250" cy="89" rx="13" ry="7"/>
    </g>
    <g class="office-city">
      <path d="M112 168 V128 h22 v-14 h18 v22 h16 v-30 h24 v26 h18 v-16 h20 v20 h16 v-26 h22 v58Z" fill="#3a4470"/>
      <g class="office-city-lights" fill="#ffd98a">
        <rect x="120" y="138" width="5" height="6"/><rect x="140" y="124" width="5" height="6"/><rect x="176" y="118" width="5" height="6"/>
        <rect x="198" y="140" width="5" height="6"/><rect x="220" y="128" width="5" height="6"/><rect x="256" y="122" width="5" height="6"/>
        <rect x="128" y="152" width="5" height="6"/><rect x="186" y="150" width="5" height="6"/><rect x="238" y="148" width="5" height="6"/>
      </g>
    </g>
  </g>
  <rect x="112" y="18" width="176" height="150" rx="10" fill="none" stroke="#8a6a4a" stroke-width="7"/>
  <path d="M200 18 V168 M112 93 H288" stroke="#8a6a4a" stroke-width="5"/>
  <path d="M104 12 h18 v162 h-12 q6-80-6-162Z M296 12 h-18 v162 h12 q-6-80 6-162Z" fill="#c97b9a" opacity=".85"/>
  <g class="office-whiteboard">
    <rect x="14" y="34" width="76" height="92" rx="6" fill="#fdfdf8" stroke="#9aa5b8" stroke-width="4"/>
    <path d="M24 54 h48 M24 68 h56 M24 82 h34" stroke="#7aa5f8" stroke-width="4" stroke-linecap="round"/>
    <path d="M24 104 l14-12 12 8 16-16" stroke="#e86a92" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="72" cy="44" r="4" fill="#f2c14e"/>
  </g>
  <g class="office-clock">
    <circle cx="348" cy="52" r="24" fill="#fdfdf8" stroke="#8a6a4a" stroke-width="5"/>
    <path d="M348 52 V38 M348 52 L358 58" stroke="#33364d" stroke-width="4" stroke-linecap="round"/>
    <circle cx="348" cy="52" r="3.4" fill="#e86a92"/>
  </g>
  <g class="office-poster">
    <rect x="316" y="92" width="62" height="78" rx="5" fill="#2b3565"/>
    <circle cx="347" cy="120" r="15" fill="#f5f0d8"/><circle cx="341" cy="116" r="13" fill="#2b3565"/>
    <path d="M326 156 q10-10 21 0 q11-10 21 0" stroke="#57b6ff" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="330" cy="104" r="2" fill="#fff"/><circle cx="364" cy="100" r="2" fill="#fff"/>
  </g>
  <g class="office-plant office-plant-l">
    <path d="M30 452 h34 l-5 34 H35Z" fill="#c96f4a"/>
    <path d="M47 452 Q30 420 14 416 Q26 440 42 448 M47 452 Q46 416 34 402 Q54 412 52 446 M47 452 Q62 420 80 414 Q68 442 52 448" fill="#3f9e63"/>
  </g>
  <g class="office-plant office-plant-r">
    <path d="M340 452 h34 l-5 34 h-24Z" fill="#7a86e8"/>
    <path d="M357 452 Q340 422 326 418 Q338 442 352 448 M357 452 Q358 418 368 404 Q346 414 350 446 M357 452 Q372 424 388 418 Q376 444 362 448" fill="#35a06b"/>
  </g>
  <g class="office-pendants">
    <path d="M88 0 V34 M312 0 V34" stroke="#8a6a4a" stroke-width="4"/>
    <path d="M68 52 L88 30 L108 52Z" fill="#f2c14e"/><path d="M292 52 L312 30 L332 52Z" fill="#f2c14e"/>
    <circle class="office-pendant-glow" cx="88" cy="58" r="26" fill="#ffd98a" opacity="0"/>
    <circle class="office-pendant-glow" cx="312" cy="58" r="26" fill="#ffd98a" opacity="0"/>
  </g>
</svg>`;
}

export function sofaSvg() {
  return `<svg class="office-sofa-svg" viewBox="0 0 320 92" aria-hidden="true" focusable="false">
  <rect x="18" y="26" width="284" height="48" rx="20" fill="#7a6fd0"/>
  <rect x="30" y="14" width="82" height="44" rx="16" fill="#8b7fe0"/>
  <rect x="119" y="14" width="82" height="44" rx="16" fill="#8476dc"/>
  <rect x="208" y="14" width="82" height="44" rx="16" fill="#8b7fe0"/>
  <rect x="4" y="38" width="34" height="42" rx="15" fill="#6a5cc4"/>
  <rect x="282" y="38" width="34" height="42" rx="15" fill="#6a5cc4"/>
  <rect x="44" y="52" width="66" height="24" rx="10" fill="#9a8fe8"/>
  <rect x="127" y="52" width="66" height="24" rx="10" fill="#a298ec"/>
  <rect x="210" y="52" width="66" height="24" rx="10" fill="#9a8fe8"/>
  <rect x="52" y="40" width="30" height="26" rx="8" fill="#f6a8c9" transform="rotate(-8 67 53)"/>
  <rect x="240" y="40" width="30" height="26" rx="8" fill="#ffd166" transform="rotate(8 255 53)"/>
  <rect x="34" y="80" width="10" height="10" fill="#4a3f78"/><rect x="276" y="80" width="10" height="10" fill="#4a3f78"/>
</svg>`;
}

export function createOffice({ scene, summary, avatar, presenceFor, presenceLabel, translate, onPick, onTick }) {
  let timer = null;
  let built = false;
  const actors = new Map(); // principal id -> {node, bubble, char, person}
  const desks = new Map(); // principal id -> {node, plate, name, state}
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function buildRoom() {
    const room = el('div', 'office-room');
    room.setAttribute('aria-hidden', 'true');
    room.innerHTML = roomSvg();
    const rug = el('div', 'office-rug');
    rug.setAttribute('aria-hidden', 'true');
    const sofa = el('div', 'office-sofa');
    sofa.setAttribute('aria-hidden', 'true');
    sofa.innerHTML = sofaSvg();
    const deskLayer = el('div', 'office-desks');
    const actorLayer = el('div', 'office-actors');
    scene.replaceChildren(room, rug, sofa, deskLayer, actorLayer);
    built = true;
    return { deskLayer, actorLayer };
  }
  let layers = null;

  function ensureDesk(person, slot) {
    let desk = desks.get(person.id);
    if (!desk) {
      const node = el('div', 'office-deskunit');
      node.setAttribute('aria-hidden', 'true');
      node.innerHTML = deskSvg();
      const plate = el('div', 'office-plate');
      const name = el('strong', 'office-plate-name');
      name.dataset.userContent = '';
      const state = el('small', 'office-plate-state');
      plate.append(name, state);
      node.append(plate);
      desk = { node, plate, name, state };
      desks.set(person.id, desk);
      layers.deskLayer.append(node);
    }
    desk.node.style.left = slot.x + '%';
    desk.node.style.top = slot.y + 8.5 + '%';
    desk.node.style.setProperty('--s', slot.scale);
    desk.node.style.zIndex = slot.row === 'back' ? 10 : 20;
    return desk;
  }

  function ensureActor(person) {
    let actor = actors.get(person.id);
    if (!actor) {
      const node = el('button', 'office-actor');
      node.type = 'button';
      node.dataset.principalId = person.id;
      const bubble = el('span', 'office-bubble');
      bubble.dataset.userContent = '';
      const char = el('span', 'office-char');
      const blanket = el('span', 'office-blanket');
      blanket.setAttribute('aria-hidden', 'true');
      const zzz = el('span', 'office-zzz');
      zzz.setAttribute('aria-hidden', 'true');
      zzz.append(el('i', '', 'Z'), el('i', '', 'z'), el('i', '', 'z'));
      node.append(bubble, char, blanket, zzz);
      actor = { node, bubble, char, person, persona: null };
      node.addEventListener('click', () => onPick(actor.person));
      actors.set(person.id, actor);
      layers.actorLayer.append(node);
    }
    actor.person = person;
    return actor;
  }

  function render({ principals = [], threads = [], messages = [], me = null, now = new Date() } = {}) {
    if (!scene) return;
    if (!built) layers = buildRoom();
    const period = officePeriod(now);
    scene.dataset.period = period.id;
    const members = principals.filter(person => person.active !== 0 && person.active !== false);
    const ordered = [...members].sort((a, b) => (b.id === me?.id) - (a.id === me?.id));
    const latest = latestMessageBySender(threads, messages);
    const seen = new Set();
    let awakeCount = 0;
    let sleeperIndex = 0;
    const sleeperTotal = ordered.filter(person => {
      const status = person.kind === 'agent' ? presenceFor(person) : { state: 'online' };
      return !isAwake(person, status.state, me?.id);
    }).length;

    ordered.forEach((person, index) => {
      seen.add(person.id);
      const status = person.kind === 'agent' ? presenceFor(person) : { state: 'online', label: 'Online' };
      const awake = isAwake(person, status.state, me?.id);
      if (awake) awakeCount++;
      const slot = deskSlot(index, ordered.length);
      const desk = ensureDesk(person, slot);
      desk.node.classList.toggle('awake', awake);
      desk.node.classList.toggle('asleep', !awake);
      desk.name.textContent = person.id === me?.id ? person.name + translate('（我）') : person.name;
      desk.state.textContent = awake ? `● ${translate(status.label)}` : `💤 ${translate(status.label)}`;
      desk.plate.classList.toggle('awake', awake);

      const actor = ensureActor(person);
      const persona = personaFor(person, me?.id);
      if (actor.persona !== persona) {
        actor.persona = persona;
        actor.char.innerHTML = characterSvg(persona);
        actor.node.dataset.persona = persona;
      }
      const last = latest.get(person.id);
      const speaking = Boolean(last && now.getTime() - last.at < 10 * 60 * 1000);
      actor.bubble.textContent = last ? truncateText(last.text, 30) : translate(awake ? '在岗中' : '休息中');
      actor.bubble.classList.toggle('office-bubble-empty', !last);
      if (last?.created_at) actor.bubble.title = new Date(last.created_at).toLocaleString();
      else actor.bubble.removeAttribute('title');
      actor.node.classList.toggle('awake', awake);
      actor.node.classList.toggle('asleep', !awake);
      actor.node.classList.toggle('speaking', speaking && awake);
      actor.node.setAttribute('aria-label', `${person.name} · ${translate(status.label)}`);
      actor.node.title = person.kind === 'agent' ? presenceLabel(person) : person.name;
      const pos = awake ? slot : sofaSlot(sleeperIndex++, sleeperTotal);
      actor.node.style.left = pos.x + '%';
      actor.node.style.top = pos.y + '%';
      actor.node.style.setProperty('--s', pos.scale);
      actor.node.style.zIndex = awake ? (slot.row === 'back' ? 15 : 25) : 35;
      // Keep a tiny avatar chip for members without a signature persona.
      if (persona === 'generic' && avatar && !actor.chip) {
        const chip = avatar(person);
        chip.classList.add('office-chip');
        chip.setAttribute('aria-hidden', 'true');
        actor.node.append(chip);
        actor.chip = chip;
      }
    });

    for (const [id, actor] of actors) if (!seen.has(id)) { actor.node.remove(); actors.delete(id); }
    for (const [id, desk] of desks) if (!seen.has(id)) { desk.node.remove(); desks.delete(id); }
    let empty = scene.querySelector('.office-empty');
    if (!ordered.length && !empty) {
      empty = el('p', 'office-empty', translate('还没有成员，先去联系人页连接你的 Agent。'));
      scene.append(empty);
    } else if (ordered.length && empty) empty.remove();
    if (summary) {
      summary.textContent = translate('{0} {1} · 在岗 {2}/{3} · 点小人去群里 @ 他派活', period.icon, translate(period.label), awakeCount, ordered.length);
    }
  }

  return {
    render,
    start() {
      if (timer) return;
      timer = setInterval(() => { if (!document.hidden) onTick?.(); }, 30000);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
  };
}
