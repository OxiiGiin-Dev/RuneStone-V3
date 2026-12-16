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

The location pass expands every gathering skill to at least 30 tasks in five regions and ten named destinations per skill. Each tier opens a standard resource, then a specialty resource, then a rich site that yields two standard resources. Specialty resources include bark, mineral fragments, secondary fish, seeds, beast parts, and memories. Existing node and item ids are preserved so old saves continue to load. This adds choices and unlocks; skill-specific systems such as crop growth, Hunter traps, and Divination rifts are still future work.
