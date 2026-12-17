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

  // Roster ids are permanent save keys.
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
    const onTier = SKILLS[n.skill].toolSlot ? Math.ceil(n.baseActionsRequired * TIERS[n.tier - 1].mult / 1000) : n.baseActionsRequired;
    NODES[n.id] = Object.assign({ inputs: [], rareDrops: [] }, n, xpSplit(n.xph, onTier));
  }

  addItem({ id: 'amber_resin', name: 'Amber resin', kind: 'rare', tier: 1, color: '#f2a33a' });
  addItem({ id: 'geode', name: 'Rough geode', kind: 'rare', tier: 1, color: '#c08ad0' });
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

    // Tools. Handles need logs, so Forging always leans on Forestry.
    for (const [slot, label, bars, logs] of [['hatchet', 'Hatchets', 3, 2], ['pickaxe', 'Pickaxes', 3, 2], ['hammer', 'Hammers', 2, 1]]) {
      const id = `${m}_${slot}`;
      addItem({ id, name: `${T.metal} ${slot}`, kind: 'tool', tier: T.t, color: T.color,
        tool: { slot, skill: SLOTS[slot], levelReq: T.lv, actionMult: T.mult } });
      addNode({ id: `forge_${id}`, skill: 'forging', group: label, name: `${T.metal} ${slot}`, tier: T.t, levelReq: T.lv,
        baseActionsRequired: Math.round(T.base * 1.5), xph: Math.round(T.xph * 1.8),
        inputs: [[T.bar, bars], [T.log, logs]], outputs: [[id, 1]] });
    }
  }

  // The first gathering pass shares the tier gates and pacing of trees and rocks.
  // Each skill has its own resource line and a deterministic rare find.
  for (const [skill, line] of Object.entries(content.gathering)) {
    addItem({ ...line.rare, kind: 'rare', tier: 1 });
    line.names.forEach((name, index) => {
      const T = TIERS[index], id = `${skill}_${slug(name)}`, resource = `${id}_${line.kind}`;
      addItem({ id: resource, name: line.item.replace('{name}', name), kind: line.kind, tier: T.t,
        color: skill === 'angling' ? '#5fa8d3' : skill === 'farming' ? T.leaf : skill === 'beastcraft' ? T.color : '#56cfe1' });
      addNode({ id, skill, group: line.group, name: line.node.replace('{name}', name), tier: T.t,
        levelReq: T.lv, baseActionsRequired: T.base, xph: T.xph, outputs: [[resource, 1]],
        rareDrops: [{ item: line.rare.id, oneIn: 64 }] });
    });
  }

  // Each tier opens a destination, then a specialty resource and a richer site.
  // Original node and item ids stay intact for existing saves.
  const gatheringSkills = Object.values(SKILLS).filter(k => k.pillar === 'gathering' && k.id !== 'forestry').map(k => k.id);
  for (const skill of gatheringSkills) {
    for (const [index, T] of TIERS.entries()) {
      const region = content.locations.regions[Math.floor(index / 2)];
      const place = content.locations.places[skill][index];
      const original = Object.values(NODES).find(n => n.skill === skill && n.tier === T.t);
      const siblings = Object.values(NODES).filter(n => n.skill === skill && n.tier === T.t);
      for (const n of siblings) { n.group = region; n.place = place; }
      const next = TIERS[index + 1]?.lv || MAX_LEVEL;
      const gap = next - T.lv;
      const specialName = content.locations.resources[skill][index];
      const specialId = `${skill}_${slug(specialName)}`;
      const baseItem = ITEMS[original.outputs[0][0]];
      const kind = skill === 'farming' ? 'seed' : skill === 'leyweaving' ? 'memory' : 'material';
      addItem({ id: specialId, name: specialName, kind, tier: T.t, color: baseItem.color });
      addNode({ id: `${original.id}_special`, skill, group: region, place, name: specialName,
        tier: T.t, levelReq: T.lv + Math.max(2, Math.floor(gap / 3)),
        baseActionsRequired: Math.ceil(T.base * 1.25), xph: Math.round(T.xph * 1.12),
        outputs: [[specialId, 1]], rareDrops: original.rareDrops });
      addNode({ id: `${original.id}_rich`, skill, group: region, place, name: `Rich ${original.name}`,
        tier: T.t, levelReq: T.lv + Math.max(4, Math.floor(gap * 2 / 3)),
        baseActionsRequired: Math.ceil(T.base * 1.5), xph: Math.round(T.xph * 0.85),
        outputs: [[original.outputs[0][0], 2]], rareDrops: original.rareDrops });
    }
  }

  // Forestry stands have their own locations and rewards instead of the shared
  // standard/special/rich template. Existing log and material ids remain valid.
  addItem({ id: 'bird_nest', name: "Bird's nest", kind: 'rare', tier: 1, color: '#caa878' });
  for (const [index, name] of content.locations.resources.forestry.entries()) {
    addItem({ id: `forestry_${slug(name)}`, name, kind: 'material', tier: index + 1, color: TIERS[index].leaf });
  }
  for (const stand of content.forestry) {
    const T = TIERS[stand.tier - 1], logId = `${stand.id.slice(5)}_log`;
    if (!ITEMS[logId]) addItem({ id: logId, name: `${stand.name.split(' ')[0]} log`, kind: 'log', tier: T.t, color: T.leaf });
    const material = `forestry_${slug(content.locations.resources.forestry[stand.tier - 1])}`;
    const bonusDrops = [{ item: material, oneIn: stand.profile === 'materials' ? 4 : stand.profile === 'steady' ? 12 : 20 }];
    if (stand.profile === 'steady') bonusDrops.push({ item: logId, oneIn: 8 });
    addNode({ ...stand, skill: 'forestry', baseActionsRequired: Math.round(T.base * (stand.profile === 'xp' ? 1.1 : 1)),
      xph: Math.round(T.xph * (stand.profile === 'xp' ? 1.15 : stand.profile === 'materials' ? 0.88 : 1)),
      outputs: [[logId, 1]], bonusDrops,
      rareDrops: [{ item: 'bird_nest', oneIn: 256 }, ...(stand.tier <= 2 ? [{ item: 'amber_resin', oneIn: 128 }] : [])] });
  }

  // A first set of original methods for every remaining skill. Source items
  // are looked up by tier so artisan recipes stay tied to gathering progress.
  const phaseTiers = [0, 2, 5, 8, 9];
  const sourceItem = (source, index) => {
    const T = TIERS[index];
    if (source === 'bar' || source === 'log') return T[source];
    const line = { fish: 'angling', herb: 'farming', essence: 'leyweaving' }[source];
    return `${line}_${slug(content.gathering[line].names[index])}_${source}`;
  };
  for (const [skill, line] of Object.entries(content.methods)) {
    line.methods.forEach(([, itemName], phase) => {
      const T = TIERS[phaseTiers[phase]];
      addItem({ id: `${skill}_${slug(itemName)}`, name: itemName, kind: line.kind, tier: T.t,
        color: T.color });
    });
  }
  for (const [skill, line] of Object.entries(content.methods)) {
    line.methods.forEach(([name, itemName, place], phase) => {
      const index = phaseTiers[phase], T = TIERS[index];
      addNode({ id: `${skill}_${slug(name)}`, skill, group: line.group, name, place,
        tier: T.t, levelReq: T.lv, baseActionsRequired: Math.max(3, Math.round(T.base * 0.8)),
        xph: Math.round(T.xph * 1.15), inputs: (line.inputs || []).map(source => [sourceItem(source, index), 1]),
        outputs: [[`${skill}_${slug(itemName)}`, 1]] });
    });
  }

  const TALENTS = Object.fromEntries(Object.entries(content.talents).map(([skill, [perk, ability]]) => {
    const pillar = SKILLS[skill].pillar;
    return [skill, { perk, ability, perkLevel: 20, abilityLevel: 30,
      perkEffect: pillar === 'gathering' || pillar === 'hybrid' ? 'yield' : 'insight',
      abilityEffect: pillar === 'gathering' || pillar === 'hybrid' ? 'yield' : pillar === 'artisan' ? 'conserve' : 'insight' }];
  }));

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
      abilities: {},   // skill -> { charges, cooldown }; both count completed tasks
      equip: { hatchet: 'bronze_hatchet', pickaxe: 'bronze_pickaxe', hammer: 'bronze_hammer' },
      haste: 0,          // permille of extra actions per tick (potions, familiars, perks later)
      act: null,         // { node, p: milli-actions banked, left: completions left or null }
    };
  }
  const level = (s, skill) => levelForXp(s.xp[skill]);
  const perfectChance = (s, n) => n.skill === 'forestry' ? Math.min(0.15, 0.03 + Math.max(0, level(s, 'forestry') - n.levelReq) / 1000) : 0;

  /* ---- Action maths ---- */
  function actionsRequired(s, node, toolId) {
    const slot = SKILLS[node.skill].toolSlot;
    const tool = slot ? ITEMS[toolId || s.equip[slot]].tool : null;
    // Integer permille then ceil: never below 1, never a float rounding surprise.
    return Math.max(1, Math.ceil(node.baseActionsRequired * (tool ? tool.actionMult : 1000) / 1000));
  }
  const ratePerTick = s => 1000 + s.haste;     // milli-actions per tick
  const hasInputs = (s, n) => n.inputs.every(([id, q]) => (s.bank[id] || 0) >= q);
  const canWork = (s, n) => level(s, n.skill) >= n.levelReq;
  const abilityState = (s, skill) => s.abilities[skill] || { charges: 0, cooldown: 0 };
  function useAbility(s, skill) {
    const talent = TALENTS[skill];
    if (!talent) return 'That ability does not exist.';
    if (level(s, skill) < talent.abilityLevel) return `Needs ${SKILLS[skill].name} level ${talent.abilityLevel}.`;
    if (!s.act || NODES[s.act.node].skill !== skill) return `Start a ${SKILLS[skill].name} task first.`;
    const state = abilityState(s, skill);
    if (state.charges || state.cooldown) return 'That ability is still active or recharging.';
    s.abilities[skill] = { charges: 3, cooldown: 0 };
    return null;
  }

  // Counter-based RNG: roll k depends only on (seed, k), never on when it ran.
  // Closing the tab therefore cannot change or re-roll a drop.
  function roll(seed, k) {
    let h = (seed ^ Math.imul(k + 1, 0x9E3779B1)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B); h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  const newReport = () => ({ ticks: 0, completions: 0, perfectCuts: 0, gained: {}, spent: {}, xp: {}, levels: [], rares: [], stopped: null });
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
        if (n.skill === 'forestry') {
          s.act.p += rate; ticks--; r.ticks++;
          grantXp(s, r, n.skill, Math.round(n.xpPerAction * rate));
          if (roll(s.seed, s.rolls++) < perfectChance(s, n)) {
            s.act.p += rate; r.perfectCuts++;
            grantXp(s, r, n.skill, Math.round(n.xpPerAction * rate / 2));
          }
          if (s.act.p < need) continue;
        } else {
          const t = Math.min(ticks, Math.ceil((need - s.act.p) / rate));
          s.act.p += t * rate; ticks -= t; r.ticks += t;
          grantXp(s, r, n.skill, t * Math.round(n.xpPerAction * rate));
          if (s.act.p < need) break;
        }
      }
      s.act.p -= need;                         // overflow carries into the next one
      const talent = TALENTS[n.skill], ability = abilityState(s, n.skill), empowered = ability.charges > 0;
      for (const [id, q] of empowered && talent.abilityEffect === 'conserve' ? [] : n.inputs) {
        s.bank[id] -= q; if (!s.bank[id]) delete s.bank[id];
        r.spent[id] = (r.spent[id] || 0) + q;
      }
      for (const [id, q] of n.outputs) give(s, r, id, q);
      if (level(s, n.skill) >= talent.perkLevel && talent.perkEffect === 'yield' && roll(s.seed, s.rolls++) < 0.05) give(s, r, n.outputs[0][0], 1);
      if (empowered && talent.abilityEffect === 'yield') give(s, r, n.outputs[0][0], 1);
      for (const d of n.bonusDrops || []) if (roll(s.seed, s.rolls++) < 1 / d.oneIn) give(s, r, d.item, 1);
      for (const d of n.rareDrops) if (roll(s.seed, s.rolls++) < 1 / d.oneIn) { give(s, r, d.item, 1); r.rares.push(d.item); }
      let completionXp = Math.round(n.xpPerCompletion * 1000);
      if (level(s, n.skill) >= talent.perkLevel && talent.perkEffect === 'insight') completionXp = Math.round(completionXp * 1.05);
      if (empowered && talent.abilityEffect === 'insight') completionXp = Math.round(completionXp * 1.25);
      grantXp(s, r, n.skill, completionXp);
      if (empowered) {
        ability.charges--;
        if (!ability.charges) ability.cooldown = 10;
      } else if (ability.cooldown) ability.cooldown--;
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
    for (const k in TALENTS) {
      const a = raw.abilities && raw.abilities[k];
      if (a && typeof a === 'object') {
        const charges = int(a.charges, 3), cooldown = charges ? 0 : int(a.cooldown, 10);
        if (charges || cooldown) s.abilities[k] = { charges, cooldown };
      }
    }
    for (const id in raw.bank || {}) if (Object.hasOwn(ITEMS, id) && int(raw.bank[id])) s.bank[id] = int(raw.bank[id]);
    for (const slot in SLOTS) { const id = raw.equip && raw.equip[slot]; if (Object.hasOwn(ITEMS, id) && ITEMS[id].tool && ITEMS[id].tool.slot === slot) s.equip[slot] = id; }
    const a = raw.act;
    const nodeId = a && typeof a.node === 'string' && a.node.startsWith('tree_') ? a.node.replace(/_(special|rich)$/, '') : a && a.node;
    if (a && Object.hasOwn(NODES, nodeId) && canWork(s, NODES[nodeId])) {
      const progress = int(a.p, 1e9);
      s.act = { node: nodeId, p: nodeId === a.node ? progress : Math.min(progress, actionsRequired(s, NODES[nodeId]) * 1000 - 1),
        left: a.left == null ? null : Math.max(1, int(a.left)) };
    }
    return s;
  }

  return { TICK_MS, MAX_LEVEL, OFFLINE_CAP_TICKS, TIERS, ROSTER, SKILLS, SLOTS, ITEMS, NODES, TALENTS, XP_TABLE, levelForXp, level, newState, load,
    actionsRequired, ratePerTick, perfectChance, hasInputs, canWork, abilityState, useAbility, advance, newReport, start, stop, equip, offlineTicks };
};
if (typeof module !== 'undefined') module.exports = createEngine;
