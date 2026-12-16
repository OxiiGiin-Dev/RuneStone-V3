/* ============================================================================
   RUNESTONE V3 ENGINE
   Pure simulation: no DOM, no timers, no Date. The same advance() runs the live
   tick and offline catch-up, so the two can never disagree.

   Number rules
   - Progress is stored in milli-actions (1 action = 1000). Integer maths only.
   - XP is stored in milli-XP (1 XP = 1000). Integer maths only.
   ========================================================================== */
const createEngine = content => {
  const TICK_MS = 1000;
  const MAX_LEVEL = 120;
  const MAX_XP = 200_000_000 * 1000;          // milli-XP
  const OFFLINE_CAP_TICKS = 24 * 3600;        // 24 hours
  const SAVE_VERSION = 1;

  /* ---- Tier table: the single source for names, gates and multipliers ---- */
  // mult = permille of base actions a tool of this tier still needs.
  // base = actions for this tier's gathering node. xph = target XP/hour on-tier.
  const TIERS = content.tiers.map(t => ({ ...t }));   // content/tiers.json

  // Only live skills exist for the simulation; planned ones stay in ROSTER.
  const ROSTER = content.skills;                      // content/skills.json
  const SKILLS = Object.fromEntries(Object.entries(ROSTER).filter(([, k]) => k.status === 'live'));
  const SLOTS = Object.fromEntries(Object.values(SKILLS).filter(k => k.toolSlot).map(k => [k.toolSlot, k.id]));

  /* ---- Content registries, generated from the tier table ---- */
  const ITEMS = {}, NODES = {};
  const slug = s => s.toLowerCase().replace(/[^a-z]+/g, '_');
  const addItem = i => (ITEMS[i.id] = i);
  const ACTION_XP_SHARE = 0.2;   // 20% of XP per action, 80% on completion

  // Splits a target XP/hour into per-action and per-completion parts.
  function xpSplit(xph, onTierActions) {
    const perAction = Math.max(0.1, Math.round(xph * ACTION_XP_SHARE / 3600 * 10) / 10);
    const perCompletion = Math.max(1, Math.round((xph / 3600 - perAction) * onTierActions * 10) / 10);
    return { xpPerAction: perAction, xpPerCompletion: perCompletion };
  }
  function addNode(n) {
    const onTier = Math.ceil(n.baseActionsRequired * TIERS[n.tier - 1].mult / 1000);
    NODES[n.id] = Object.assign({ inputs: [], rareDrops: [] }, n, xpSplit(n.xph, onTier));
  }

  addItem({ id: 'amber_resin', name: 'Amber resin', kind: 'rare', tier: 1, color: '#f2a33a' });
  addItem({ id: 'geode', name: 'Rough geode', kind: 'rare', tier: 1, color: '#c08ad0' });
  addItem({ id: 'tide_pearl', name: 'Tide pearl', kind: 'rare', tier: 1, color: '#f4ede4' });
  addItem({ id: 'tin_ore', name: 'Tin ore', kind: 'ore', tier: 1, color: '#cfd3d6' });
  addItem({ id: 'coal', name: 'Coal', kind: 'ore', tier: 3, color: '#3b3f45' });

  for (const T of TIERS) {
    const m = slug(T.metal), w = slug(T.wood);
    const oreName = T.ore;
    T.log = `${w}_log`; const barName = T.bar; T.bar = `${m}_bar`; T.ore = oreName ? slug(oreName) : 'iron_ore';

    addItem({ id: T.log, name: `${T.wood} log`, kind: 'log', tier: T.t, color: T.leaf });
    if (oreName) addItem({ id: T.ore, name: oreName, kind: 'ore', tier: T.t, color: T.color });
    addItem({ id: T.bar, name: barName, kind: 'bar', tier: T.t, color: T.color });

    addNode({ id: `tree_${w}`, skill: 'forestry', group: 'Trees', name: `${T.wood} tree`, tier: T.t, levelReq: T.lv,
      baseActionsRequired: T.base, xph: T.xph, outputs: [[T.log, 1]], rareDrops: [{ item: 'amber_resin', oneIn: 64 }] });

    const rock = (id, name, item) => addNode({ id, skill: 'quarrying', group: 'Rocks', name, tier: T.t, levelReq: T.lv,
      baseActionsRequired: T.base, xph: T.xph, outputs: [[item, 1]], rareDrops: [{ item: 'geode', oneIn: 64 }] });
    if (T.t === 1) { rock('rock_copper', 'Copper rock', 'copper_ore'); rock('rock_tin', 'Tin rock', 'tin_ore'); }
    else if (T.t === 3) rock('rock_coal', 'Coal seam', 'coal');
    else rock(`rock_${m}`, oreName.replace(/ ore$/, ' rock'), T.ore);

    const barInputs = T.t === 1 ? [['copper_ore', 1], ['tin_ore', 1]]
      : T.t === 2 ? [['iron_ore', 2]]
      : T.t === 3 ? [['iron_ore', 1], ['coal', 2]]
      : [[T.ore, 2], ['coal', Math.ceil(T.t / 2)]];
    addNode({ id: `smelt_${m}`, skill: 'forging', group: 'Bars', name: barName, tier: T.t, levelReq: T.lv,
      baseActionsRequired: Math.round(T.base * 0.6), xph: Math.round(T.xph * 1.6), inputs: barInputs, outputs: [[T.bar, 1]] });

    // Angling and Provisioning. Cooking works in batches of five, fuelled by one log.
    const f = slug(T.fish); T.raw = `raw_${f}`; T.food = `cooked_${f}`;
    addItem({ id: T.raw, name: `Raw ${T.fish.toLowerCase()}`, kind: 'fish', tier: T.t, color: T.fishColor });
    addItem({ id: T.food, name: `Cooked ${T.fish.toLowerCase()}`, kind: 'food', tier: T.t, color: T.fishColor, heals: T.heals });
    addNode({ id: `fish_${f}`, skill: 'angling', group: 'Waters', name: T.fish, place: T.water, tier: T.t, levelReq: T.lv,
      baseActionsRequired: T.base, xph: T.xph, outputs: [[T.raw, 1]], rareDrops: [{ item: 'tide_pearl', oneIn: 64 }] });
    addNode({ id: `cook_${f}`, skill: 'provisioning', group: 'Rations', name: `Cooked ${T.fish.toLowerCase()}`, tier: T.t, levelReq: T.lv,
      baseActionsRequired: Math.round(T.base * 2.5), xph: Math.round(T.xph * 1.6), inputs: [[T.raw, 5], [T.log, 1]], outputs: [[T.food, 5]],
      burn: { permille: 300, fadeLevels: 15 } });

    // Tools. Handles need logs, so Forging always leans on Forestry.
    for (const [slot, label, bars, logs] of [['hatchet', 'Hatchets', 3, 2], ['pickaxe', 'Pickaxes', 3, 2], ['hammer', 'Hammers', 2, 1], ['rod', 'Rods', 1, 3], ['skillet', 'Skillets', 3, 1]]) {
      const id = `${m}_${slot}`;
      addItem({ id, name: `${T.metal} ${slot}`, kind: 'tool', tier: T.t, color: T.color,
        tool: { slot, skill: SLOTS[slot], levelReq: T.lv, actionMult: T.mult } });
      addNode({ id: `forge_${id}`, skill: 'forging', group: label, name: `${T.metal} ${slot}`, tier: T.t, levelReq: T.lv,
        baseActionsRequired: Math.round(T.base * 1.5), xph: Math.round(T.xph * 1.8),
        inputs: [[T.bar, bars], [T.log, logs]], outputs: [[id, 1]] });
    }
  }

  /* ---- XP curve: level 92 is half of level 99, table runs to 120 ---- */
  const XP_TABLE = (() => {
    const out = [0, 0]; let pts = 0;
    for (let l = 1; l < MAX_LEVEL; l++) { pts += Math.floor(l + 300 * Math.pow(2, l / 7)); out[l + 1] = Math.floor(pts / 4); }
    return out;                                // out[level] = total XP needed
  })();
  function levelForXp(milliXp) {               // binary search, O(log n)
    const xp = Math.floor(milliXp / 1000); let lo = 1, hi = MAX_LEVEL;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (XP_TABLE[mid] <= xp) lo = mid; else hi = mid - 1; }
    return lo;
  }

  /* ---- State ---- */
  function newState(seed) {
    return {
      v: SAVE_VERSION, seed: seed >>> 0, rolls: 0,
      xp: Object.fromEntries(Object.keys(SKILLS).map(id => [id, 0])),
      bank: {},
      equip: Object.fromEntries(Object.keys(SLOTS).map(slot => [slot, `bronze_${slot}`])),
      haste: 0,          // permille of extra actions per tick (potions, familiars, perks later)
      act: null,         // { node, p: milli-actions banked, left: completions left or null }
    };
  }
  const level = (s, skill) => levelForXp(s.xp[skill]);

  /* ---- Action maths ---- */
  function actionsRequired(s, node, toolId) {
    const tool = ITEMS[toolId || s.equip[SKILLS[node.skill].toolSlot]].tool;
    // Integer permille then ceil: never below 1, never a float rounding surprise.
    return Math.max(1, Math.ceil(node.baseActionsRequired * tool.actionMult / 1000));
  }
  const ratePerTick = s => 1000 + s.haste;     // milli-actions per tick
  const hasInputs = (s, n) => n.inputs.every(([id, q]) => (s.bank[id] || 0) >= q);
  // Share of a batch that burns: falls in a straight line to zero, fadeLevels above the requirement.
  const burnChance = (s, n) => n.burn ? Math.max(0, n.burn.permille * (1 - (level(s, n.skill) - n.levelReq) / n.burn.fadeLevels)) / 1000 : 0;
  const canWork = (s, n) => level(s, n.skill) >= n.levelReq;

  // Counter-based RNG: roll k depends only on (seed, k), never on when it ran.
  // Closing the tab therefore cannot change or re-roll a drop.
  function roll(seed, k) {
    let h = (seed ^ Math.imul(k + 1, 0x9E3779B1)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B); h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  const newReport = () => ({ ticks: 0, completions: 0, gained: {}, spent: {}, xp: {}, levels: [], rares: [], burnt: 0, stopped: null });
  function give(s, r, id, q) { s.bank[id] = (s.bank[id] || 0) + q; r.gained[id] = (r.gained[id] || 0) + q; }
  function grantXp(s, r, skill, milli) {
    const before = level(s, skill), old = s.xp[skill];
    s.xp[skill] = Math.min(MAX_XP, old + milli);
    r.xp[skill] = (r.xp[skill] || 0) + s.xp[skill] - old;
    const after = level(s, skill);
    if (after > before) r.levels.push({ skill, from: before, to: after });
  }

  /* ---- The one simulation function ----
     Jumps straight from completion to completion, so cost is O(completions),
     not O(ticks). advance(s, a + b) === advance(s, a); advance(s, b).          */
  function advance(s, ticks, r = newReport()) {
    while (s.act) {
      const n = NODES[s.act.node], need = actionsRequired(s, n) * 1000, rate = ratePerTick(s);
      if (!hasInputs(s, n)) { r.stopped = 'materials'; s.act = null; break; }
      if (s.act.p < need) {
        if (ticks <= 0) break;
        const t = Math.min(ticks, Math.ceil((need - s.act.p) / rate));
        s.act.p += t * rate; ticks -= t; r.ticks += t;
        grantXp(s, r, n.skill, t * Math.round(n.xpPerAction * rate));
        if (s.act.p < need) break;             // ran out of ticks mid-action
      }
      s.act.p -= need;                         // overflow carries into the next one
      for (const [id, q] of n.inputs) {
        s.bank[id] -= q; if (!s.bank[id]) delete s.bank[id];
        r.spent[id] = (r.spent[id] || 0) + q;
      }
      let share = 1;                           // burnt food earns no completion XP
      if (n.burn) {
        const chance = burnChance(s, n), [id, q] = n.outputs[0]; let made = 0;
        for (let i = 0; i < q; i++) if (roll(s.seed, s.rolls++) >= chance) made++;
        if (made) give(s, r, id, made); r.burnt += q - made; share = made / q;
      } else for (const [id, q] of n.outputs) give(s, r, id, q);
      for (const d of n.rareDrops) if (roll(s.seed, s.rolls++) < 1 / d.oneIn) { give(s, r, d.item, 1); r.rares.push(d.item); }
      grantXp(s, r, n.skill, Math.round(n.xpPerCompletion * 1000 * share));
      r.completions++;
      if (s.act.left !== null && --s.act.left <= 0) { r.stopped = 'done'; s.act = null; }
    }
    return r;
  }

  /* ---- Player commands: each validates, then mutates ---- */
  function start(s, nodeId, qty = null) {
    const n = NODES[nodeId];
    if (!n) return 'That spot does not exist.';
    if (!canWork(s, n)) return `Needs ${SKILLS[n.skill].name} level ${n.levelReq}.`;
    if (!hasInputs(s, n)) return 'Not enough materials.';
    s.act = { node: nodeId, p: 0, left: qty };
    return null;
  }
  const stop = s => { s.act = null; };
  function equip(s, itemId) {
    const it = ITEMS[itemId];
    if (!it || !it.tool || !s.bank[itemId]) return 'You do not have that tool.';
    if (level(s, it.tool.skill) < it.tool.levelReq) return `Needs ${SKILLS[it.tool.skill].name} level ${it.tool.levelReq}.`;
    const old = s.equip[it.tool.slot];
    if (!--s.bank[itemId]) delete s.bank[itemId];
    s.bank[old] = (s.bank[old] || 0) + 1;
    s.equip[it.tool.slot] = itemId;            // banked actions are kept on purpose
    return null;
  }

  /* ---- Offline: wall-clock gap -> whole ticks, remainder kept ---- */
  function offlineTicks(lastSeen, now) {
    const gap = Math.max(0, now - lastSeen);   // a clock set backwards earns nothing
    const raw = Math.floor(gap / TICK_MS), ticks = Math.min(raw, OFFLINE_CAP_TICKS);
    return { ticks, capped: raw > OFFLINE_CAP_TICKS, carryMs: gap % TICK_MS };
  }

  /* ---- Save validation: unknown ids are dropped, never trusted ---- */
  function load(raw, seed) {
    const s = newState(seed);
    if (!raw || typeof raw !== 'object' || raw.v !== SAVE_VERSION) return s;
    const int = (x, max = Number.MAX_SAFE_INTEGER) => Number.isFinite(x) && x > 0 ? Math.min(max, Math.floor(x)) : 0;
    s.seed = raw.seed >>> 0; s.rolls = int(raw.rolls); s.haste = int(raw.haste, 10000);
    for (const k in s.xp) s.xp[k] = int(raw.xp && raw.xp[k], MAX_XP);
    for (const id in raw.bank || {}) if (Object.hasOwn(ITEMS, id) && int(raw.bank[id])) s.bank[id] = int(raw.bank[id]);
    for (const slot in SLOTS) { const id = raw.equip && raw.equip[slot]; if (Object.hasOwn(ITEMS, id) && ITEMS[id].tool && ITEMS[id].tool.slot === slot) s.equip[slot] = id; }
    const a = raw.act;
    if (a && Object.hasOwn(NODES, a.node) && canWork(s, NODES[a.node])) s.act = { node: a.node, p: int(a.p, 1e9), left: a.left == null ? null : Math.max(1, int(a.left)) };
    return s;
  }

  return { TICK_MS, MAX_LEVEL, OFFLINE_CAP_TICKS, TIERS, ROSTER, SKILLS, SLOTS, ITEMS, NODES, XP_TABLE, levelForXp, level, newState, load,
    actionsRequired, burnChance, ratePerTick, hasInputs, canWork, advance, newReport, start, stop, equip, offlineTicks };
};
if (typeof module !== 'undefined') module.exports = createEngine;
