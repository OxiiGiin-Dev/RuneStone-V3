// Branded ids stop an ItemId being passed where a NodeId belongs.
type Id<T extends string> = string & { readonly __kind?: T };
export type ItemId = Id<'item'>;
export type NodeId = Id<'node'>;
export type SkillId = Id<'skill'>;

/** Integers only. 1000 permille = 100%. 1000 milli = 1 action or 1 XP. */
export type Permille = number;
export type Milli = number;

export type Pillar = 'gathering' | 'artisan' | 'support' | 'combat' | 'hybrid';
export type ToolSlot = 'hatchet' | 'pickaxe' | 'hammer' | 'harpoon' | 'chisel' | 'trowel';
export type Stack = readonly [item: ItemId, quantity: number];

export interface Skill {
  id: SkillId;            // permanent: saves depend on it
  name: string;           // display only: safe to rename
  pillar: Pillar;
  status: 'live' | 'planned';  // roster ids may be enabled as content is added
  toolSlot?: ToolSlot;    // absent for skills without a tool
}

export interface RareDrop { item: ItemId; oneIn: number }

/** A tree, rock, recipe, patch or course. Every trainable thing is one node. */
export interface TrainingNode {
  id: NodeId;
  skill: SkillId;
  group: string;                 // tab in the interface, such as "Hatchets"
  place?: string;                // named gathering destination
  name: string;
  tier: number;                  // 1 to 10
  levelReq: number;              // 1 to 120
  baseActionsRequired: number;   // before the tool multiplier
  xpPerAction: number;           // paid on every action
  xpPerCompletion: number;       // paid when the bar fills
  inputs: readonly Stack[];      // empty for gathering
  outputs: readonly Stack[];
  rareDrops: readonly RareDrop[];
  bonusDrops?: readonly RareDrop[]; // common side materials, rolled on each log
  profile?: 'steady' | 'xp' | 'materials';
  requires?: readonly Requirement[];  // gates beyond the main skill level
}

export type Requirement =
  | { kind: 'skill'; skill: SkillId; level: number }
  | { kind: 'item'; item: ItemId };

export interface Tool {
  slot: ToolSlot;
  skill: SkillId;
  levelReq: number;
  actionMult: Permille;          // 800 = needs 80% of the base actions
}

interface ItemBase { id: ItemId; name: string; tier: number; color: string }
export type Item =
  | (ItemBase & { kind: 'log' | 'ore' | 'bar' | 'fish' | 'herb' | 'hide' | 'essence' | 'material' | 'seed' | 'memory' | 'rare' | 'rune' })
  | (ItemBase & { kind: 'tool'; tool: Tool })
  | (ItemBase & { kind: 'food'; heals?: number })
  | (ItemBase & { kind: 'potion'; modifiers?: readonly Modifier[]; durationTicks?: number })
  | (ItemBase & { kind: 'gear'; slot?: string; modifiers?: readonly Modifier[] });

export interface Talent {
  perk: string;
  ability: string;
  perkLevel: number;
  abilityLevel: number;
  perkEffect: 'yield' | 'insight';
  abilityEffect: 'yield' | 'insight' | 'conserve';
}

/** Tools own actionMult. Everything else goes through these. */
export interface Modifier {
  stat: 'haste' | 'xpBonus' | 'doubleOutput' | 'saveInput';
  value: Permille;
  skill?: SkillId;               // omitted = applies to every skill
}

export interface SaveState {
  v: number;                     // schema version, for migrations
  seed: number;                  // drop rolls depend on seed + rolls only
  rolls: number;
  xp: Record<SkillId, Milli>;
  bank: Record<ItemId, number>;
  abilities: Partial<Record<SkillId, { charges: number; cooldown: number }>>;
  equip: Partial<Record<ToolSlot, ItemId>>;
  haste: Permille;               // extra actions per tick
  act: { node: NodeId; p: Milli; left: number | null } | null;
  lastSeen: number;              // epoch ms
}
