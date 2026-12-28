// Office view: a read-only visualization of existing principals, presence and
// thread last-messages. No extra backend data is fetched here.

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

export function createOffice({ scene, summary, avatar, presenceFor, presenceLabel, translate, onPick, onTick }) {
  let timer = null;
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function render({ principals = [], threads = [], messages = [], me = null, now = new Date() } = {}) {
    if (!scene) return;
    const period = officePeriod(now);
    scene.dataset.period = period.id;
    const members = principals.filter(person => person.active !== 0 && person.active !== false);
    const ordered = [...members].sort((a, b) => (b.id === me?.id) - (a.id === me?.id));
    const latest = latestMessageBySender(threads, messages);
    let awakeCount = 0;
    const desks = ordered.map(person => {
      const status = person.kind === 'agent' ? presenceFor(person) : { state: 'online', label: 'Online' };
      const awake = isAwake(person, status.state, me?.id);
      if (awake) awakeCount++;
      const desk = el('button', `office-desk ${awake ? 'awake' : 'asleep'} state-${status.state}`);
      desk.type = 'button';
      desk.dataset.principalId = person.id;
      desk.setAttribute('aria-label', `${person.name} · ${translate(status.label)}`);
      desk.title = person.kind === 'agent' ? presenceLabel(person) : person.name;

      const last = latest.get(person.id);
      if (last) {
        const bubble = el('span', 'office-bubble', truncateText(last.text));
        bubble.dataset.userContent = '';
        if (last.created_at) bubble.title = new Date(last.created_at).toLocaleString();
        desk.append(bubble);
      } else {
        desk.append(el('span', 'office-bubble office-bubble-empty', translate(awake ? '在岗中' : '休息中')));
      }

      const personNode = el('span', 'office-person');
      const avatarNode = avatar(person);
      avatarNode.classList.add('office-avatar');
      avatarNode.setAttribute('aria-hidden', 'true');
      personNode.append(avatarNode, el('span', 'office-body'));
      if (!awake) {
        const zzz = el('span', 'office-zzz');
        zzz.setAttribute('aria-hidden', 'true');
        zzz.append(el('i', '', 'Z'), el('i', '', 'z'), el('i', '', 'z'));
        personNode.append(zzz);
      }
      const monitor = el('span', 'office-monitor');
      monitor.setAttribute('aria-hidden', 'true');
      monitor.append(el('i', 'office-screen'), el('i', 'office-stand'));
      const table = el('span', 'office-table');
      table.setAttribute('aria-hidden', 'true');
      if (awake) table.append(el('i', 'office-keys'));
      const name = el('strong', 'office-name', person.id === me?.id ? person.name + translate('（我）') : person.name);
      name.dataset.userContent = '';
      const stateLabel = el('small', 'office-state', awake ? `● ${translate(status.label)}` : `💤 ${translate(status.label)}`);
      desk.append(personNode, monitor, table, name, stateLabel);
      desk.addEventListener('click', () => onPick(person));
      return desk;
    });
    scene.replaceChildren(...desks);
    if (!desks.length) scene.append(el('p', 'office-empty', translate('还没有成员，先去联系人页连接你的 Agent。')));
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
