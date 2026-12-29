# Rufus V3.1 — Premium Visual Polish

## Scope

Visual refinement of the Tactical Combat Cockpit on the existing V3.1 PR. Reference: approved Rufus landscape tablet mockup, existing weapon illustrations, Dark Fantasy Premium identity. Existing mechanics and RPG Connect / Encounter protocols are unchanged. Keep real character values and existing emblem rather than introducing a new portrait or fictional statistics.

## Implementation

- Dedicated `rufus-premium-polish.css` module: obsidian surfaces, light grain, antique bronze bevels and corner details, consistent contrast, enlarged native weapon illustrations and accent colors.
- Visual hierarchy: HP gauge reflecting native HP state, separated ability labels/values, direct access to ability checks and saving throws; remove duplicate Sneak Attack figure from HUD only.
- Distinct, large central attack control with engraved-style swords emblem, current weapon and action context, visibly disabled state; preserve secondary/bonus attack and resource mechanics.
- Tactical categories expand into the right column in landscape tablet layout. Existing controls are moved, not duplicated. Long lists may scroll within the expanded panel; mobile retains the original popup approach. Preserve keyboard focus, escape and category toggling.
- Retain native action economy, Vision, weapon selection, ammunition, Sneak Attack, hit/miss result cards, FX and connectivity. Update offline shell cache version; no external assets or new dependency.

## Verification

- `node --test tests/*.test.cjs`: 22 passing.
- `e2e/level11-smoke.mjs`, `e2e/storage-reliability.mjs`: passed in local headless Chromium.
- `e2e/rufus-v2.mjs`: passed in local headless Chromium; includes real viewport 1180 × 820 layout bounds, HP transitions and undo, tactical category containment, touch-sized HUD controls, all five weapon selections, ammunition, attack resolution and action economy, local/connected simulated sessions, offline cache and mobile popup regression.
- Visual inspection of generated Chromium captures: primary and secondary attack controls, character header, weapon states, tactical panels and connected layout. No overlap or page-level scroll in primary 1180 × 820 combat path.
- Limitations: physical iPad/Safari not tested locally; WebKit is covered by the repository CI matrix if it runs successfully. Live Encounter / real bus not requalified; messaging code unchanged, connected behavior exercised with simulated WebSocket.
