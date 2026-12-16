# Design rules

1. **One simulation function.** Live play and offline catch-up both call `advance(state, ticks)`. Never add a separate offline estimate.
2. **Whole numbers only.** Progress and XP are stored in thousandths.
3. **Tools cut actions; everything else adds speed.** Tools own `actionMult`. Potions, familiars and perks raise actions per tick.
4. **Ids are permanent, names are not.** Saves depend on ids.
5. **Drops depend on the save, not the clock.** Reloading cannot re-roll one.

## Formulas

- Actions per item: `max(1, ceil(base * multiplier / 1000))`
- XP for level L: `floor(sum(floor(l + 300 * 2^(l/7)), l = 1..L-1) / 4)`. Level 92 is half of 99. The cap is 120.
- XP split: about 20% per action, 80% on completion.
- Forestry: each swing advances log progress; a level-based perfect cut adds one swing of progress and half an action's XP. Side materials roll on completion. All rolls use the saved seed and counter.

## Open decisions

- Pacing: the Forestry reference route takes about 136 hours to level 99 and 796 to level 120 after perfect cuts. Other gathering skills retain the original pacing.
- Whether to add Vitality for health. RuneStone had it; the V3 brief does not list it.
- The name Seafaring.
- Offline cap: currently 24 hours.
