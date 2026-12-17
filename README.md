# RuneStone V3

An idle RPG where each resource takes a set number of actions and better tools cut that number. V3 is a fresh start: it keeps RuneStone's names, but no code, mechanics or saves from V1 or V2.

Playable now: all 29 skills. The 22 newly enabled skills each have five level-gated training methods and original rewards. All skills have a level-20 perk and a level-30 activated ability. Forestry has distinct regional stands, perfect cuts, and side materials.

## Run it

Needs Node 20 or later. There is nothing to install.

```sh
npm test        # engine tests and a pacing readout
npm run build   # writes dist/index.html, open it in a browser
```

## Layout

| Path | What it holds |
| --- | --- |
| `content/` | Tiers, skills, gathering resources, locations, Forestry stands, training methods, and talents as JSON. Balance changes start here. |
| `src/engine.js` | All game rules. No page access, no timers. |
| `src/schema.ts` | Types for skills, nodes, items, tools and saves. |
| `src/index.html` | Page shell. The build fills in the styles and scripts. |
| `src/ui.js` | The interface. Sends commands to the engine and draws the result. |
| `src/styles.css`, `src/icons.js` | RuneStone V1's look: obsidian panels, gold and cyan accents, line icons. |
| `tests/` | Engine tests. |
| `docs/design.md` | Rules the code must keep. |
| `docs/skills.md` | All 29 skills and their status. |
