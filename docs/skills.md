# Skills

All 29 skills, in `content/skills.json`. Ids are save keys and must never change.

| Pillar | Skill | Id | In the brief | Status |
| --- | --- | --- | --- | --- |
| Gathering | Forestry | `forestry` | Woodcutting | Playable |
| Gathering | Quarrying | `quarrying` | Mining | Playable |
| Gathering | Angling | `angling` | Fishing | Playable |
| Gathering | Farming | `farming` | Farming | Playable |
| Gathering | Beastcraft | `beastcraft` | Hunter | Playable |
| Gathering | Leyweaving | `leyweaving` | Divination | Playable |
| Artisan | Forging | `forging` | Smithing | Playable |
| Artisan | Artificing | `artificing` | Crafting | Playable |
| Artisan | Bowcraft | `bowcraft` | Fletching | Playable |
| Artisan | Provisioning | `provisioning` | Cooking | Playable |
| Artisan | Apothecary | `apothecary` | Herblore | Playable |
| Artisan | Runecrafting | `runecrafting` | Runecrafting | Playable |
| Artisan | Homesteading | `homesteading` | Construction | Playable |
| Artisan | Aethertech | `aethertech` | Invention | Playable |
| Support | Wayfaring | `wayfaring` | Agility | Playable |
| Support | Shadowcraft | `shadowcraft` | Thieving | Playable |
| Support | Bounty Hunting | `bounty` | Slayer | Playable |
| Support | Delving | `delving` | Dungeoneering | Playable |
| Combat | Vanguard | `vanguard` | Attack | Playable |
| Combat | Might | `might` | Strength | Playable |
| Combat | Bulwark | `bulwark` | Defense | Playable |
| Combat | Marksmanship | `marksmanship` | Ranged | Playable |
| Combat | Arcana | `arcana` | Magic | Playable |
| Combat | Devotion | `devotion` | Prayer | Playable |
| Combat | Soulbinding | `soulbinding` | Summoning | Playable |
| Combat | Gravebinding | `gravebinding` | Necromancy | Playable |
| Hybrid | Relic Lore | `relicLore` | Archaeology | Playable |
| Hybrid | Seafaring | `seafaring` | Sailing | Playable |
| Hybrid | Pyromancy | `pyromancy` | Firemaking | Playable |

Names come from RuneStone. Seafaring is new and provisional, because RuneStone had no sailing skill. All 29 skills now have playable training methods.

The 22 newly enabled skills each have five original methods at levels 1, 20, 55, 92, and 105. Artisan recipes consume resources from gathering or Forging. Support, combat, and hybrid methods grant their own items. Each skill has a passive perk at level 20 and an activated ability at level 30. Abilities last three completions, then recharge over ten more completions of that skill. Perks and abilities affect yields, completion XP, or recipe material use according to the skill's pillar. Items from the first pass are training rewards; equipment, food, and potion uses can be developed in the next depth pass.

The first gathering pass gives Angling, Farming, Beastcraft, and Leyweaving ten level-gated tasks each. They produce fish, herbs, hides, and essence, plus a rare find. Farming currently represents harvesting an existing patch; planting and growth timers can build on this base later. New gathering lines have no upgradeable tools yet.

The location pass groups gathering skills into five regions. Quarrying, Angling, Farming, Beastcraft, and Leyweaving currently use the standard, specialty, and rich-site pattern in each tier. Their specialty resources include mineral fragments, secondary fish, seeds, beast parts, and memories. Skill-specific systems such as crop growth, Hunter traps, and Divination rifts are still future work.

Forestry now has 20 distinct stands across the five regions. The first stand in each region unlocks at Forestry levels 1, 20, 42, 68, and 92. Each stand has its own level gate and one of three profiles: steady logs, faster XP, or more side materials. Every completed progress bar guarantees a log. Each swing has a level-based perfect-cut chance to add extra progress and XP; side materials and bird's nests are rolled from the save seed. The old Forestry specialty and rich task ids load into their original stands. Existing log and material item ids remain valid.
