/* RPG Connect compact cockpit V1 — native adapters, no game-state schema changes. */
(()=>{
'use strict';
const q=(s,r=document)=>r.querySelector(s), api=window.CompanionAPI, bridge=window.__CompanionBridge;
if(!api||!bridge)return;
const gold='assets/icons/gold/v1.0.1/webp/actions/';
const short='short-rest.webp',long='long-rest.webp',attack='attack.webp';
let menu=null,anchor=null,confirmedRest=null;
const el=(tag,cls,label)=>{const n=document.createElement(tag);n.className=cls||'';if(label)n.textContent=label;return n};
function close(focus=false){if(!menu)return;menu.remove();menu=null;anchor?.setAttribute('aria-expanded','false');if(focus)anchor?.focus({preventScroll:true});anchor=null;}
function open(btn,items){
 close();anchor=btn;menu=el('div','cc-compact-dropdown');menu.id='turn-command-dropdown';menu.setAttribute('role','group');menu.setAttribute('aria-label',btn.getAttribute('aria-label')||btn.textContent);
 for(const {label,icon,action,disabled} of items){const b=el('button');b.type='button';b.disabled=!!disabled;if(icon){const img=el('img');img.src=gold+icon;img.alt='';b.append(img)}b.append(document.createTextNode(label));b.onclick=()=>{close();action?.()};menu.append(b)}
 document.body.append(menu);btn.setAttribute('aria-expanded','true');
 const r=btn.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight;
 menu.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left))+'px';menu.style.top=(r.bottom+h+8<=innerHeight?r.bottom+4:Math.max(8,r.top-h-4))+'px';
 menu.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
}
document.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target)&&!anchor?.contains(e.target))close()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu){e.preventDefault();close(true)}},true);
window.addEventListener('resize',()=>close());
function rest(btn,targets){open(btn,[{label:'Repos court',icon:short,action:()=>confirm('short')},{label:'Repos long',icon:long,action:()=>confirm('long')}]);
 function confirm(kind){open(btn,[{label:'Confirmer le repos '+(kind==='short'?'court':'long'),icon:kind==='short'?short:long,action:()=>{confirmedRest=kind;try{targets[kind]?.click()}finally{confirmedRest=null}}},{label:'Annuler',action:()=>{}}])}
}
function manualAllowed(){return !window.RPGConnect?.getStatus()?.controlled&&!window.RPGHealth?.authoritative()}
function reaction(btn){
 const ready=api.getState().turn.reaction===true,manual=manualAllowed(),can=window.RPGReactions?.available();
 const items=[];
 if(ready){
  for(const c of window.RPGOpportunityConfig||[]){const node=q(c.selector);if(node)items.push({label:c.label,icon:attack,disabled:!can||node.disabled,action:()=>q(c.selector)?.click()})}
  if(manual)items.push({label:'Dépenser manuellement',icon:attack,disabled:!can,action:()=>window.RPGReactions.setAvailable(false)});
 }else items.push({label:'Restaurer la réaction',icon:attack,action:()=>manual?window.RPGReactions.setAvailable(true):window.RPGCorrections?.request('reaction',true,'Restitution de la réaction')});
 if(!items.length)items.push({label:ready?'Aucune réaction disponible':'Réaction dépensée',disabled:true});
 open(btn,items);
}
const conditionNames=['À terre','Agrippé','Assourdi','Aveuglé','Charmé','Effrayé','Empoisonné','Entravé','Étourdi','Incapable d’agir','Inconscient','Invisible','Paralysé','Pétrifié'];
const settings=q('[data-combat-saves]'), controls=settings?.querySelector('div');
const dlg=el('dialog','cc-compact-effects');dlg.setAttribute('aria-label','États et effets');const header=el('header');header.append(el('h2','','États et effets'));
const exit=el('button','','Fermer');exit.type='button';exit.onclick=()=>dlg.close();header.append(exit);
const active=el('p','cc-compact-active'), field=el('fieldset');field.append(el('legend','','États personnels'));
for(const name of conditionNames){const label=el('label'),check=el('input');check.type='checkbox';check.dataset.compactCondition=name;label.append(check,document.createTextNode(name));field.append(label)}
const apply=el('button','','Appliquer les états');apply.type='button';
const effects=el('fieldset');effects.append(el('legend','','Modificateurs de jet'));
if(controls)effects.append(controls);
dlg.append(header,active,field,apply,effects);document.body.append(dlg);
settings?.classList.add('cc-compact-legacy-effects');
function updateEffects(){
 const s=api.getState(),status=s.statuses||[];
 const list=[...status,...(s.concentration?['Concentration : '+s.concentration]:[])];
 active.textContent=list.length?list.join(' · '):'Aucun état actif';
 const manual=manualAllowed();
 for(const c of field.querySelectorAll('input')){c.checked=(bridge.read().rpgTableConditions||[]).includes(c.dataset.compactCondition);c.disabled=!manual}
 apply.disabled=!manual;
}
apply.onclick=()=>{
 if(!manualAllowed())return;
 const chosen=[...field.querySelectorAll('input:checked')].map(c=>c.dataset.compactCondition);
 if(!window.RPGConnect?.setOwnConditions?.(chosen)){
  bridge.read().rpgTableConditions=chosen;bridge.healthRefresh?.();api.sync();
 }
 updateEffects();syncEffects();
};
let effectButton=null;
function syncEffects(){if(!effectButton)return;const s=api.getState();const count=(s.statuses||[]).length+(s.concentration?1:0)+[...effects.querySelectorAll('input')].filter(c=>c.checked).length;
 const label=q('.cc-turn-state',effectButton);const next=count?count+' actif'+(count>1?'s':''):'Aucun';if(label.textContent!==next)label.textContent=next;effectButton.classList.toggle('is-active',count>0)}
function showEffects(){updateEffects();dlg.showModal()}
effects.addEventListener('change',syncEffects);window.addEventListener('rpg-table:context',()=>queueMicrotask(syncEffects));window.addEventListener('rpg-table:mode',()=>queueMicrotask(syncEffects));api.subscribe(syncEffects);
dlg.addEventListener('close',()=>effectButton?.focus({preventScroll:true}));
const media=matchMedia('(prefers-reduced-motion: reduce)'),key='cc-combat-fx:v1:'+bridge.id;
let fxPref='cinematic';try{const p=localStorage.getItem(key);if(['cinematic','light','off'].includes(p))fxPref=p}catch{}
const enabled=()=>!media.matches&&fxPref!=='off';
function updateFx(){document.documentElement.dataset.compactFx=!enabled()?'off':fxPref==='light'||(navigator.deviceMemory>0&&navigator.deviceMemory<=4)?'light':'cinematic'}
function setFx(value){if(!['cinematic','light','off'].includes(value))return;fxPref=value;try{localStorage.setItem(key,value)}catch{}updateFx()}
updateFx();media.addEventListener('change',updateFx);
const panel=q('.rpg-connect-panel');
if(panel){const pref=el('details','cc-compact-visual');pref.append(el('summary','','Préférences visuelles'));const label=el('label','','Animations de combat');const select=el('select');select.setAttribute('aria-label','Animations de combat');for(const [v,t] of [['cinematic','Cinématiques'],['light','Discrètes'],['off','Désactivées']]){const opt=el('option','',t);opt.value=v;select.append(opt)}select.value=fxPref;select.onchange=()=>setFx(select.value);label.append(select);pref.append(label);panel.append(pref)}
window.CompanionCompact={enabled,preference:()=>fxPref,setFx,consumeRestConfirmation:kind=>{if(confirmedRest!==kind)return false;confirmedRest=null;return true}};
function boot(){
 const bar=q('#cc-turnbar-standard');if(!bar)return setTimeout(boot,100);
 bar.dataset.compact='1';
 const restCells=[...bar.querySelectorAll('.cc-turn-rest')],r=restCells[0];
 const cfg=bridge.id==='rufus'?{short:'#quickShortRestBtn',long:'#quickLongRestBtn'}:bridge.id==='brackmard'||bridge.id==='nans'?{short:'.turnbar .restquick:not(.long)',long:'.turnbar .restquick.long'}:{short:'#shortRest',long:'#longRest'};
 // Preserve native button handlers, including resource constraints and connection guards.
 const targets={short:q(cfg.short),long:q(cfg.long)};
 if(r&&targets.short&&targets.long){r.querySelector('.cc-turn-label').textContent='Repos';r.setAttribute('aria-label','Repos');r.setAttribute('aria-haspopup','true');r.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();rest(r,targets)},true);restCells.slice(1).forEach(b=>b.hidden=true)}
 const react=q('.cc-turn-reaction',bar);if(react){react.classList.remove('passive');react.setAttribute('aria-label','Réaction');react.setAttribute('aria-haspopup','true');react.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();reaction(react)},true)}
 effectButton=el('button','cc-turn-cell cc-turn-effects');effectButton.type='button';effectButton.setAttribute('aria-haspopup','dialog');effectButton.setAttribute('aria-label','États et effets');effectButton.innerHTML='<span class="cc-turn-icon"><img class="ds-icon" alt="" src="assets/icons/shared/v1.0.0/action.concentration.png"></span><span class="cc-turn-label">États et effets</span><span class="cc-turn-state"></span>';effectButton.onclick=showEffects;
 const anchor=q('.cc-turn-conc',bar)||q('.cc-turn-damage',bar);
 const tablet=matchMedia('(min-width:1000px) and (orientation:landscape)');
 const place=()=>{const vitals=q('.top>.vitals');if(tablet.matches&&vitals)vitals.append(effectButton);else anchor.after(effectButton);};
 place();tablet.addEventListener('change',place);
 const finish=q('.cc-turn-next',bar);if(finish)bar.append(finish);
 syncEffects();
 // Keep native opportunities accessible through the menu or Group quick actions, not a second toolbar button.
 document.body.classList.add('cc-compact-ready');
 // Mobile has the native turn bar; keep an effects access point there.
 const mobile=el('button','cc-compact-mobile-effects','États et effets');mobile.type='button';mobile.onclick=showEffects;if(settings)settings.after(mobile);
}
boot();
})();
