{
/* ============================================================================
   INTERFACE: reads engine state and sends it commands. Holds no game rules.
   Look and layout follow RuneStone V1: skills | workspace | vault.
   ========================================================================== */
const E = Engine, $ = id => document.getElementById(id), KEY = 'runestone-v3.save', OWN = 'runestone-v3.owner';
const ME = Math.random().toString(36).slice(2), calm = matchMedia('(prefers-reduced-motion: reduce)');
const fmt = n => Math.floor(n).toLocaleString('en-US'), one = n => (Math.round(n * 10) / 10).toLocaleString('en-US');

/* ---- How each skill looks. Order in the sidebar follows content/skills.json. ---- */
const LOOK = {
  forestry: ['axe', '#7FB069', 'Choose a stand for steady logs, faster XP, or specialty materials. Perfect cuts speed up each log.'],
  quarrying: ['pickaxe', '#B08968', 'Break ore and coal from the rock. A better pickaxe needs fewer strikes.'],
  angling: ['fish', '#5FA8D3', 'Fish streams, lakes, and deep waters for catches across the realm.'],
  farming: ['leaf', '#8FD694', 'Harvest herbs from patches throughout the realm.'], beastcraft: ['paw', '#D9A566', 'Follow creature trails and collect hides.'], leyweaving: ['wisp', '#56CFE1', 'Draw essence from wisps along the ley lines.'],
  forging: ['hammer', '#C7D0D9', 'Smelt ore into bars, then hammer them into tools that speed up every other skill.'],
  artificing: ['gem', '#E9967A'], bowcraft: ['bow', '#D9A566'],
  provisioning: ['pot', '#E07A5F', 'Turn regional catches into meals for the road.'],
  apothecary: ['flask', '#6FCF97'], runecrafting: ['rune', '#9D8DF1'], homesteading: ['landmark', '#C9A27C'], aethertech: ['cog', '#F4D35E'],
  wayfaring: ['chevrons', '#8FD694'], shadowcraft: ['hood', '#939BAB'], bounty: ['target', '#B48EAD'], delving: ['lurker', '#B08968'],
  vanguard: ['sword', '#E5484D'], might: ['chevrons', '#F2994A'], bulwark: ['shield', '#5B8DEF'], vitality: ['heart', '#EB5757'], marksmanship: ['target', '#6FCF97'],
  arcana: ['sparkles', '#38BDF8'], devotion: ['altar', '#F5E6A8'], soulbinding: ['paw', '#56CFE1'], gravebinding: ['skull', '#B48EF7'],
  relicLore: ['landmark', '#D4AF37'], seafaring: ['banner', '#5FA8D3'], pyromancy: ['flame', '#F28C38'],
};
const PILLARS = { gathering: 'Gathering', artisan: 'Artisan', support: 'Support', combat: 'Combat', hybrid: 'Hybrid' };
const TOOL_ICON = { hatchet: 'axe', pickaxe: 'pickaxe', hammer: 'hammer', rod: 'rod', skillet: 'pot' };
const KIND = { log: ['log', 'materials'], ore: ['ore', 'materials'], bar: ['bar', 'materials'], fish: ['fish', 'materials'], herb: ['leaf', 'materials'], hide: ['paw', 'materials'], essence: ['wisp', 'materials'], material: ['gem', 'materials'], seed: ['leaf', 'materials'], memory: ['wisp', 'materials'], food: ['cooked', 'supplies'], potion: ['flask', 'supplies'], rune: ['rune', 'materials'], gear: ['shield', 'gear'], rare: ['gem', 'relics'], tool: ['', 'gear'] };
const VERB = { forestry: ['Start', 'Felling'], quarrying: ['Start', 'Mining'], angling: ['Start', 'Fishing'], farming: ['Start', 'Harvesting'], beastcraft: ['Start', 'Tracking'], leyweaving: ['Start', 'Weaving'], forging: ['Make', 'Forging'], provisioning: ['Cook', 'Cooking'] };
const verb = id => VERB[id] || ['Start', 'Training at'];
const BLURB = {
  artificing: 'Shape useful wards and lenses from gathered materials.', bowcraft: 'Carve and string bows from regional timber.',
  apothecary: 'Infuse herbs into preparations for the road.', runecrafting: 'Inscribe gathered essence into runes.',
  homesteading: 'Build fittings and furnishings from local supplies.', aethertech: 'Assemble devices from worked materials.',
  wayfaring: 'Train routes from quiet roads to the outer verge.', shadowcraft: 'Practice stealth and claim tokens from difficult heists.',
  bounty: 'Take on contracts across the realm.', delving: 'Explore ruins and bring back fragments.',
  vanguard: 'Drill and take on stronger challengers.', might: 'Build strength through increasingly difficult trials.',
  bulwark: 'Hold defensive positions across the realm.', marksmanship: 'Practice accuracy at ranges and in the field.',
  arcana: 'Shape stronger weaves in regional circles.', devotion: 'Keep vigils and gather blessings.',
  soulbinding: 'Form bonds with spirits and companions.', gravebinding: 'Listen to echoes and guide restless spirits.',
  relicLore: 'Survey ruins for lost relic shards.', seafaring: 'Chart routes from home waters to the far edge.',
  pyromancy: 'Tend pyres with timber from each region.'
};
const FRAME = ['slate', 'slate', 'verdigris', 'verdigris', 'bronze', 'bronze', 'cyan', 'cyan', 'gold', 'pinnacle'];

const svg = (id, color, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"${color ? ` style="color:${color}"` : ''} aria-hidden="true"><path d="${ICONS[id] || ICONS.rune}"/></svg>`;
// V1's emblem: a tinted glyph with a dark ink outline over a faint glow.
const emblem = (id, color) => `<svg class="em" viewBox="-7 -7 38 38" fill="none" stroke-linecap="round" stroke-linejoin="round" style="--t:${color}" aria-hidden="true"><path d="${ICONS[id] || ICONS.rune}" stroke="#07080B" stroke-width="4.6"/><path d="${ICONS[id] || ICONS.rune}" stroke="${color}" stroke-width="1.9" fill="${color}" fill-opacity=".16"/></svg>`;
const itemIcon = it => it.tool ? TOOL_ICON[it.tool.slot] : it.id === 'tide_pearl' ? 'pearl' : (KIND[it.kind] || KIND.material)[0];
const nodeIcon = n => n.group === 'Trees' ? 'tree' : itemIcon(E.ITEMS[n.outputs[0][0]]);
const nodeTint = n => E.ITEMS[n.outputs[0][0]].color;
const artisan = id => E.SKILLS[id].pillar === 'artisan';

let S, last, carry = 0, speed = 1, paused = false, armed = 0;
const ui = { skill: 'forestry', group: {}, spots: {}, rightCollapsed: false, qty: null, tab: 'vault', filter: 'all', find: '', pick: null, drawer: '', mob: 'stage' };

/* ---- A region is rewritten only when its markup changes, so clicks and focus survive ticks ---- */
const memo = {};
function put(id, html) {
  if (memo[id] === html) return; memo[id] = html;
  const f = document.activeElement, box = $(id), k = f && box.contains(f) && f.dataset.k;
  box.innerHTML = html; if (k) { const e = box.querySelector(`[data-k="${k}"]`); if (e) e.focus({ preventScroll: true }); }
}
const set = (e, v) => { if (e && e.textContent !== v) e.textContent = v; };

/* ---- Rates ---- */
const perSec = () => E.ratePerTick(S) / 1000 * 1000 / E.TICK_MS;
function rates(n) {
  const need = E.actionsRequired(S, n), made = n.outputs[0][1], keep = n.burn ? 1 - E.burnChance(S, n) : 1;
  const perfect = E.perfectChance(S, n), workPerSec = perSec() * (1 + perfect), perHour = 3600 * workPerSec / need;
  const bonusLogs = (n.bonusDrops || []).filter(d => d.item === n.outputs[0][0]).reduce((a, d) => a + 1 / d.oneIn, 0);
  return { need, items: perHour * (made + bonusLogs) * keep,
    xp: perHour * n.xpPerCompletion * keep + 3600 * perSec() * n.xpPerAction * (1 + perfect / 2), secs: need / workPerSec };
}
const span = s => { if (!Number.isFinite(s)) return ''; const m = Math.ceil(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? `${d}d ${h % 24}h` : h ? `${h}h ${m % 60}m` : `${m}m`; };

/* ---- Top bar ---- */
function top() {
  const total = Object.keys(E.SKILLS).reduce((a, id) => a + E.level(S, id), 0);
  const rightOpen = matchMedia('(min-width: 1024px)').matches ? !ui.rightCollapsed : ui.drawer === 'right' || ui.mob === 'right';
  put('r-top', `<button class="chip nav-t" data-k="dl" data-act="drawer" data-id="side"><b>Skills</b></button><div class="chip lvl"><span>Total level</span><b>${total}</b></div><button class="chip nav-r vault-toggle" data-k="dr" data-act="rightpanel" aria-controls="right" aria-expanded="${rightOpen}">${svg('vault')}<b>${rightOpen ? 'Hide Vault' : 'Show Vault'}</b></button>`);
  const n = S.act && E.NODES[S.act.node];
  put('r-banner', n ? `<button class="ban" data-k="ban" data-act="skill" data-id="${n.skill}">${svg(nodeIcon(n), nodeTint(n))}<div><b>${verb(n.skill)[1]} ${n.name}</b><small>${fmt(rates(n).xp)} XP/hr${S.act.left ? ` · ${S.act.left} left` : ''}</small><div class="bar thin"><i id="p-top"></i></div></div></button>`
    : `<div class="ban idle">${svg('clock')}<div><b>Idle</b><small>Pick a task. It keeps running while you are away, up to 24 hours.</small></div></div>`);
}

/* ---- Skills ---- */
function side() {
  const busy = S.act && E.NODES[S.act.node].skill, all = Object.values(E.ROSTER);
  put('r-side', `<div class="side-skills">${Object.entries(PILLARS).map(([p, name]) => `<section><h2>${name}</h2>${all.filter(k => k.pillar === p).map(k => {
    const [ic, c] = LOOK[k.id] || ['rune', '#939BAB'];
    if (k.status !== 'live') return `<div class="sk soon" title="${k.name}: planned"><span class="sr-only">Planned:</span><span class="sk-ic">${svg(ic)}</span><span class="nm">${k.name}</span>${svg('lock', '', 'later')}</div>`;
    return `<button class="sk ${k.id === ui.skill ? 'on' : ''}" data-k="${k.id}" data-act="skill" data-id="${k.id}"${k.id === ui.skill ? ' aria-current="page"' : ''}><span class="sk-ic">${emblem(ic, c)}</span><span class="nm">${k.name}</span>${busy === k.id ? '<i class="pulse" title="Training now"></i>' : '<i></i>'}<span class="lv" data-lv="${k.id}"></span><span class="xp"><i data-xp="${k.id}" style="background:${c}"></i></span></button>`;
  }).join('')}</section>`).join('')}</div>`);
  for (const id in E.SKILLS) { const p = progress(id); set(document.querySelector(`[data-lv=${id}]`), String(p.lv)); document.querySelector(`[data-xp=${id}]`).style.width = p.pct + '%'; }
}
function progress(id) {
  const xp = S.xp[id] / 1000, lv = E.level(S, id), a = E.XP_TABLE[lv], b = E.XP_TABLE[lv + 1];
  return { xp, lv, next: b, into: xp - a, size: b - a, pct: b ? (xp - a) / (b - a) * 100 : 100 };
}

/* ---- Workspace ---- */
const nodesOf = id => Object.values(E.NODES).filter(n => n.skill === id).sort((a, b) => a.levelReq - b.levelReq);
const groupsOf = id => [...new Set(nodesOf(id).map(n => n.group))];
const groupNow = () => {
  const selected = ui.group[ui.skill];
  if (selected && (ui.skill !== 'forestry' || nodesOf(ui.skill).some(n => n.group === selected && E.canWork(S, n)))) return selected;
  return groupsOf(ui.skill)[0];
};
// The task used to show what a tool is worth: the one running, else the skill's starter.
const sample = id => S.act && E.NODES[S.act.node].skill === id ? E.NODES[S.act.node] : nodesOf(id)[0];

function head() {
  const id = ui.skill, [ic, c, desc] = LOOK[id], p = progress(id), n = S.act && E.NODES[S.act.node], mine = n && n.skill === id, r = mine && rates(n).xp / 3600;
  put('r-head', `<div class="hd" style="--c:${c}"><div class="hd-ic">${emblem(ic, c)}</div><div class="hd-t"><h1>${E.SKILLS[id].name}</h1><p>${desc || BLURB[id]}</p></div><div class="hd-lv"><div class="num ${p.lv >= 99 ? 'gold' : ''}"><span>${p.lv}</span> <small>/ ${E.MAX_LEVEL}</small></div><div class="bar xpbar"><i id="h-bar"></i></div><div class="sub" id="h-xp"></div><div class="eta" id="h-eta"></div></div></div>`);
  $('h-bar').style.width = p.pct + '%';
  set($('h-xp'), p.next ? `${fmt(p.into)} / ${fmt(p.size)} XP · ${fmt(Math.ceil(p.size - p.into))} to go` : `${fmt(p.xp)} XP · level cap reached`);
  const eta = mine && p.next ? `<span>Next level in <b>${span((p.size - p.into) / r)}</b></span>${p.lv < 99 ? `<span><b>${span((E.XP_TABLE[99] - p.xp) / r)}</b> to 99</span>` : ''}` : '';
  put('h-eta', eta);
}
function tabs() {
  const g = groupsOf(ui.skill);
  put('r-tabs', g.length > 1 ? `<div class="tabs">${g.map(x => { const nodes = nodesOf(ui.skill).filter(n => n.group === x), unlocked = nodes.filter(n => E.canWork(S, n)).length, req = Math.min(...nodes.map(n => n.levelReq)), locked = ui.skill === 'forestry' && !unlocked; return `<button class="${x === groupNow() ? 'on' : ''}" data-k="g-${x}" data-act="group" data-id="${x}" aria-pressed="${x === groupNow()}" ${locked ? `disabled title="Unlocks at Forestry ${req}"` : ''}>${x} <small>${locked ? `Lv ${req}` : `${unlocked}/${nodes.length}`}</small></button>`; }).join('')}</div>` : '');
  put('r-qty', artisan(ui.skill) ? `<div class="vtabs" role="group" aria-label="How many to make">${[[1, '1'], [10, '10'], [null, 'All']].map(([q, l]) => `<button class="${q === ui.qty ? 'on' : ''}" data-k="q${q}" data-act="qty" data-id="${q}" aria-pressed="${q === ui.qty}">${ui.skill === 'provisioning' ? `${l} ${q === 1 ? 'batch' : 'batches'}` : `Make ${l.toLowerCase()}`}</button>`).join('')}</div>` : '');
}
function live() {
  const n = S.act && E.NODES[S.act.node];
  if (!n) return put('r-live', '');
  const need = E.actionsRequired(S, n), unit = n.skill === 'forestry' ? 'progress' : 'actions', out = E.ITEMS[n.outputs[0][0]];
  put('r-live', `<div class="meter work" style="--c:${nodeTint(n)}"><div class="work-heading">${svg(nodeIcon(n), nodeTint(n))}<div><b>${verb(n.skill)[1]} ${n.name}</b><small>${n.place ? `${n.place} · ` : ''}${fmt(rates(n).xp)} XP/hr</small></div></div><div class="work-controls"><div class="work-progress"><div class="w-h"><span>Next ${out.name}</span><span class="w-n"><b id="w-n">0</b> / ${need} ${unit}</span></div><div class="bar big act-bar" id="w-bar" role="progressbar" aria-label="${unit} toward the next ${out.name}" aria-valuemin="0" aria-valuemax="${need}" aria-valuenow="0"><i id="w-fill"></i>${need <= 80 ? `<u style="--n:${need}"></u>` : ''}</div></div><button class="btn stop" data-k="stop" data-act="stop">${svg('stop')}Stop</button></div></div>`);
}
function forestCard(n) {
  const locked = !E.canWork(S, n), running = S.act && S.act.node === n.id, r = rates(n);
  const expanded = ui.spots[n.id] ?? !!running, detailsId = `details-${n.id}`;
  const profile = { steady: 'Steady logs', xp: 'Faster XP', materials: 'Specialty materials' }[n.profile];
  const drops = [
    ...n.outputs.map(([id, quantity]) => ({ id, quantity, chance: 'Always' })),
    ...(n.bonusDrops || []).map(d => ({ id: d.item, quantity: 1, chance: `1 in ${d.oneIn}`, extraLog: d.item === n.outputs[0][0] })),
    ...n.rareDrops.map(d => ({ id: d.item, quantity: 1, chance: `1 in ${d.oneIn}` })),
  ];
  return `<article class="act forest-act ${running ? 'on' : ''} ${locked ? 'locked' : ''}">
    <div class="forest-row"><button class="forest-toggle" data-k="spot-${n.id}" data-act="spot" data-id="${n.id}" aria-expanded="${expanded}" aria-controls="${detailsId}">
      <span class="act-ic">${svg('tree', locked ? '#5B6068' : nodeTint(n))}</span><span class="forest-identity"><span class="act-n">${n.name}<span class="lvl">Lv ${n.levelReq}</span></span><span class="forest-place">${n.place} · ${profile}</span></span>
      <span class="forest-expand">${svg('chevron')}<span>${expanded ? 'Hide details' : 'Show drops'}</span></span></button>
      <div class="forest-quick">${locked ? `Unlocks at level ${n.levelReq}` : `<b>${fmt(r.xp)}</b> XP/hr <span>·</span> <b>${fmt(r.items)}</b> logs/hr`}</div>
      <div class="forest-action">${locked ? `<span class="forest-locked">${svg('lock')}Level ${n.levelReq}</span>` : running ? `<span class="tag gold running">${svg('clock')}Running</span>` : `<button class="btn gold" data-k="${n.id}" data-act="start" data-id="${n.id}">Start</button>`}</div>
    </div><div class="forest-details" id="${detailsId}" ${expanded ? '' : 'hidden'}><div class="forest-stats"><div class="forest-label">Training</div>${locked ? `<p>Unlocks at Forestry level <b>${n.levelReq}</b></p>` : `
      <p>~${one(r.secs)}s per log · ${r.need} progress</p><p>${Math.round(E.perfectChance(S, n) * 100)}% perfect cut chance</p>`}</div>
      <table class="forest-drops"><caption>Drops per completed log</caption><thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Chance</th></tr></thead>
        <tbody>${drops.map(d => { const it = E.ITEMS[d.id]; return `<tr><td>${svg(itemIcon(it), it.color)}<span>${d.extraLog ? 'Extra ' : ''}${it.name}</span></td><td>${d.quantity}</td><td>${d.chance}</td></tr>`; }).join('')}</tbody></table></div>
  </article>`;
}
function body() {
  if (ui.skill === 'forestry') {
    put('r-body', `<div class="grid forestry-grid">${nodesOf('forestry').filter(n => n.group === groupNow()).map(forestCard).join('')}</div>`);
    return;
  }
  put('r-body', `<div class="grid">${nodesOf(ui.skill).filter(n => n.group === groupNow()).map(n => {
    const lock = !E.canWork(S, n), on = S.act && S.act.node === n.id, can = E.hasInputs(S, n), out = E.ITEMS[n.outputs[0][0]], r = rates(n);
    const row = lock ? `<div class="act-s">Unlocks at ${E.SKILLS[n.skill].name} ${n.levelReq}${n.place ? ` · ${n.place}` : ''}</div>`
      : `<div class="act-s"><b class="cy">${fmt(r.xp)}</b> XP/hr · <b>${fmt(r.items)}</b> items/hr</div><div class="act-s"><b>${r.need}</b> ${n.skill === 'forestry' ? 'progress' : 'actions'}${r.need < n.baseActionsRequired ? ` <s class="dim">${n.baseActionsRequired}</s>` : ''} · ~${one(r.secs)} s · ${one(n.xpPerCompletion + r.need * n.xpPerAction)} XP ${n.burn ? 'a batch' : 'each'}</div>${n.burn ? `<div class="act-s">Heals ${out.heals} each · ${Math.round(E.burnChance(S, n) * 100)}% burn</div>` : n.place ? `<div class="act-s dim">${n.place}${n.profile ? ` · ${n.profile === 'steady' ? 'Steady logs' : n.profile === 'xp' ? 'Faster XP' : 'Specialty materials'}` : ''}</div>` : ''}<div class="ios">${n.inputs.map(([id, q]) => `<span class="io" data-need="${id}" data-q="${q}">${svg(itemIcon(E.ITEMS[id]), E.ITEMS[id].color)}${E.ITEMS[id].name}<em></em></span>`).join('')}${n.inputs.length ? '<span class="arr">→</span>' : ''}<span class="io">${svg(itemIcon(out), out.color)}${n.outputs[0][1] > 1 ? n.outputs[0][1] + ' ' : ''}${out.name}</span></div>${n.bonusDrops ? `<div class="act-s">Possible extras: ${n.bonusDrops.map(d => `${E.ITEMS[d.item].name} (1 in ${d.oneIn})`).join(', ')} · Bird's nest (1 in 256)</div>` : ''}`;
    return `<div class="act ${on ? 'on' : ''} ${lock ? 'locked' : ''}"><div class="act-ic">${svg(nodeIcon(n), lock ? '#5B6068' : nodeTint(n))}</div><div class="act-m"><div class="act-n">${n.name}<span class="lvl">Lv ${n.levelReq}</span></div>${row}</div>${lock ? `<span class="lockic">${svg('lock')}</span>` : on ? `<span class="tag gold running">${svg('clock')}Running</span>` : `<button class="btn gold" data-k="${n.id}" data-act="start" data-id="${n.id}" ${can ? '' : 'disabled'}>${verb(n.skill)[0]}</button>`}</div>`;
  }).join('')}</div>`);
  for (const e of document.querySelectorAll('[data-need]')) { const have = S.bank[e.dataset.need] || 0; set(e.lastChild, `${fmt(have)}/${e.dataset.q}`); e.classList.toggle('short', have < +e.dataset.q); }
}
function notice() {
  const fresh = !Object.values(S.xp).some(x => x >= E.XP_TABLE[10] * 1000);
  put('r-notice', paused ? `<div class="meter">${svg('info')}<div><b>Paused</b><small>RuneStone is open in another tab.</small></div><button class="btn gold" data-act="takeover">Play here</button></div>`
    : fresh ? `<div class="meter">${svg('info')}<div><b>New game</b><small>An Iron hatchet needs level 10 in Forestry, Quarrying and Forging. To test it now, skip ahead.</small></div><button class="btn" data-k="skip" data-act="skip">Skip to level 10</button></div>` : '');
}

/* ---- Vault, equipment, save ---- */
const tile = (it, n) => `<span class="tile has-pic fr-${FRAME[it.tier - 1]}" style="--tint:${it.color}">${emblem(itemIcon(it), it.color)}${n ? `<b data-c="${it.id}"></b>` : ''}</span>`;
function right() {
  put('r-rtabs', [['vault', 'vault', 'Vault'], ['gear', 'user', 'Equipment'], ['save', 'save', 'Save']].map(([id, ic, l]) => `<button class="${ui.tab === id ? 'on' : ''}" data-k="t-${id}" data-act="rtab" data-id="${id}" aria-pressed="${ui.tab === id}">${svg(ic)}${l}</button>`).join('') + `<button class="right-hide" data-k="hide-right" data-act="rightpanel" aria-label="Close right panel" title="Close right panel">${svg('x')}</button>`);
  $('search-wrap').hidden = ui.tab !== 'vault';
  const order = Object.keys(E.ITEMS), held = order.filter(id => S.bank[id]).map(id => E.ITEMS[id]);
  if (ui.tab === 'vault') {
    const q = ui.find.trim().toLowerCase(), show = held.filter(it => (ui.filter === 'all' || KIND[it.kind][1] === ui.filter) && it.name.toLowerCase().includes(q));
    put('r-right', `<div class="vtabs" role="group" aria-label="Vault filter">${['all', 'materials', 'gear', 'supplies', 'relics'].map(f => `<button class="${f === ui.filter ? 'on' : ''}" data-k="f-${f}" data-act="filter" data-id="${f}" aria-pressed="${f === ui.filter}">${f[0].toUpperCase() + f.slice(1)}</button>`).join('')}</div><div class="vgrid">${show.map(it => `<button class="vt ${ui.pick === it.id ? 'on' : ''}" data-k="v-${it.id}" data-act="pick" data-id="${it.id}" aria-label="${it.name}" title="${it.name}">${tile(it, true)}<span class="vt-n">${it.name}</span></button>`).join('') || `<p class="empty dim">${held.length ? 'Nothing matches.' : 'Empty. Start a task and what you gather lands here.'}</p>`}</div>${held.length ? `<div class="vfoot">${held.length} ${held.length === 1 ? 'stack' : 'stacks'}</div>` : ''}`);
  } else if (ui.tab === 'gear') {
    put('r-right', `<h4>Toolbelt</h4>${Object.entries(E.SLOTS).map(([slot, skill]) => { const it = E.ITEMS[S.equip[slot]], n = sample(skill); return `<div class="belt-row">${tile(it)}<div><b>${it.name}</b><small>${n.name}: ${E.actionsRequired(S, n)} actions${it.tool.actionMult < 1000 ? ` · ${(1000 - it.tool.actionMult) / 10}% fewer` : ''}</small></div></div>`; }).join('')}<p class="vfoot">Pick a tool in the Vault to equip it.</p>`);
  } else {
    put('r-right', `<h4>Game speed, for testing</h4><div class="vtabs">${[1, 10, 100].map(x => `<button class="${speed === x ? 'on' : ''}" data-k="s${x}" data-act="speed" data-id="${x}" aria-pressed="${speed === x}">${x}×</button>`).join('')}</div><h4>Pretend the game was closed</h4><div class="rowb">${[1, 8, 30].map(h => `<button class="btn" data-k="h${h}" data-act="away" data-id="${h}">${h} ${h === 1 ? 'hour' : 'hours'}</button>`).join('')}</div><h4>Save</h4><div class="rowb"><button class="btn" data-k="skip2" data-act="skip">Skip to level 10</button><button class="btn bad" data-k="erase" data-act="erase">${armed ? 'Press again to erase' : 'Erase save'}</button></div><p class="vfoot">Your game saves by itself, in this browser only.</p>`);
  }
  for (const e of document.querySelectorAll('[data-c]')) { const v = S.bank[e.dataset.c] || 0; set(e, v >= 1e6 ? one(v / 1e6) + 'M' : v >= 1e5 ? Math.floor(v / 1e3) + 'K' : fmt(v)); }
  const it = ui.tab === 'vault' && ui.pick && S.bank[ui.pick] ? E.ITEMS[ui.pick] : null;
  put('r-detail', it ? `<div class="detail"><div class="d-h">${tile(it)}<div><b>${it.name}</b><small>Tier ${it.tier}</small></div><button class="mini" data-act="pick" data-id="" aria-label="Close">${svg('x')}</button></div>${detail(it)}</div>` : '');
}
function detail(it) {
  if (it.tool) {
    const n = sample(it.tool.skill), a = E.actionsRequired(S, n), b = E.actionsRequired(S, n, it.id), ok = E.level(S, it.tool.skill) >= it.tool.levelReq;
    return `<p>${n.name}: ${a} to <b class="${b < a ? 'ok' : b > a ? 'neg' : ''}">${b}</b> actions.</p><div class="d-a"><button class="btn gold" data-act="equip" data-id="${it.id}" ${ok ? '' : 'disabled'}>${ok ? 'Equip' : `Needs ${E.SKILLS[it.tool.skill].name} ${it.tool.levelReq}`}</button></div>`;
  }
  const uses = [...new Set(Object.values(E.NODES).filter(n => n.inputs.some(([id]) => id === it.id)).map(n => n.name))];
  return `${it.heals ? `<p>Heals ${it.heals}.</p>` : ''}${uses.length ? `<p>Used for ${uses.slice(0, 6).join(', ')}${uses.length > 6 ? ` and ${uses.length - 6} more` : ''}.</p>` : it.heals ? '' : '<p>A training reward. More uses can be added as skills grow.</p>'}`;
}
function talents() {
  const id = ui.skill, t = E.TALENTS[id], lv = E.level(S, id), a = E.abilityState(S, id);
  const perkText = t.perkEffect === 'yield' ? '5% chance of one extra primary item per completion' : '5% more completion XP';
  const abilityText = t.abilityEffect === 'yield' ? 'One extra primary item for each of the next 3 completions'
    : t.abilityEffect === 'conserve' ? 'Use no recipe materials for the next 3 completions' : '25% more completion XP for the next 3 completions';
  const active = S.act && E.NODES[S.act.node].skill === id;
  const label = lv < t.abilityLevel ? `Unlocks at level ${t.abilityLevel}` : a.charges ? `${a.charges} charges left`
    : a.cooldown ? `${a.cooldown} completions to recharge` : active ? 'Activate' : 'Start a task first';
  put('r-talents', `<section class="talents" aria-label="${E.SKILLS[id].name} perks and abilities"><div><small>PERK · LEVEL ${t.perkLevel}</small><b>${t.perk}</b><span>${perkText}</span><em>${lv >= t.perkLevel ? 'Active' : `Unlocks at level ${t.perkLevel}`}</em></div><div><small>ABILITY · LEVEL ${t.abilityLevel}</small><b>${t.ability}</b><span>${abilityText}</span><button class="btn ${lv >= t.abilityLevel && !a.charges && !a.cooldown && active ? 'gold' : ''}" data-k="ability-${id}" data-act="ability" data-id="${id}" ${lv < t.abilityLevel || a.charges || a.cooldown || !active ? 'disabled' : ''}>${label}</button></div></section>`);
}
function mob() { put('r-mob', [['side', 'book', 'Skills'], ['stage', 'd20', 'Active'], ['right', 'vault', 'Vault']].map(([id, ic, l]) => `<button class="${ui.mob === id ? 'on' : ''}" data-k="m-${id}" data-act="mob" data-id="${id}" aria-pressed="${ui.mob === id}">${svg(ic)}${l}</button>`).join('')); }

function draw() {
  document.body.dataset.mob = ui.mob; document.body.dataset.drawer = ui.drawer; document.body.dataset.right = ui.rightCollapsed ? 'collapsed' : 'open';
  top(); side(); notice(); head(); tabs(); live(); talents(); body(); right(); mob();
}
function bars() {                             // every frame: glide between ticks
  if (!S.act) return;
  const need = E.actionsRequired(S, E.NODES[S.act.node]), p = S.act.p / 1000, glide = calm.matches || paused ? 0 : carry / E.TICK_MS * E.ratePerTick(S) / 1000, pct = Math.min(100, (p + glide) / need * 100) + '%';
  for (const id of ['p-top', 'w-fill']) if ($(id)) $(id).style.width = pct;
  if ($('w-n')) { const v = String(Math.min(need, Math.floor(p))); if ($('w-n').textContent !== v) { set($('w-n'), v); $('w-bar').setAttribute('aria-valuenow', v); } }
}
function toast(cls, msg, ic) {
  const t = document.createElement('div'); t.className = 'toast ' + cls; t.innerHTML = ic ? svg(ic) : ''; t.append(Object.assign(document.createElement('span'), { textContent: msg }));
  $('toasts').append(t); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => t.remove(), 4200);
}
function away(title, html) { $('modal').hidden = false; $('modal').innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="m-t"><div class="wb-h">${CREST}<h2 id="m-t">${title}</h2></div>${html}<div class="m-a"><button class="btn gold" data-act="close">Keep playing</button></div></div>`; $('modal').querySelector('button').focus(); }

/* ---- Saving ---- */
const pack = () => ({ ...S, lastSeen: last - Math.round(carry) });
function save() { if (paused) return; try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch { /* private mode: play on without saves */ } }
function read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }

/* ---- Clock: one pump for live play, slowed-down tabs and sleep ---- */
function react(r) {
  for (const l of r.levels) { const n = nodesOf(l.skill).filter(n => n.levelReq > l.from && n.levelReq <= l.to); toast('gold', `${E.SKILLS[l.skill].name} level ${l.to}${n.length ? `. Unlocked ${n.slice(0, 3).map(x => x.name).join(', ')}${n.length > 3 ? ' and more' : ''}` : ''}`, LOOK[l.skill][0]); }
  for (const id of new Set(r.rares)) toast('cyan', `Rare find: ${E.ITEMS[id].name}`, 'gem');
  if (r.stopped === 'materials') toast('warnc', 'Out of materials. Pick another task.', 'info');
  if (r.stopped === 'done') toast('cyan', `Finished: ${Object.keys(r.gained).map(id => E.ITEMS[id].name).join(', ')}`, 'clock');
}
function catchUp(gap) {
  const o = E.offlineTicks(0, gap), n = S.act && E.NODES[S.act.node]; carry = o.carryMs; if (!n || !o.ticks) return;
  const r = E.advance(S, o.ticks); if (gap < 60000) return react(r);
  const row = (it, v, cls) => `<div class="wrow ${cls}">${svg(itemIcon(it), it.color)}<span>${it.name}</span><b>${v}</b></div>`;
  away('While you were away', `<p>${verb(n.skill)[1]} ${n.name} for <b>${span(Math.min(r.ticks, E.OFFLINE_CAP_TICKS))}</b>${o.capped ? '. Only the first 24 hours count' : r.stopped === 'materials' ? ', until you ran out of materials' : ''}.</p><div class="wb-g"><div><h4>Experience</h4>${Object.entries(r.xp).map(([k, v]) => `<div class="wrow">${svg(LOOK[k][0], LOOK[k][1])}<span>${E.SKILLS[k].name}</span>${r.levels.length ? `<em class="lvup">${r.levels[0].from} → ${r.levels[r.levels.length - 1].to}</em>` : ''}<b>${fmt(v / 1000)} XP</b></div>`).join('')}</div><div><h4>Items</h4>${Object.entries(r.gained).map(([k, v]) => row(E.ITEMS[k], '+' + fmt(v), '')).join('')}${r.burnt ? `<div class="wrow used"><span>Burnt</span><b>${fmt(r.burnt)}</b></div>` : ''}${Object.entries(r.spent).map(([k, v]) => row(E.ITEMS[k], '−' + fmt(v), 'used')).join('')}</div></div>`);
}
function pump() {
  if (paused) return; const now = Date.now(), dt = Math.max(0, now - last); last = now;
  if (dt > 120000) { catchUp(dt + carry); save(); draw(); return; }
  carry += dt * speed; const t = Math.floor(carry / E.TICK_MS);
  if (t) { carry -= t * E.TICK_MS; if (S.act) { react(E.advance(S, t)); draw(); } }
}
function frame() { pump(); bars(); requestAnimationFrame(frame); }

/* ---- Input: every control carries data-act and data-id ---- */
const ACT = {
  skill: id => { ui.skill = id; ui.drawer = ''; ui.mob = 'stage'; $('stage').scrollTop = 0; },
  group: id => { ui.group[ui.skill] = id; }, qty: id => { ui.qty = id === 'null' ? null : +id; },
  drawer: id => { ui.drawer = ui.drawer === id ? '' : id; }, mob: id => { ui.mob = id; },
  rightpanel: () => { if (matchMedia('(min-width: 1024px)').matches) ui.rightCollapsed = !ui.rightCollapsed; else if (matchMedia('(max-width: 767px)').matches) ui.mob = ui.mob === 'right' ? 'stage' : 'right'; else ui.drawer = ui.drawer === 'right' ? '' : 'right'; },
  spot: id => { ui.spots[id] = !(ui.spots[id] ?? (S.act && S.act.node === id)); },
  rtab: id => { ui.tab = id; }, filter: id => { ui.filter = id; }, pick: id => { ui.pick = ui.pick === id ? null : id || null; },
  start: id => { const err = E.start(S, id, artisan(E.NODES[id].skill) ? ui.qty : null); if (err) toast('bad', err); else carry = 0; },
  ability: id => { const err = E.useAbility(S, id); if (err) toast('bad', err); else toast('gold', `${E.TALENTS[id].ability} is active for three completions.`, LOOK[id][0]); },
  stop: () => E.stop(S), speed: id => { speed = +id; }, away: id => catchUp(+id * 3600000), close: () => { $('modal').hidden = true; },
  equip: id => { const it = E.ITEMS[id], n = sample(it.tool.skill), a = E.actionsRequired(S, n), err = E.equip(S, id); if (err) return toast('bad', err); ui.pick = null; toast('gold', `${it.name} equipped. ${n.name}: ${a} to ${E.actionsRequired(S, n)} actions.`, TOOL_ICON[it.tool.slot]); },
  skip: () => { for (const k in S.xp) S.xp[k] = Math.max(S.xp[k], E.XP_TABLE[10] * 1000); for (const [id, q] of [['iron_bar', 3], ['iron_ore', 6], ['oak_log', 4]]) S.bank[id] = Math.max(S.bank[id] || 0, q); ui.skill = 'forging'; ui.group.forging = 'Hatchets'; ui.qty = 1; ui.mob = 'stage'; ui.drawer = ''; toast('gold', 'Level 10 reached. Make the Iron hatchet, then equip it.', 'hammer'); },
  erase: () => { if (!armed) { armed = setTimeout(() => { armed = 0; draw(); }, 4000); return; } clearTimeout(armed); armed = 0; S = E.newState(Math.random() * 2 ** 32); ui.skill = 'forestry'; ui.qty = null; ui.pick = null; ui.mob = 'stage'; ui.drawer = ''; carry = 0; E.start(S, 'tree_ash'); },
  takeover: () => { claim(); paused = false; boot(null); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; ACT[b.dataset.act](b.dataset.id); draw(); bars(); save(); });
$('search').addEventListener('input', e => { ui.find = e.target.value; right(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { $('modal').hidden = true; ui.drawer = ''; draw(); } });
addEventListener('resize', () => { if (S) draw(); });

/* ---- One active tab at a time, so two tabs cannot overwrite each other ---- */
const claim = () => { try { localStorage.setItem(OWN, ME); } catch {} };
addEventListener('storage', e => { if (e.key === OWN && e.newValue && e.newValue !== ME) { paused = true; draw(); } });

function boot(hot) {
  const raw = (hot && hot.save) || read(), now = Date.now(); last = now; carry = 0; S = E.load(raw, Math.random() * 2 ** 32);
  if (!raw) E.start(S, 'tree_ash');
  else { if (S.act) ui.skill = E.NODES[S.act.node].skill; if (Number.isFinite(raw.lastSeen)) catchUp(Math.max(0, now - raw.lastSeen)); }
  draw(); bars(); save();
}
$('crest').innerHTML = CREST;
const go = d => { claim(); boot(d); requestAnimationFrame(frame); setInterval(pump, 1000); setInterval(save, 10000); };
for (const ev of ['pagehide', 'visibilitychange']) addEventListener(ev, () => { if (S) { pump(); save(); } });
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ save: pack() }));
if (hot && hot.ready) hot.ready(go); else go((hot && hot.data) || {});
}
