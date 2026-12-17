// Run: npm test
const assert = require('assert'), E = require('../src/engine.js')({ tiers: require('../content/tiers.json'), skills: require('../content/skills.json'), gathering: require('../content/gathering.json'), locations: require('../content/locations.json'), forestry: require('../content/forestry.json'), methods: require('../content/methods.json'), talents: require('../content/talents.json') });
const clone = o => JSON.parse(JSON.stringify(o));
const ok = (name, fn) => { fn(); console.log('ok  ' + name); };

ok('XP curve: 92 is half of 99, runs to 120', () => {
  assert.equal(E.XP_TABLE[2], 83); assert.equal(E.XP_TABLE[99], 13034431); assert.equal(E.XP_TABLE[120], 104273167);
  assert(Math.abs(E.XP_TABLE[92] / E.XP_TABLE[99] - 0.5) < 0.001);
  for (let l = 1; l <= 120; l++) { assert.equal(E.levelForXp(E.XP_TABLE[l] * 1000), l); if (l > 1) assert.equal(E.levelForXp(E.XP_TABLE[l] * 1000 - 1), l - 1); }
});
ok('all 29 skills have playable methods, rewards, perks and abilities', () => {
  assert.equal(Object.keys(E.ROSTER).length, 29);
  assert.equal(Object.keys(E.SKILLS).length, 29);
  assert.equal(Object.keys(E.TALENTS).length, 29);
  assert.deepEqual(Object.values(E.SKILLS).filter(s => s.pillar === 'gathering').map(s => s.id), ['forestry', 'quarrying', 'angling', 'farming', 'beastcraft', 'leyweaving']);
  for (const id in E.SKILLS) {
    const methods = Object.values(E.NODES).filter(n => n.skill === id);
    assert(methods.length >= 5, id);
    assert(methods.some(n => n.levelReq === 1), id);
    assert(methods.every(n => E.ITEMS[n.outputs[0][0]]), id);
    assert(E.TALENTS[id].perk && E.TALENTS[id].ability, id);
  }
});
ok('new skill recipes draw from gathering and yield items', () => {
  for (const id of Object.keys(E.SKILLS).filter(id => !['forestry', 'quarrying', 'angling', 'farming', 'beastcraft', 'leyweaving', 'forging'].includes(id))) {
    const n = Object.values(E.NODES).find(n => n.skill === id);
    const s = E.newState(13);
    for (const [item, q] of n.inputs) s.bank[item] = q;
    assert.equal(E.start(s, n.id, 1), null, id);
    const r = E.advance(s, n.baseActionsRequired);
    assert.equal(r.completions, 1, id);
    assert.equal(s.bank[n.outputs[0][0]], 1, id);
    assert(s.xp[id] > 0, id);
    assert.equal(s.act, null);
  }
});
ok('talents unlock at level gates and abilities survive saves and offline splits', () => {
  for (const [skill, t] of Object.entries(E.TALENTS)) {
    const n = Object.values(E.NODES).find(n => n.skill === skill && n.levelReq === 1);
    const a = E.newState(19);
    for (const [item] of n.inputs) a.bank[item] = 40;
    assert.equal(E.start(a, n.id), null);
    assert(E.useAbility(a, skill));
    a.xp[skill] = E.XP_TABLE[t.abilityLevel] * 1000;
    assert.equal(E.useAbility(a, skill), null, skill);
    assert.equal(E.abilityState(a, skill).charges, 3);
    const b = E.load(clone(a), 1);
    E.advance(a, n.baseActionsRequired * 20);
    for (let i = 0; i < 20; i++) E.advance(b, n.baseActionsRequired);
    assert.deepEqual(a, b, skill);
    assert.equal(E.abilityState(a, skill).cooldown, 0, skill);
  }
});
ok('new gathering lines unlock, produce resources, and survive save loading', () => {
  const s = E.newState(8);
  for (const skill of ['angling', 'farming', 'beastcraft', 'leyweaving']) {
    const nodes = Object.values(E.NODES).filter(n => n.skill === skill);
    assert.equal(nodes.length, 30);
    assert.equal(nodes[0].levelReq, 1);
    assert.equal(E.start(s, nodes[0].id), null);
    E.advance(s, nodes[0].baseActionsRequired);
    assert.equal(s.bank[nodes[0].outputs[0][0]], 1);
    assert(E.start(s, nodes[1].id));
  }
  const loaded = E.load(clone(s), 99);
  assert.deepEqual(loaded.xp, s.xp);
  assert.deepEqual(loaded.bank, s.bank);
});
ok('every gathering skill has five regions and forestry has distinct stands', () => {
  const places = new Set();
  for (const skill of Object.values(E.SKILLS).filter(k => k.pillar === 'gathering').map(k => k.id)) {
    const nodes = Object.values(E.NODES).filter(n => n.skill === skill);
    assert.equal(nodes.length, skill === 'forestry' ? 20 : skill === 'quarrying' ? 31 : 30, skill);
    assert.equal(new Set(nodes.map(n => n.group)).size, 5, skill);
    assert.equal(nodes.filter(n => n.id.endsWith('_special')).length, skill === 'forestry' ? 0 : 10, skill);
    assert.equal(new Set(nodes.map(n => n.place)).size, skill === 'forestry' ? 20 : 10, skill);
    for (const n of nodes) places.add(n.place);
    for (const n of nodes.filter(n => n.id.endsWith('_rich'))) assert.equal(n.outputs[0][1], 2, n.id);
    for (const n of nodes) {
      assert(n.place, n.id);
      assert(n.levelReq >= E.TIERS[n.tier - 1].lv, n.id);
      assert(n.levelReq < (E.TIERS[n.tier]?.lv || E.MAX_LEVEL), n.id);
    }
  }
  assert.equal(places.size, 70);
});
ok('Forestry regions and stands unlock at their listed levels', () => {
  const gates = { Lowlands: 1, Riverlands: 20, Highlands: 42, Wilderlands: 68, 'Outer Realm': 92 };
  const stands = Object.values(E.NODES).filter(n => n.skill === 'forestry');
  for (const [region, gate] of Object.entries(gates)) {
    const first = stands.filter(n => n.group === region).sort((a, b) => a.levelReq - b.levelReq)[0];
    assert.equal(first.levelReq, gate);
    const s = E.newState(9);
    s.xp.forestry = E.XP_TABLE[gate] * 1000 - (gate > 1 ? 1 : 0);
    assert.equal(E.canWork(s, first), gate === 1);
    s.xp.forestry = E.XP_TABLE[gate] * 1000;
    assert(E.canWork(s, first));
  }
  assert.deepEqual(new Set(stands.map(n => n.profile)), new Set(['steady', 'xp', 'materials']));
});
ok('every input is obtainable and gated no higher than its recipe', () => {
  for (const n of Object.values(E.NODES)) for (const [id] of [...n.inputs, ...n.outputs, ...(n.bonusDrops || []).map(d => [d.item])]) {
    assert(E.ITEMS[id], id);
    const src = Object.values(E.NODES).find(m => m.outputs.some(o => o[0] === id) || (m.bonusDrops || []).some(d => d.item === id)); assert(src && src.levelReq <= n.levelReq, `${n.id} <- ${id}`);
  }
});
ok('Forestry guarantees a log by the progress threshold; better hatchets reduce it', () => {
  const s = E.newState(1); E.start(s, 'tree_ash'); E.advance(s, 10); assert(s.bank.ash_log >= 1);
  s.xp.forestry = E.XP_TABLE[10] * 1000; s.bank.iron_hatchet = 1; assert.equal(E.equip(s, 'iron_hatchet'), null);
  assert.equal(E.actionsRequired(s, E.NODES.tree_ash), 8); assert.equal(s.bank.bronze_hatchet, 1);
});
ok('offline === live for random saves, splits and haste (400 cases)', () => {
  let x = 7; const rnd = n => (x = (Math.imul(x, 1103515245) + 12345) >>> 0) % n; const ids = Object.keys(E.NODES);
  for (let i = 0; i < 400; i++) {
    const a = E.newState(rnd(1e9)); a.haste = rnd(6) * 130;
    for (const k in a.xp) a.xp[k] = E.XP_TABLE[1 + rnd(119)] * 1000;
    for (const id in E.ITEMS) if (rnd(2)) a.bank[id] = rnd(60) + 1;
    for (const id in E.ITEMS) if (E.ITEMS[id].tool && rnd(3) === 0) E.equip(a, id);
    E.start(a, ids[rnd(ids.length)], rnd(2) ? rnd(20) + 1 : null);
    const b = clone(a), total = 500 + rnd(6000);
    E.advance(a, total); for (let left = total; left > 0;) { const t = Math.min(left, 1 + rnd(40)); E.advance(b, t); left -= t; }
    assert.deepEqual(a, b);
  }
});
ok('forging stops on empty materials, never goes negative', () => {
  const s = E.newState(3); s.bank = { copper_ore: 5, tin_ore: 3 }; E.start(s, 'smelt_bronze');
  const r = E.advance(s, 86400); assert.equal(r.stopped, 'materials'); assert.deepEqual(s.bank, { copper_ore: 2, bronze_bar: 3 });
});
ok('quantity limit, level gates, bad clock, cap, hostile save', () => {
  const s = E.newState(3); s.bank = { bronze_bar: 9, ash_log: 9 }; E.start(s, 'forge_bronze_hatchet', 2); E.advance(s, 9999); assert.equal(s.bank.bronze_hatchet, 2);
  assert(E.start(s, 'tree_oak')); assert.equal(E.offlineTicks(1e6, 0).ticks, 0);
  assert.deepEqual(E.offlineTicks(0, 90000 * 1000 + 400), { ticks: 86400, capped: true, carryMs: 400 });
  const h = E.load({ v: 1, xp: { quarrying: 'x', forestry: -5 }, bank: { '<img>': 4, constructor: 2, coal: 3.7 }, equip: { hatchet: 'coal' }, act: { node: 'toString' } }, 9);
  assert.deepEqual(h.bank, { coal: 3 }); assert.equal(h.equip.hatchet, 'bronze_hatchet'); assert.equal(h.act, null);
});
ok('Forestry rewards perfect cuts, side materials and rare nests deterministically', () => {
  const a = E.newState(42), b = clone(a); E.start(a, 'tree_ash'); E.start(b, 'tree_ash');
  const r = E.advance(a, 200_000); for (let i = 0; i < 200; i++) E.advance(b, 1000);
  assert.deepEqual(a, b); assert(r.perfectCuts > 0); assert(a.bank.forestry_ash_bark > 0);
  const nests = r.rares.filter(id => id === 'bird_nest').length, amber = r.rares.filter(id => id === 'amber_resin').length;
  assert(r.completions / nests > 225 && r.completions / nests < 285);
  assert(r.completions / amber > 110 && r.completions / amber < 145);
});
ok('old Forestry specialty task loads as its original stand', () => {
  const raw = E.newState(8); raw.act = { node: 'tree_oak_special', p: 999999, left: null };
  raw.xp.forestry = E.XP_TABLE[10] * 1000;
  const s = E.load(raw, 1); assert.equal(s.act.node, 'tree_oak');
  assert(s.act.p < E.actionsRequired(s, E.NODES.tree_oak) * 1000);
});
const t0 = process.hrtime.bigint(); { const s = E.newState(1); s.haste = 9000; s.xp.forestry = E.XP_TABLE[99] * 1000; s.bank.abyssal_aetherite_hatchet = 1; E.start(s, 'tree_ash'); E.advance(s, 86400); }
console.log('24 h catch-up, worst case (1 completion per tick):', Number(process.hrtime.bigint() - t0) / 1e6, 'ms');

// Pacing: gather always at best unlocked node with the on-tier tool
for (const skill of ['forestry']) {
  const s = E.newState(1); let secs = 0; const marks = [10, 20, 30, 42, 55, 68, 80, 92, 99, 105, 120], out = {};
  while (E.level(s, skill) < 120) {
    const T = [...E.TIERS].reverse().find(T => T.lv <= E.level(s, skill)); s.equip.hatchet = `${T.metal.toLowerCase().replace(/ /g, '_')}_hatchet`;
    const id = `tree_${T.wood.toLowerCase().replace(/ /g, '_')}`; if (!s.act || s.act.node !== id) E.start(s, id); const step = Math.max(10, Math.floor(secs / 500)); E.advance(s, step); secs += step;
    for (const m of marks) if (!out[m] && E.level(s, skill) >= m) out[m] = +(secs / 3600).toFixed(2);
  } console.log('hours to level', out);
}
console.table(E.TIERS.map(T => { const n = E.NODES[`tree_${T.wood.toLowerCase().replace(/ /g, '_')}`], a = Math.ceil(T.base * T.mult / 1000), prev = E.TIERS[Math.max(0, T.t - 2)];
  const pa = Math.ceil(T.base * prev.mult / 1000); return { node: n.name, lv: T.lv, base: T.base, onTier: a, prevTool: pa, ashWithTool: Math.ceil(10 * T.mult / 1000), xpA: n.xpPerAction, xpC: n.xpPerCompletion, xph: Math.round((n.xpPerAction * a + n.xpPerCompletion) * 3600 / a), xphPrev: Math.round((n.xpPerAction * pa + n.xpPerCompletion) * 3600 / pa) }; }));
