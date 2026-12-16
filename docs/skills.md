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
| Artisan | Artificing | `artificing` | Crafting | Planned |
| Artisan | Bowcraft | `bowcraft` | Fletching | Planned |
| Artisan | Provisioning | `provisioning` | Cooking | Planned |
| Artisan | Apothecary | `apothecary` | Herblore | Planned |
| Artisan | Runecrafting | `runecrafting` | Runecrafting | Planned |
| Artisan | Homesteading | `homesteading` | Construction | Planned |
| Artisan | Aethertech | `aethertech` | Invention | Planned |
| Support | Wayfaring | `wayfaring` | Agility | Planned |
| Support | Shadowcraft | `shadowcraft` | Thieving | Planned |
| Support | Bounty Hunting | `bounty` | Slayer | Planned |
| Support | Delving | `delving` | Dungeoneering | Planned |
| Combat | Vanguard | `vanguard` | Attack | Planned |
| Combat | Might | `might` | Strength | Planned |
| Combat | Bulwark | `bulwark` | Defense | Planned |
| Combat | Marksmanship | `marksmanship` | Ranged | Planned |
| Combat | Arcana | `arcana` | Magic | Planned |
| Combat | Devotion | `devotion` | Prayer | Planned |
| Combat | Soulbinding | `soulbinding` | Summoning | Planned |
| Combat | Gravebinding | `gravebinding` | Necromancy | Planned |
| Hybrid | Relic Lore | `relicLore` | Archaeology | Planned |
| Hybrid | Seafaring | `seafaring` | Sailing | Planned |
| Hybrid | Pyromancy | `pyromancy` | Firemaking | Planned |

Names come from RuneStone. Seafaring is new and provisional, because RuneStone had no sailing skill.

The first gathering pass gives Angling, Farming, Beastcraft, and Leyweaving ten level-gated tasks each. They produce fish, herbs, hides, and essence, plus a rare find. Farming currently represents harvesting an existing patch; planting and growth timers can build on this base later. New gathering lines have no upgradeable tools yet.

The location pass groups gathering skills into five regions. Quarrying, Angling, Farming, Beastcraft, and Leyweaving currently use the standard, specialty, and rich-site pattern in each tier. Their specialty resources include mineral fragments, secondary fish, seeds, beast parts, and memories. Skill-specific systems such as crop growth, Hunter traps, and Divination rifts are still future work.

Forestry now has 20 distinct stands across the five regions. The first stand in each region unlocks at Forestry levels 1, 20, 42, 68, and 92. Each stand has its own level gate and one of three profiles: steady logs, faster XP, or more side materials. Every completed progress bar guarantees a log. Each swing has a level-based perfect-cut chance to add extra progress and XP; side materials and bird's nests are rolled from the save seed. The old Forestry specialty and rich task ids load into their original stands. Existing log and material item ids remain valid.
