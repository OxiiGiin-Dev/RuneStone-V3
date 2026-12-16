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

- Cooking: five fish and one log per batch. Each fish has a 30% chance to burn at the required level, falling to 0% fifteen levels later. Burnt fish give no completion XP.

## Settled

- Pacing: gathering takes about 150 hours to level 99 and 850 to level 120. Balance new skills against this.
- Vitality is the health skill, which makes 30 skills.
- Sailing is called Seafaring.

## Open

- Offline cap: currently 24 hours.
- Food healing values are provisional until Vitality sets a health total.
