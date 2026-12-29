# Rufus V3.2 — Responsive & Premium Refinement

Base: Rufus V3.1 Premium, main `ed26ac0ae0bee2fabd0e7b2ec0097475ab8cbeef`. User approved a targeted refinement, including the final correction: **Arc standard is equipped by default**.

## Delivery
- Responsive landscape: combat occupies the real visual viewport. The HUD, action strip and navigation stay in normal flow; the three columns size to the remaining space. The single attack CTA is fully visible with fixed height across weapons. Short landscapes may scroll within the columns, not the page. Responsive widths, safe area and rotation are handled without cloning controls or resetting character state.
- Mobile and short phone landscape: dedicated one-column scrolling layout, compact native HUD, single bottom navigation row and fixed attack/roll dock reserved in document flow. Tablet portrait stays usable with page scrolling. Controls retain native action costs, resources, target flow and existing dialogs.
- Economy: gold #F5C542, cyan #22D3EE, magenta #E879F9 and active concentration #10B981. Availability is synchronized from native state at initialization and when state changes; consumed markers stay neutral. The existing Manual Resource Control button semantics remain intact.
- Visual hierarchy: restrained supporting bezels, original identity and active weapon forged corners, material depth, weapon-specific aura, thinner strike contour, angular navigation. No new or external assets. Contextual active conditions / Image miroir doubles appear only when present, no permanent empty widget.
- Equipment: five equipped weapons by default. A one-time revision equips an existing positive-quantity Arc standard in pre-V3.2 local saves, preserving other inventory entries, ammo, HP and later manual unequip. Missing/removed items are not recreated; unavailable ranged weapons remain in the inventory and are omitted from combat selection.
- Offline cache updated; no shared protocol or server changes.

## Local verification
- All 22 unit tests pass; level 11 and storage reliability pass.
- Full Chromium combat recipe with local, simulated guided/Table Libre, 5 weapons, ammo, separate hit/miss, resource edits, identity, persistence, offline, mobile and rotation checks.
- Viewport sequence on one session: 820×1180 → 1180×720 → 1024×768 → 1180×620 → 744×900 → 844×390 → 390×844 → 1180×820 → 390×844. No horizontal overflow; landscape tablet bar remains between header and cockpit, CTA visible within viewport; no page-level scroll for landscape tablet. Phone keeps one navigation row and separate fixed strike dock. No character state mutation during rotation. One-time bow migration and later unequip/re-equip verified.
- Chromium visual inspection at 1180×820, compact landscape 1180×620 and mobile 390×844. Short landscape intentionally uses internal scrolling for controls that cannot all fit without shrinking touch targets.
- Physical iPad and iPhone Safari not tested. GitHub browser matrix provides WebKit engine validation; live bus/Encounter not requalified because protocol is unchanged, connected behavior simulated in browser recipe.
