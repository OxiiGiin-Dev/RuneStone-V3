// Run: npm test
const assert = require('assert'), E = require('../src/engine.js')({ tiers: require('../content/tiers.json'), skills: require('../content/skills.json') });
const clone = o => JSON.parse(JSON.stringify(o));
const ok = (name, fn) => { fn(); console.log('ok  ' + name); };

ok('XP curve: 92 is half of 99, runs to 120', () => {
  assert.equal(E.XP_TABLE[2], 83); assert.equal(E.XP_TABLE[99], 13034431); assert.equal(E.XP_TABLE[120], 104273167);
  assert(Math.abs(E.XP_TABLE[92] / E.XP_TABLE[99] - 0.5) < 0.001);
  for (let l = 1; l <= 120; l++) { assert.equal(E.levelForXp(E.XP_TABLE[l] * 1000), l); if (l > 1) assert.equal(E.levelForXp(E.XP_TABLE[l] * 1000 - 1), l - 1); }
});
ok('roster has 30 skills and 5 live ones', () => {
  assert.equal(Object.keys(E.ROSTER).length, 30); assert.deepEqual(Object.keys(E.SKILLS), ['forestry', 'quarrying', 'angling', 'forging', 'provisioning']);
});
ok('every input is obtainable and gated no higher than its recipe', () => {
  for (const n of Object.values(E.NODES)) for (const [id] of [...n.inputs, ...n.outputs]) {
    assert(E.ITEMS[id], id);
    const src = Object.values(E.NODES).find(m => m.outputs.some(o => o[0] === id)); assert(src && src.levelReq <= n.levelReq, `${n.id} <- ${id}`);
  }
});
ok('Bronze: one Ash log = exactly 10 ticks; Iron hatchet = 8', () => {
  const s = E.newState(1); E.start(s, 'tree_ash'); E.advance(s, 9); assert(!s.bank.ash_log); E.advance(s, 1); assert.equal(s.bank.ash_log, 1);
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
ok('cooking burns about 30% at the requirement and never 15 levels above it', () => {
  const s = E.newState(8), n = E.NODES.cook_trout; assert.equal(E.burnChance({ ...s, xp: { ...s.xp, provisioning: E.XP_TABLE[25] * 1000 } }, n), 0);
  let burnt = 0, all = 0;
  for (let i = 0; i < 400; i++) { s.xp.provisioning = E.XP_TABLE[10] * 1000; s.bank = { raw_trout: 5, oak_log: 1 }; E.start(s, n.id, 1); const r = E.advance(s, 999); burnt += r.burnt; all += 5; assert.equal((s.bank.cooked_trout || 0) + r.burnt, 5); }
  assert(burnt / all > 0.25 && burnt / all < 0.34, burnt / all);
});
ok('a three-skill save loads with bronze rod and skillet added', () => {
  const s = E.load({ v: 1, xp: { forestry: 5000 }, bank: {}, equip: { hatchet: 'iron_hatchet' } }, 1);
  assert.equal(s.equip.hatchet, 'iron_hatchet'); assert.equal(s.equip.rod, 'bronze_rod'); assert.equal(s.equip.skillet, 'bronze_skillet'); assert.equal(s.xp.angling, 0);
});
ok('quantity limit, level gates, bad clock, cap, hostile save', () => {
  const s = E.newState(3); s.bank = { bronze_bar: 9, ash_log: 9 }; E.start(s, 'forge_bronze_hatchet', 2); E.advance(s, 9999); assert.equal(s.bank.bronze_hatchet, 2);
  assert(E.start(s, 'tree_oak')); assert.equal(E.offlineTicks(1e6, 0).ticks, 0);
  assert.deepEqual(E.offlineTicks(0, 90000 * 1000 + 400), { ticks: 86400, capped: true, carryMs: 400 });
  const h = E.load({ v: 1, xp: { quarrying: 'x', forestry: -5 }, bank: { '<img>': 4, constructor: 2, coal: 3.7 }, equip: { hatchet: 'coal' }, act: { node: 'toString' } }, 9);
  assert.deepEqual(h.bank, { coal: 3 }); assert.equal(h.equip.hatchet, 'bronze_hatchet'); assert.equal(h.act, null);
});
ok('rare rate is close to 1 in 64', () => {
  const s = E.newState(42); E.start(s, 'tree_ash'); const r = E.advance(s, 2_000_000); const rate = r.completions / r.rares.length; assert(rate > 60 && rate < 68, rate);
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
