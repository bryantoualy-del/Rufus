(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const art = {
    veille: ['veille-songe', 'Finesse · +2 aux jets de concentration si portée'],
    psychic: ['lame-psychique', 'Finesse · 18 m · Frappes autoguidées après raté'],
    hexen: ['hexen-blade', 'Finesse · Illusions DD 15'],
    crossbow: ['arbalete-legere-duergar', 'Deux mains · Chargement'],
    bow: ['arc-standard', 'Deux mains']
  };
  const labels = {
    action: 'Actions', bonus: 'Actions bonus', reaction: 'Réactions', other: 'Autres capacités',
    saves: 'Jets de sauvegarde', resources: 'Ressources et effets', veille: 'Veille-songe'
  };
  const signed = n => (n >= 0 ? '+' : '') + n;

  function activeWeapon(state, equipped) {
    const key = state.ui.activeWeapon;
    if (equipped.includes(key) || (art[key] && ['veille', 'psychic', 'hexen'].includes(key))) return key;
    return 'veille';
  }

  function bind({ state, attacks, equipped, guided, select, eligibility, bucket, rollMode, abilities, openArsenal }) {
    const popup = $('cockpitPopup');
    const cards = all('[data-weapon-card]');
    const panes = all('[data-cockpit-pane]');
    const weaponPanes = all('[data-weapon-context]');
    const proxies = all('[data-native-control]');
    const portrait = $('cockpitWeaponImage');
    const attack = $('ammoShoot');
    const abilityHost = $('combatAbilities');
    const abilityTiles = abilities().map(({abbr, name, prof}) => {
      const tile = document.createElement('div');
      tile.className = 'combat-ability';
      tile.dataset.proficient = String(prof);
      tile.innerHTML = '<strong></strong><button type="button"></button><button type="button"></button>';
      const [score, check, save] = tile.children;
      check.setAttribute('aria-label', 'Test de ' + name);
      save.setAttribute('aria-label', 'Jet de sauvegarde de ' + name + (prof ? ' · maîtrisé' : ''));
      check.onclick = () => window.RPGPlayerSaves.prepareLocal(abbr, {check: true});
      save.onclick = () => window.RPGPlayerSaves.prepareLocal(abbr);
      abilityHost.append(tile);
      return {score, check, save};
    });
    const vision = $('cockpitVisionDialog');
    const visionCard = document.querySelector('.vision-card');
    const visionHome = visionCard.parentNode;
    $('cockpitVision').onclick = () => {
      close();
      $('cockpitVisionContent').append(visionCard);
      vision.showModal();
      $('visionTarget').readOnly = !!window.RPGConnect?.getStatus()?.controlled;
    };
    $('visionBtn').addEventListener('click', () => vision.close(), true);
    vision.addEventListener('close', () => visionHome.prepend(visionCard));
    let anchor = null;

    function close(restoreFocus = false) {
      if (!anchor) return;
      const previous = anchor;
      previous.setAttribute('aria-expanded', 'false');
      anchor = null;
      popup.hidden = true;
      if (restoreFocus && previous.getClientRects().length) previous.focus();
    }

    function position() {
      if (!anchor) return;
      const bounds = anchor.getBoundingClientRect();
      popup.style.left = Math.max(12, Math.min(bounds.left, innerWidth - popup.offsetWidth - 12)) + 'px';
      const below = bounds.bottom + 5;
      const above = bounds.top - popup.offsetHeight - 5;
      const fitsBelow = below + popup.offsetHeight <= innerHeight - 12;
      popup.style.top = (fitsBelow || above < 12 ? Math.max(12, Math.min(below, innerHeight - popup.offsetHeight - 12)) : above) + 'px';
    }

    function menu(key, button) {
      if (anchor === button) return close(true);
      close();
      anchor = button;
      button.setAttribute('aria-controls', popup.id);
      button.setAttribute('aria-expanded', 'true');
      popup.dataset.menu = key;
      $('cockpitMenuTitle').textContent = labels[key];
      for (const pane of panes) pane.hidden = pane.dataset.cockpitPane !== key;
      if (key === 'saves') popup.querySelector('[data-combat-saves]').open = true;
      popup.hidden = false;
      position();
      popup.querySelector('[data-cockpit-close]').focus({ preventScroll: true });
    }

    for (const card of cards) card.onclick = () => select(card.dataset.weaponCard);
    for (const proxy of proxies) {
      proxy.onclick = () => {
        const target = document.querySelector(proxy.dataset.nativeControl);
        if (!target || target.disabled) return;
        close();
        target.click();
      };
    }
    for (const button of all('[data-open-arsenal]')) {
      button.onclick = () => {
        close();
        openArsenal(button.dataset.openArsenal);
        if (button.dataset.nativeControl) document.querySelector(button.dataset.nativeControl)?.focus();
      };
    }
    popup.addEventListener('click', event => {
      if (event.target.closest('[data-cunning], .reaction-action, [data-reaction-attack], [data-combat-save]')) close();
    });
    document.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (button?.matches('[data-cockpit-close]')) return close(true);
      if (button?.dataset.cockpitMenu) return menu(button.dataset.cockpitMenu, button);
      if (event.isTrusted && anchor && !popup.contains(event.target) && !anchor.contains(event.target)) close();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && anchor) close(true);
    });
    addEventListener('resize', position);

    function installSaveShortcut() {
      const bar = $('cc-turnbar-standard');
      const rest = bar?.querySelector('.cc-turn-next');
      if (!rest || $('cockpitDesktopSaves')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.id = 'cockpitDesktopSaves';
      button.className = 'cc-turn-cell cockpit-jds';
      button.dataset.cockpitMenu = 'saves';
      button.textContent = 'JDS';
      button.setAttribute('aria-label', 'Jets de sauvegarde');
      bar.insertBefore(button, rest);
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => setTimeout(installSaveShortcut, 0), { once: true });
    } else installSaveShortcut();

    function render() {
      const s = state();
      const available = equipped();
      const key = activeWeapon(s, available);
      const spec = attacks[key];
      const isRanged = !!spec.ranged;
      const sharp = isRanged && s.sharpshooter;
      const ready = !s[bucket('own')];

      const armed = ready && s.sneakArmed;
      const ammo = window.RufusAmmo;
      const projectile = isRanged && (guided()
        ? ammo.ordinary[key]
        : ammo.options(s, key).find(row => row.id === s.ammo.selected[key]) || ammo.ordinary[key]);
      const depleted = projectile && !guided() && ammo.stock(s.inventory, projectile.id) === 0;
      const fire = armed && s.fireBlade.armed && s.fireBlade.ready;
      const followup = key === 'veille' && s.physicalFollowup ? 'kori' :
        key === 'psychic' && s.psychicFollowup ? 'psychic2' : null;
      const attackKey = !s.pending && followup && s.economy.bonus ? followup : key;
      const strike = attacks[attackKey];
      const eligible = eligibility(strike, 'own');

      abilities().forEach(({abbr, score, mod, save}, index) => {
        const tile = abilityTiles[index];
        tile.score.textContent = abbr + ' ' + score;
        tile.check.textContent = 'Test ' + signed(mod);
        tile.save.textContent = 'JDS ' + signed(save);
      });
      $('cockpitVisionStatus').textContent = s.vision.active ? 'Active · ' + s.vision.target : 'Action · Concentration';

      for (const card of cards) {
        const cardKey = card.dataset.weaponCard;
        const row = attacks[cardKey];
        const unavailable = row.ranged && !available.includes(cardKey);
        const selected = cardKey === key;
        card.disabled = unavailable || !!s.pending;
        card.setAttribute('aria-pressed', String(selected));
        card.querySelector('[data-weapon-bonus]').textContent = signed(row.bonus - (row.ranged && s.sharpshooter ? 5 : 0));
        card.querySelector('[data-weapon-state]').textContent = unavailable ? 'Non équipée' : selected ? 'Choisie' : '';
      }

      $('cockpitActiveWeapon').dataset.weapon = key;
      $('cockpitWeaponName').textContent = spec.name;
      $('cockpitWeaponDice').textContent = signed(spec.bonus - (sharp ? 5 : 0)) + ' · ' +
        spec.count + 'd' + spec.sides + signed(spec.mod + (sharp ? 10 : 0)) + ' ' + spec.type +
        (spec.extraPsychic ? ' + 1d' + spec.extraPsychic + ' psychiques' : '');
      $('cockpitWeaponProperties').textContent = art[key][1];
      const portraitPath = 'assets/weapons/premium-v1/' + art[key][0] + '.png';
      if (portrait.getAttribute('src') !== portraitPath) portrait.src = portraitPath;
      $('cockpitAmmo').hidden = !isRanged;
      $('sharpshooterToggle').hidden = !isRanged;
      for (const pane of weaponPanes) pane.hidden = pane.dataset.weaponContext !== key;

      $('cockpitPsiDie').textContent = s.psiDie ? 'd' + s.psiDie : 'épuisé';
      $('cockpitHexCharges').textContent = s.hexCharges + ' / 5';
      for (const step of all('[data-hex-step]')) {
        step.disabled = Number(step.dataset.hexStep) < 0 ? s.hexCharges <= 0 : s.hexCharges >= 5;
      }
      for (const proxy of proxies) {
        const native = document.querySelector(proxy.dataset.nativeControl);
        const agonyUnavailable = native?.id === 'arsenalAgony' && s.linceul.state !== 'awakened';
        proxy.disabled = !!(s.pending || native?.disabled || agonyUnavailable);
        proxy.title = agonyUnavailable ? 'Nécessite le Linceul éveillé' :
          native?.title || (proxy.disabled ? 'Ressource ou action indisponible' : '');
        if (native?.id === 'arsenalAgony') proxy.setAttribute('aria-pressed', native.getAttribute('aria-pressed') || 'false');
      }

      $('sneakBadge').textContent = !ready ? 'Consommée' : armed ? 'Armée' : eligible ? 'Éligible' : 'Disponible · condition manquante';
      $('sneakBadge').dataset.state = !ready ? 'spent' : armed ? 'armed' : eligible ? 'eligible' : 'available';
      $('armSneak').hidden = !ready;
      $('armSneak').disabled = !!s.pending;
      $('armSneak').textContent = armed ? 'Désarmer' : 'Armer';
      $('armSneak').setAttribute('aria-pressed', String(armed));
      const reactionSneak = $('cockpitReactionSneak');
      const usedForReaction = s[bucket('reaction')];
      reactionSneak.disabled = !!s.pending;
      reactionSneak.textContent = usedForReaction ? 'Restaurer la sournoise de ce tour' :
        s.sneakArmed ? 'Désarmer la sournoise' : 'Armer la sournoise';
      reactionSneak.setAttribute('aria-pressed',String(!usedForReaction && s.sneakArmed));
      $('restoreSneak').hidden = ready;
      $('restoreSneak').disabled = !!s.pending;
      $('sneakStatus').textContent = armed && !eligible ? 'Condition manquante pour cette attaque' : '1 fois par tour · avantage ou allié proche';
      $('cockpitAdvantage').textContent = rollMode() === 'adv' ? 'Avantage effectif' : rollMode() === 'dis' ? 'Désavantage effectif' : 'Jet normal';
      $('cockpitFire').dataset.state = !s.fireBlade.ready ? 'spent' : s.fireBlade.armed ? 'armed' : 'ready';

      attack.dataset.attack = attackKey;
      attack.dataset.cost = strike.cost;
      attack.disabled = !!(s.pending || !s.economy[strike.cost] || depleted);
      attack.title = depleted ? 'Projectile épuisé' : s.pending ? 'Jet en cours' :
        !s.economy[strike.cost] ? (followup ? 'Action bonus déjà utilisée' : 'Action déjà utilisée') : '';
      const name = attackKey === 'psychic2' ? 'Seconde lame' : attackKey === 'kori' ? 'Kori' : strike.name;
      attack.firstElementChild.textContent = (isRanged ? 'Tirer' : 'Attaquer') + ' · ' + name;
      attack.lastElementChild.textContent = strike.cost === 'bonus'
        ? 'Action bonus · ' + signed(strike.bonus) + ' · ' + strike.count + 'd' + strike.sides +
          (strike.mod ? signed(strike.mod) : '') + ' ' + strike.type
        : [projectile?.name, depleted && 'Épuisé', armed && 'Sournoise armée', fire && 'Feu Caché']
          .filter(Boolean).join(' · ');

    }

    return { render, menu, close };
  }

  window.RufusCockpit = { bind, activeWeapon };
})();
