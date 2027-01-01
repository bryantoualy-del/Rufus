(()=>{'use strict';

const KEY='rufus-companion-v3:3';
const BACKUP=KEY+':backup';
const OLD_COMBAT='rufus-combat-v3';
const MAX_JOURNAL=250;
const MAX_HISTORY=24;
const ammo=window.RufusAmmo;
let renderAmmo=()=>{};
let cockpit;
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0));
const die=n=>Math.floor(Math.random()*n)+1;
const dice=(count,sides)=>Array.from({length:count},()=>die(sides));
const sum=a=>a.reduce((x,y)=>x+y,0);
const fmt=n=>n>=0?'+'+n:String(n);
const now=()=>new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
const clone=x=>JSON.parse(JSON.stringify(x));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const defaultItems=[
  {name:'Veille-songe',category:'equipment',qty:1,note:'Dague +2 · +9 toucher · 1d4+5 perforants +1d6 psychiques · +4 CON (max 20) · Rêve lucide.',image:'',icon:'blade',equipped:true},
  {name:'Dague kori',category:'equipment',qty:1,note:'Dague légère · +7 au toucher · attaque bonus après Veille-songe.',image:'',icon:'blade',equipped:true},
  {name:'Hexen Blade',category:'equipment',qty:1,note:'+8 · 1d6+4 · 5 charges · illusions DD15.',image:'',icon:'blade',equipped:true},
  {name:'Arbalète légère duergar',category:'equipment',qty:1,note:'24/96 m · munitions · chargement · deux mains.',image:'',icon:'bow',equipped:true},
  {name:'Arc standard',category:'equipment',qty:1,note:'Carquois de 30 flèches.',image:'',icon:'bow',equipped:true},
  {name:'Armure de cuir',category:'equipment',qty:1,note:'CA 14 avec DEX 16.',image:'',icon:'armor',equipped:true},
  {name:'Linceul du Jugement Noir',category:'equipment',qty:1,note:'Vestige · cuir clouté · Dormant CA16 / Éveillé CA17.',image:'',icon:'raven',equipped:false},
  {name:'Chaussons araignée',category:'equipment',qty:1,note:'Mobilité · propriété exacte à valider.',image:'',icon:'boots',equipped:true},
  {name:'Collier de résistance nécrotique',category:'equipment',qty:1,note:'Résistance aux dégâts nécrotiques.',image:'',icon:'amulet',equipped:true},
  {name:'Bague d’échange d’apparence',category:'misc',qty:1,note:'Paire liée à Kentaro · paramètres exacts à valider.',image:'',icon:'ring',equipped:false},
  {name:'Globe flottant',category:'misc',qty:1,note:'Objet utilitaire.',image:'',icon:'globe',equipped:false},
  {name:'Sac sans fond',category:'misc',qty:1,note:'Contenant extradimensionnel.',image:'',icon:'bag',equipped:false},
  {name:'Statuette d’éléphant',category:'misc',qty:1,note:'Objet narratif · effet non documenté ici.',image:'',icon:'elephant',equipped:false},
  {name:'Accessoires de déguisement',category:'misc',qty:1,note:'Maîtrise.',image:'',icon:'disguise',equipped:false},
  {name:'Matériel de contrefaçon',category:'misc',qty:1,note:'Maîtrise.',image:'',icon:'disguise',equipped:false},
  {name:'Kit d’empoisonneur',category:'misc',qty:1,note:'Poison & infiltration.',image:'',icon:'poison',equipped:false},
  {name:'Sérum de vérité',category:'consumable',qty:1,note:'Consommable.',image:'',icon:'poison',equipped:false},
  {name:'Venin de vipère à tête noire',category:'consumable',qty:1,note:'Poison.',image:'',icon:'poison',equipped:false},
  {name:'Carreaux d’arbalète',category:'consumable',qty:20,note:'Munitions.',image:'',icon:'ammo',equipped:false},
  {name:'Flèches',category:'consumable',qty:30,note:'Munitions.',image:'',icon:'ammo',equipped:false}
];
const inventoryIcons={auto:'actions.use-object',blade:'actions.attack',raven:'actions.use-object',armor:'statistics.armor-class',bow:'actions.attack',poison:'poison',ring:'actions.use-object',boots:'statistics.speed',amulet:'actions.use-object',bag:'nav.inventory',globe:'actions.use-object',elephant:'actions.use-object',disguise:'actions.use-object',ammo:'actions.attack',misc:'actions.use-object'};
const inventoryCategoryLabels={equipment:'Équipement',misc:'Objet',consumable:'Consommable'};

function defaults(){
  return {
    schema:3,equipmentRevision:1,hp:80,maxHp:80,tempHp:0,turn:1,round:1,turnDamage:0,
    economy:{action:true,bonus:true,reaction:true,move:true},
    concentration:null,rollMode:'normal',socialMode:'normal',
    conditions:{allyAdjacent:false,agony:false},
    sneakOwn:false,sneakReaction:false,sneakArmed:false,psychicFollowup:false,physicalFollowup:false,sharpshooter:false,
    lucky:3,hexCharges:5,psiDie:10,psiReconstitutionReady:true,psiKnackLast:'',psiWhispersLast:'',
    fireBlade:{ready:true,armed:false},
    woundReady:true,invisibilityReady:true,
    vision:{active:false,target:'',uses:0,wisPenalty:0},
    linceul:{state:'unequipped',judgment:true,lastBreath:true,ravenShadow:2,pilgrim:true},
    ravenMemoryBonus:false,
    pending:null,
    inventory:clone(defaultItems),inventoryTab:'equipment',ammo:ammo.normalize(),
    notes:'',notesPreview:false,journal:[],history:[],
    ui:{view:'combat',activeWeapon:'veille',socialTab:'skills',subtabs:{arsenal:'psi',journal:'mechanics'}}
  };
}
let S=defaults();
let storageBlocked=false;
let migrated=false;

function sanitizeItem(i){
  return {
    name:String(i?.name||'Objet').slice(0,120),
    category:['equipment','misc','consumable'].includes(i?.category)?i.category:'misc',
    qty:clamp(parseInt(i?.qty??1,10),0,999),
    note:String(i?.note||'').slice(0,3000),
    image:/^(https:\/\/|data:image\/)/.test(String(i?.image||''))?String(i.image).slice(0,350000):'',
    icon:Object.prototype.hasOwnProperty.call(inventoryIcons,String(i?.icon||'auto'))?String(i?.icon||'auto'):'auto',
    equipped:!!(i?.equipped??i?.active),
    ...(/^(bolt|arrow|explosive|fire|lightning|poison|custom-[a-z0-9-]{1,53})$/.test(i?.ammoId||'')?{ammoId:i.ammoId}:{})
  };
}
function veilleWorn(inventory){return Array.isArray(inventory)&&inventory.some(i=>i.name?.trim().toLocaleLowerCase('fr')==='veille-songe'&&i.equipped&&Number(i.qty)>0)}
function syncVeilleHp(state){
  const desired=veilleWorn(state.inventory)?80:58;
  const current=Number(state.maxHp)||desired;
  if(current===desired){state.maxHp=desired;state.hp=clamp(state.hp,0,desired);return}
  // Retirer les PV accordés par la CON sans restaurer les PV déjà perdus.
  const hp=Number(state.hp)||0;
  state.hp=hp>0?clamp(hp+desired-current,0,desired):0;
  state.maxHp=desired;
}
// V3.2 loadout migration, scoped to the existing Standard Bow only.
// Once migrated, preserve later manual equipment choices; do not recreate a removed item.
function equipStandardBow(state){
  const bow=state.inventory.find(i=>i.name.trim().toLocaleLowerCase('fr')==='arc standard'&&i.category==='equipment'&&Number(i.qty)>0);
  if(bow)bow.equipped=true;
  state.equipmentRevision=1;
}
function normalize(x){
  const d=defaults();
  if(!x||typeof x!=='object')return d;
  const o={...d,...x};
  o.schema=3;const previousMax=[53,58,80].includes(Number(x.maxHp))?Number(x.maxHp):58;const adjustedHp=Number(x.hp??previousMax);o.maxHp=80;o.hp=clamp(adjustedHp>0?adjustedHp+80-previousMax:0,0,80);if(previousMax===53&&Number(x.psiDie)===8)o.psiDie=10;o.tempHp=clamp(o.tempHp,0,999);
  o.turn=Math.max(1,parseInt(o.turn,10)||1);o.round=Math.max(1,parseInt(o.round,10)||1);o.turnDamage=Math.max(0,Number(o.turnDamage)||0);
  o.physicalFollowup=x.physicalFollowup===true;
  o.sneakArmed=x.sneakArmed===true;
  o.economy={...d.economy,...(o.economy||{})};
  o.conditions={...d.conditions,...(o.conditions||{})};delete o.conditions.targetNotActed;delete o.conditions.surprised;
  o.fireBlade={...d.fireBlade,...(o.fireBlade||{})};
  o.vision={...d.vision,...(o.vision||{})};
  o.linceul={...d.linceul,...(o.linceul||{})};
  if(!['unequipped','dormant','awakened'].includes(o.linceul.state))o.linceul.state='unequipped';
  if(!['normal','adv','dis'].includes(o.rollMode))o.rollMode='normal';
  if(!['normal','adv','dis'].includes(o.socialMode))o.socialMode='normal';
  if(!['equipment','misc','consumable'].includes(o.inventoryTab))o.inventoryTab='equipment';
  o.lucky=clamp(o.lucky,0,3);o.hexCharges=clamp(o.hexCharges,0,5);
  o.psiDie=[0,4,6,8,10].includes(Number(o.psiDie))?Number(o.psiDie):10;
  o.psiReconstitutionReady=o.psiReconstitutionReady!==false;o.psiKnackLast=String(o.psiKnackLast||'').slice(0,180);o.psiWhispersLast=String(o.psiWhispersLast||'').slice(0,180);
  o.ui={...d.ui,...(o.ui||{}),subtabs:{...d.ui.subtabs,...(o.ui?.subtabs||{})}};
  if(!['combat','arsenal','social','journal'].includes(o.ui.view))o.ui.view='combat';
  if(!['skills','abilities','inventory','rp'].includes(o.ui.socialTab))o.ui.socialTab='skills';
  delete o.ui.subtabs.combat;
  o.ammo=ammo.normalize(o.ammo);
  if(!['psi','hexen','linceul','powers'].includes(o.ui.subtabs.arsenal))o.ui.subtabs.arsenal='psi';
  if(!['mechanics','notes','backup'].includes(o.ui.subtabs.journal))o.ui.subtabs.journal='mechanics';
  o.inventory=Array.isArray(o.inventory)?o.inventory.slice(0,200).map(sanitizeItem):clone(defaultItems);o.inventory=o.inventory.filter(i=>i.name.trim().toLocaleLowerCase('fr')!=='dague spectrale');if(!o.inventory.some(i=>i.name.trim().toLocaleLowerCase('fr')==='veille-songe'))o.inventory.unshift(clone(defaultItems[0]));syncVeilleHp(o);
  if(x.equipmentRevision!==1)equipStandardBow(o);
  o.notes=String(o.notes||'').slice(0,150000);
  o.journal=Array.isArray(o.journal)?o.journal.slice(0,MAX_JOURNAL):[];
  o.history=Array.isArray(o.history)?o.history.slice(-MAX_HISTORY):[];if(o.pending?.kind==='attack'&&o.pending.key==='spectral')o.pending=null;
  return o;
}
function migrateLegacy(){
  const n=defaults();
  try{
    const raw=localStorage.getItem(OLD_COMBAT);
    if(raw){
      const old=JSON.parse(raw);const s=old?.state||old;
      if(s&&typeof s==='object'){
        n.hp=clamp(Number(s.hp??53)>0?Number(s.hp??53)+27:0,0,80);n.tempHp=clamp(s.tempHp??0,0,999);
        n.lucky=clamp(s.luck??3,0,3);n.hexCharges=clamp(s.hex??5,0,5);
        n.woundReady=s.wound!==false;n.invisibilityReady=s.invis!==false;
        n.psiDie=[0,4,6,8,10].includes(Number(s.psi))?Math.min(10,Number(s.psi)+2):10;
        if(['awakened','dormant'].includes(s.linceul))n.linceul.state=s.linceul;
        if(Array.isArray(old.log))n.journal=old.log.slice(0,80).map((t,i)=>({id:'legacy-'+i,time:'—',title:'Ancien journal',detail:String(t).slice(0,1200)}));
      }
    }
  }catch{}
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(k&&k.startsWith('companion-v3:rufus:')){
        const x=JSON.parse(localStorage.getItem(k)||'{}');
        if(Array.isArray(x.items)&&x.items.length)n.inventory=x.items.map(sanitizeItem);
        if(typeof x.notes==='string'&&x.notes)n.notes=x.notes.slice(0,150000);
        break;
      }
    }
  }catch{}
  n.inventory=n.inventory.filter(i=>i.name.trim().toLocaleLowerCase('fr')!=='dague spectrale');if(!n.inventory.some(i=>i.name.trim().toLocaleLowerCase('fr')==='veille-songe'))n.inventory.unshift(clone(defaultItems[0]));equipStandardBow(n);migrated=true;return n;
}
function load(){
  try{
    const raw=localStorage.getItem(KEY);
    const previous=raw?JSON.parse(raw):null;
    S=raw?normalize(previous):migrateLegacy();
    if((!raw&&migrated)||(previous&&previous.equipmentRevision!==1))save();
  }catch(e){storageBlocked=true;CompanionStorage.block(KEY);S=defaults();console.warn('Rufus save unreadable; preserving existing storage.',e);}
}
function save(){
  if(storageBlocked)return false;
  try{if(!CompanionStorage.write(KEY,JSON.stringify(S))){$('#saveStatus')&&($('#saveStatus').textContent='Non sauvegardé');return false;}queueMicrotask(()=>window.CompanionAPI?.sync());$('#saveStatus')&&($('#saveStatus').textContent='Sauvegardé · '+now());return true;}
  catch(e){storageBlocked=true;$('#saveStatus')&&($('#saveStatus').textContent='Stockage indisponible');toast('Stockage local indisponible — exportez les données.');return false;}
}
function combatSnapshot(){
  return {
    hp:S.hp,maxHp:S.maxHp,tempHp:S.tempHp,turn:S.turn,round:S.round,turnDamage:S.turnDamage,economy:clone(S.economy),
    concentration:S.concentration?clone(S.concentration):null,rollMode:S.rollMode,conditions:clone(S.conditions),
    sneakOwn:S.sneakOwn,sneakReaction:S.sneakReaction,sneakArmed:S.sneakArmed,psychicFollowup:S.psychicFollowup,physicalFollowup:S.physicalFollowup,sharpshooter:S.sharpshooter,
    lucky:S.lucky,hexCharges:S.hexCharges,psiDie:S.psiDie,psiReconstitutionReady:S.psiReconstitutionReady,psiKnackLast:S.psiKnackLast,psiWhispersLast:S.psiWhispersLast,fireBlade:clone(S.fireBlade),woundReady:S.woundReady,
    invisibilityReady:S.invisibilityReady,vision:clone(S.vision),linceul:clone(S.linceul),ravenMemoryBonus:S.ravenMemoryBonus,
    pending:S.pending?clone(S.pending):null,inventory:clone(S.inventory),journalLength:S.journal.length,journalHeadId:S.journal[0]?.id||null,journalTail:clone(S.journal.slice(-5))
  };
}
function pushHistory(includeAmmo=false){
  const snapshot=combatSnapshot();
  if(includeAmmo)snapshot.ammo=clone(S.ammo);
  S.history.push(snapshot);
  if(S.history.length>MAX_HISTORY)S.history.shift();
}
let lastRibbonEventId='';
function logEvent(title,detail=''){
  S.journal.unshift({id:Date.now()+'-'+Math.random().toString(36).slice(2,7),time:now(),title:String(title).slice(0,120),detail:String(detail).slice(0,1200)});
  if(S.journal.length>MAX_JOURNAL)S.journal.length=MAX_JOURNAL;
}
function resultRibbonTone(title,detail){const t=String(title||'').toLowerCase(),x=t+' '+String(detail||'').toLowerCase();if(t==='dégâts reçus'||/pv perdus|pv perdu/.test(x))return'damage';if(t==='soins reçus'||/pv récupérés|pv rendus/.test(x))return'heal';if(/ratée|raté|échec|déjà|aucun|aucune|indisponible|épuis|impossible|invalide|terminée|terminé|annul/.test(x))return'neutral';return'info'}
function companionRestConfirm(kind,detail,apply){
 if(window.CompanionCompact?.consumeRestConfirmation(kind)){apply();return;}
 let d=document.getElementById('companionRestConfirm');
 if(!d){
  let s=document.createElement('style');s.id='companionRestConfirmStyle';s.textContent=`
dialog.companion-rest-confirm{--rest-accent:#9d74d6;width:min(480px,calc(100% - 24px));max-height:calc(100dvh - 32px);padding:20px;border:1px solid var(--rest-accent);border-radius:20px;background:linear-gradient(150deg,#222832,#10141a);color:#f4f6f8;box-shadow:0 25px 90px #000,0 0 35px color-mix(in srgb,var(--rest-accent) 24%,transparent);text-align:center}
dialog.companion-rest-confirm::backdrop{background:#030508dc;backdrop-filter:blur(8px)}
.companion-rest-kicker{color:var(--rest-accent);font-size:.72rem;font-weight:900;letter-spacing:.14em;text-transform:uppercase}
.companion-rest-symbol{font:800 clamp(2.4rem,9vw,4.2rem)/1 Georgia,serif;color:#f8fbff;text-shadow:0 0 26px color-mix(in srgb,var(--rest-accent) 58%,transparent);margin:9px 0 5px}
.companion-rest-question{margin:8px 0 3px;font:700 1.18rem Georgia,serif;color:#f5f7f9}
.companion-rest-detail{margin:9px auto 15px;max-width:400px;color:#bcc5ce;font-size:.86rem;line-height:1.48}
.companion-rest-actions{display:grid;grid-template-columns:1fr;gap:9px}
.companion-rest-actions button{min-height:50px;border-radius:11px;font-weight:900;padding:9px 12px}
.companion-rest-go{border:1px solid var(--rest-accent);background:linear-gradient(135deg,color-mix(in srgb,var(--rest-accent) 58%,#18202a),color-mix(in srgb,var(--rest-accent) 82%,#27303a));color:#fff;box-shadow:0 0 20px color-mix(in srgb,var(--rest-accent) 20%,transparent)}
.companion-rest-cancel{border:1px solid #4b535d;background:#20262d;color:#cbd2d9}
`;document.head.appendChild(s);
  d=document.createElement('dialog');d.id='companionRestConfirm';d.className='companion-rest-confirm';d.innerHTML='<div class="companion-rest-kicker">Récupération</div><div class="companion-rest-symbol"></div><p class="companion-rest-question"></p><div class="companion-rest-detail"></div><div class="companion-rest-actions"><button class="companion-rest-go" type="button"></button><button class="companion-rest-cancel" type="button">Annuler</button></div>';document.body.appendChild(d);
  d.querySelector('.companion-rest-cancel').onclick=()=>d.close();
  d.addEventListener('click',e=>{if(e.target===d)d.close()});
  d.querySelector('.companion-rest-go').onclick=()=>{let fn=d._restApply;d._restApply=null;d.close();if(fn)fn()};
 }
 let isLong=kind==='long';d.querySelector('.companion-rest-symbol').innerHTML=window.RufusAssets.html(isLong?'actions.long-rest':'actions.short-rest');d.querySelector('.companion-rest-question').textContent=isLong?'Effectuer un repos long ?':'Effectuer un repos court ?';d.querySelector('.companion-rest-detail').textContent=detail;d.querySelector('.companion-rest-go').textContent=isLong?'Confirmer le repos long':'Confirmer le repos court';d._restApply=apply;if(!d.open)d.showModal();
}
function renderResultRibbon(){
  const ribbon=$('#resultRibbon');if(!ribbon)return;
  const e=S.journal[0];
  $('#resultRibbonTitle').textContent=e?e.title:'Dernier résultat';
  $('#resultRibbonText').textContent=e?(e.detail||e.time):'Prêt · les détails complets sont dans Journal / Notes.';
  ribbon.classList.remove('tone-neutral','tone-damage','tone-heal');
  const tone=e?resultRibbonTone(e.title,e.detail):'info';if(tone!=='info')ribbon.classList.add('tone-'+tone);
  $('#ribbonUndo').disabled=!S.history.length;
  if(e&&e.id!==lastRibbonEventId){
    lastRibbonEventId=e.id;ribbon.classList.remove('pop');void ribbon.offsetWidth;ribbon.classList.add('pop');
    setTimeout(()=>ribbon.classList.remove('pop'),420);
  }
}
function commit(title,detail,mutate,fx,includeAmmo=false){
  pushHistory(includeAmmo);mutate();logEvent(title,detail);save();render();if(fx)playFx(fx,title);
}
function abilityFeedback(kind,label,value,detail){
  const event=S.journal[0];
  if(event)window.CompanionResultFocus?.showEffect?.({eventId:event.id,title:event.title,kind,label,value,detail:detail||event.detail});
}
function beginPendingTransaction(){
  const p=S.pending;if(!p)return;
  p.undoBefore=clone(S.history[S.history.length-1]);
  p.undoToken=Date.now()+'-'+Math.random().toString(36).slice(2);
  S.history[S.history.length-1].undoToken=p.undoToken;
  save();
}
function resolvePendingHistory(p){
  const index=p.undoToken?S.history.findIndex(x=>x.undoToken===p.undoToken):S.history.findLastIndex(x=>!x.pending);
  const before=p.undoBefore||S.history[index]||combatSnapshot();
  if(index>=0)S.history.splice(index);
  S.history.push(before);
  if(S.history.length>MAX_HISTORY)S.history.shift();
}
function undo(){
  if(S.pending?.undoBefore)resolvePendingHistory(S.pending);
  const snap=S.history.pop();
  if(!snap)return toast('Aucune action mécanique à annuler.');
  const remaining=S.history;
  Object.assign(S,{
    hp:snap.hp,maxHp:snap.maxHp||S.maxHp,tempHp:snap.tempHp,turn:snap.turn,round:snap.round,turnDamage:snap.turnDamage,economy:snap.economy,
    concentration:snap.concentration,rollMode:snap.rollMode,conditions:snap.conditions,sneakOwn:snap.sneakOwn,
    sneakReaction:snap.sneakReaction,sneakArmed:snap.sneakArmed===true,psychicFollowup:snap.psychicFollowup,physicalFollowup:!!snap.physicalFollowup,sharpshooter:snap.sharpshooter,lucky:snap.lucky,
    hexCharges:snap.hexCharges,psiDie:snap.psiDie,psiReconstitutionReady:snap.psiReconstitutionReady,psiKnackLast:snap.psiKnackLast,psiWhispersLast:snap.psiWhispersLast,fireBlade:snap.fireBlade,woundReady:snap.woundReady,
    invisibilityReady:snap.invisibilityReady,vision:snap.vision,linceul:snap.linceul,ravenMemoryBonus:snap.ravenMemoryBonus,
    pending:snap.pending,inventory:snap.inventory||S.inventory,ammo:snap.ammo?ammo.normalize(snap.ammo):S.ammo
  });syncVeilleHp(S);
  if(snap.journalLength===0)S.journal=[];
  else if(snap.journalHeadId){
    const idx=S.journal.findIndex(e=>e.id===snap.journalHeadId);
    if(idx>=0){
      S.journal=S.journal.slice(idx);
      if(S.journal.length<snap.journalLength){
        const existing=new Set(S.journal.map(e=>e.id));
        for(const old of snap.journalTail||[])if(!existing.has(old.id))S.journal.push(old);
      }
      if(S.journal.length>snap.journalLength)S.journal.length=snap.journalLength;
    }else S.journal=S.journal.slice(-snap.journalLength);
  }else S.journal=S.journal.slice(-snap.journalLength);
  S.history=remaining;save();render();
  window.CompanionResultFocus?.syncHistory?.();
  toast('Dernière action restaurée.');
}

function toast(msg){
  const el=$('#toast');if(!el)return;el.textContent=msg;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),2600);
}
function playFx(kind,label,duration){
  const stage=$('#fxStage');if(!stage||window.CompanionCompact?.enabled()===false||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const kinds=String(kind||'raven').trim().split(/\s+/).filter(Boolean);
  stage.className='fx-stage '+kinds.join(' ');
  const labelNode=$('#fxLabel');if(labelNode)labelNode.textContent=label===undefined?'Rufus':label;
  stage.classList.toggle('no-label',label==='');
  const p=$('#fxParticles');p.innerHTML='';
  const add=(cls,style={})=>{const n=document.createElement('i');n.className=cls;for(const [k,v] of Object.entries(style))n.style.setProperty(k,v);p.appendChild(n);return n;};
  const cinematic=!!duration;
  stage.classList.toggle('cockpit-fx',cinematic);
  stage.style.setProperty('--cockpit-fx-time',(duration||1050)+'ms');
  const particles=cinematic?(kinds.includes('sneak')?18:10):kinds.includes('sneak')?30:kinds.includes('crit')?24:18;
  for(let i=0;i<particles;i++){const a=Math.random()*Math.PI*2,r=80+Math.random()*(kinds.includes('sneak')?390:270);add('fx-particle',{'--x':Math.cos(a)*r+'px','--y':Math.sin(a)*r+'px','--delay':(Math.random()*.12)+'s'});}
  if(kinds.includes('psychic'))for(let i=0;i<4;i++)add('fx-weapon-slash fx-psychic-slash',{'--rot':(-58+i*38)+'deg','--delay':(i*.045)+'s'});
  if(kinds.includes('hexen')){for(let i=0;i<4;i++){const rune=add('fx-rune',{'--rune-x':(32+i*12)+'%','--rune-y':(36+i%2*20)+'%'});rune.textContent=['◇','△','✧','⋄'][i];}}
  if(kinds.includes('dagger'))for(let i=0;i<3;i++)add('fx-weapon-slash fx-dagger-slash',{'--rot':(-72+i*72)+'deg','--delay':(i*.05)+'s'});
  if(kinds.includes('crossbow')){add('fx-bolt');add('fx-impact-ring');}
  if(kinds.includes('sneak')){for(let i=0;i<(cinematic?4:10);i++)add('fx-weapon-slash fx-sneak-slash',{'--rot':(-78+Math.random()*156)+'deg','--left':(36+Math.random()*28)+'%','--top':(39+Math.random()*22)+'%','--delay':(i*.035)+'s'});add('fx-sneak-ring');}
  if(kinds.includes('teleport'))for(let i=0;i<5;i++)add('fx-tele-ring',{'--size':(84+i*34)+'px','--delay':(i*.055)+'s'});
  if(kinds.includes('sneak-ready'))add('fx-ready-ring');
  stage.classList.remove('play');void stage.offsetWidth;
  clearTimeout(playFx.t);
  // Start the FX timer in the same task as the result delay. The layout flush
  // above restarts the animation without waiting for a throttled frame.
  stage.classList.add('play');
  playFx.t=setTimeout(()=>stage.classList.remove('play'),duration||(kinds.includes('sneak')?1450:1050));
}

function acInfo(){
  if(S.linceul.state==='awakened')return {ac:17,label:'Linceul éveillé'};
  if(S.linceul.state==='dormant')return {ac:16,label:'Linceul dormant'};
  return {ac:14,label:'Cuir'};
}
async function setConcentration(name,source=''){S.rpgConcentrationInstance=crypto.randomUUID();
  if(S.concentration&&S.concentration.name!==name){
    const ok=(await RPGDialogs.confirm('Mettre fin à « '+S.concentration.name+' » pour maintenir « '+name+' » ?'));
    if(!ok)return false;
  }
  S.concentration={name,source};
  S.vision.active=name==='Vision de la Vérité';
  return true;
}
function endConcentration(reason=''){
  if(!S.concentration)return;
  const old=S.concentration.name;
  commit('Concentration terminée',old+(reason?' · '+reason:''),()=>{S.concentration=null;S.vision.active=false;});
}
function applyHp(kind,n){
  if(!Number.isFinite(n)||n<=0)return;
  if(kind==='damage'){
    commit('Dégâts reçus',n+' dégâts',()=>{
      let remaining=n;const absorbed=Math.min(S.tempHp,remaining);S.tempHp-=absorbed;remaining-=absorbed;S.hp=clamp(S.hp-remaining,0,S.maxHp);
    },'raven');
    window.RPGConcentrationLocal?.damage(n);
    if(S.hp===0&&S.linceul.state!=='unequipped'&&S.linceul.judgment)toast('Jugement différé est prêt : Rufus reviendra à 1 PV au début de son prochain tour.');
  }else commit('Soins reçus',n+' PV',()=>{S.hp=clamp(S.hp+n,0,S.maxHp);},'raven');
}
async function changeHp(kind){const n=Number((await RPGDialogs.prompt(kind==='damage'?'Dégâts reçus :':'Soins reçus :','')));applyHp(kind,n)}
function bindHpInputs(){
  $('#hpInput').addEventListener('change',e=>{const v=clamp(e.target.value,0,53);commit('PV ajustés',S.hp+' → '+v,()=>{S.hp=v;});});
  const setTemp=e=>{const v=clamp(e.target.value,0,999);if(v===S.tempHp){render();return;}commit('PV temporaires',S.tempHp+' → '+v,()=>{S.tempHp=v;});};
  $('#tempHpInput').addEventListener('change',setTemp);
  $('#mobileTempHpInput').addEventListener('change',setTemp);
}

const attacks={
  veille:{name:'Veille-songe',bonus:9,count:1,sides:4,mod:5,type:'perforants',cost:'action',finesse:true,extraPsychic:6},
  kori:{name:'Dague kori',bonus:7,count:1,sides:4,mod:0,type:'perforants',cost:'bonus',finesse:true},
  psychic:{name:'Lame psychique',bonus:7,count:1,sides:6,mod:3,type:'psychiques',cost:'action',finesse:true,psychic:true},
  psychic2:{name:'Seconde lame psychique',bonus:7,count:1,sides:4,mod:3,type:'psychiques',cost:'bonus',finesse:true,psychic:true},
  hexen:{name:'Hexen Blade',bonus:8,count:1,sides:6,mod:4,type:'perforants',cost:'action',finesse:true},
  crossbow:{name:'Arbalète légère duergar',bonus:7,count:1,sides:8,mod:3,type:'perforants',cost:'action',ranged:true},
  bow:{name:'Arc standard',bonus:7,count:1,sides:6,mod:3,type:'perforants',cost:'action',ranged:true}
};
function equippedRanged(){
  return ['crossbow','bow'].filter(key=>S.inventory.some(item=>item.name===attacks[key].name&&item.equipped&&item.qty>0));
}
function controlledCombat(){return !!window.RPGConnect?.getStatus()?.controlled;}
function visionMatches(targetId=window.RPGConnect?.getStatus()?.target?.id){return !!S.vision.active&&(!window.RPGConnect?.getStatus()?.controlled||!!targetId&&S.vision.targetId===targetId);}
function effectiveRollMode(){
  const situAdv=visionMatches()||(window.RPGConnect?.getStatus()?.controlled?window.RufusCombat?.agonyEligible():S.conditions.agony)&&S.linceul.state==='awakened';
  const adv=S.rollMode==='adv'||situAdv,dis=S.rollMode==='dis';
  return adv&&dis?'normal':adv?'adv':dis?'dis':'normal';
}
function rollAttackD20(mode){
  const manual=clamp($('#manualRoll').value,0,20);
  if(manual>=1&&manual<=20)return {rolls:[manual],nat:manual,manual:true};
  const a=die(20);if(mode==='normal')return {rolls:[a],nat:a};
  const b=die(20);return {rolls:[a,b],nat:mode==='adv'?Math.max(a,b):Math.min(a,b)};
}
function sneakBucket(context){const table=window.RPGTable?.getContext();if(!table?.stale&&table?.session?.phase==='fight')return table.session.activeCharacterId==='rufus'&&(table.session.summonActor||'owner')==='owner'?'sneakOwn':'sneakReaction';const c=window.RPGHealth?.getContext();return context==='reaction'&&(!window.RPGConnect?.getStatus().controlled||c?.activeParticipantId!==c?.healthActorId)?'sneakReaction':'sneakOwn'}
function activeWeapon(){return window.RufusCockpit.activeWeapon(S,equippedRanged());}
function selectWeapon(key){
  if(S.pending||!attacks[key]||(attacks[key].ranged&&!equippedRanged().includes(key)))return;
  S.ui.activeWeapon=key;
  if(attacks[key].ranged)S.ammo.weapon=key;
  save();cockpit.render();renderAmmo();
}
function attackRollMode(){return window.RPGHealth?.weaponRollMode(effectiveRollMode())||effectiveRollMode();}
function sneakTurnStamp(){return S.rpgSneakTurnStamp||'local:'+S.turn;}
function sneakEligible(spec,context){
  if(!(spec.finesse||spec.ranged||spec.psychic))return false;
  if(attackRollMode()==='dis')return false;
  const used=S[sneakBucket(context)];
  if(used)return false;
  const advantage=attackRollMode()==='adv';
  return advantage||S.conditions.allyAdjacent;
}
function breakInvisibilityForAttack(){
  if(S.concentration?.name==='Invisibilité'&&(!window.RPGConnect?.getStatus()?.controlled||S.invisibilityTargetId===window.RPGHealth?.getContext()?.healthActorId)){
    S.concentration=null;S.vision.active=false;logEvent('Invisibilité terminée','Rufus attaque.');
  }
}
function startAttack(key,context='own'){
  if(S.pending)return false;
  if(window.RPGConnect?.getStatus()?.controlled&&!window.RPGConnect.getStatus().target){window.RPGConnect.openTargetPicker();toast('Choisis une cible Encounter avant de lancer cette attaque.');return false;}
  const spec=attacks[key];if(!spec)return false;
  const guided=controlledCombat();
  if(spec.ranged&&!equippedRanged().includes(key))return false;
  const projectile=spec.ranged&&!guided
    ?ammo.options(S,key).find(row=>row.id===S.ammo.selected[key])||ammo.ordinary[key]
    :null;
  const stock=projectile?ammo.stock(S.inventory,projectile.id):0;
  if(projectile&&!stock){toast('Projectile épuisé.');return false;}
  const cost=context==='haste'?'haste':context==='reaction'?'reaction':spec.cost;
  if(cost==='action'&&!S.economy.action)return toast('Action déjà utilisée.');
  if(cost==='bonus'&&!S.economy.bonus)return toast('Action bonus déjà utilisée.');
  if(cost==='reaction'&&!S.economy.reaction)return toast('Réaction déjà utilisée.');
  if(spec.cost==='bonus'&&context!=='own')return false;
  if(key==='kori'&&!S.physicalFollowup)return toast('Attaque d’abord avec Veille-songe pendant ce tour.');
  if(key==='psychic2'&&!S.psychicFollowup)return toast('La seconde dague devient disponible après la première Lame psychique.');
  window.__lastDamageComponents=null;
  window.__lastAttackHit=null;
  const mode=window.RPGHealth?.weaponRollMode(effectiveRollMode())||effectiveRollMode();const rr=rollAttackD20(mode);$('#manualRoll').value='';
  const sharp=spec.ranged&&S.sharpshooter;
  const bonus=spec.bonus+(sharp?-5:0);
  const bless=window.RPGPlayerSaves?.takeAttackBless?.()||0;const total=rr.nat+bonus+bless;
  commit('Jet d’attaque · '+spec.name,(rr.rolls.length>1?rr.rolls.join(' / ')+' → '+rr.nat:rr.nat)+' '+fmt(bonus)+(bless?' + Bénédiction (1d4 = '+bless+')':'')+' = '+total+' · '+mode+(projectile?' · '+projectile.name+' · stock '+(stock-1):''),()=>{
    if(projectile)ammo.setStock(S.inventory,projectile.id,projectile.name,stock-1);
    breakInvisibilityForAttack();
    if(cost!=='haste')S.economy[cost]=false;
    if(key==='veille'&&context!=='reaction')S.physicalFollowup=true;
    if(key==='kori')S.physicalFollowup=false;
    if(key==='psychic'&&cost==='action')S.psychicFollowup=true;
    if(key==='psychic2')S.psychicFollowup=false;
    S.pending={attackKind:'weapon',resultId:crypto.randomUUID(),kind:'attack',name:spec.name,key,sharp,projectile:projectile?clone(projectile):null,context:context==='reaction'?'reaction':'own',sneakDeclared:S.sneakArmed===true,useSneak:S.sneakArmed===true&&sneakEligible(spec,context),sneakBucket:sneakBucket(context),sneakTurnStamp:sneakTurnStamp(),targetId:window.RPGConnect?.getStatus()?.target?.id||null,visionCritical:visionMatches(),rolls:rr.rolls,nat:rr.nat,crit:rr.nat===20||(visionMatches()&&rr.nat>=17),total,bonus,mode,blessRoll:bless,luckyRoll:null,ravenRoll:null,guidedPsiRoll:null};
  });
  beginPendingTransaction();
  return true;
}
async function spendLuckyPending(){
  if(window.RufusCombat?.online())return window.RufusCombat.luckyPending();
  if(!S.pending||S.pending.kind!=='attack')return;
  if(S.lucky<=0)return toast('Plus de points de Chance.');
  const pending=S.pending,r=die(20),old=pending.nat;
  pushHistory();S.lucky--;S.pending.luckyRoll=r;logEvent('Chanceux','Nouveau d20 : '+r+' · jet initial '+old);save();render();
  if((await RPGDialogs.confirm('Chanceux a donné '+r+'. Utiliser ce d20 à la place de '+old+' ?'))&&S.pending===pending){
    S.pending.nat=r;S.pending.total=r+S.pending.bonus;save();render();
  }
}
function useRavenPending(){
  if(window.RufusCombat?.online()&&!window.RufusCombat.consuming())return window.RufusCombat.ravenPending(()=>useRavenPending());
  if(!S.pending||!['attack','wound'].includes(S.pending.kind)||!S.ravenMemoryBonus)return;
  const r=die(8);commit('Ombre du Corbeau','+'+r+' au jet d’attaque',()=>{S.pending.ravenRoll=r;S.pending.total+=r;S.ravenMemoryBonus=false;},'raven');
}
function psiStepDown(size){return size>=10?8:size>=8?6:size>=6?4:size>=4?0:0;}
function psiStepUp(size){return size<=0?4:size<=4?6:size<=6?8:size<=8?10:10;}
function psiRollWithFlux(){
  if(!S.psiDie)return null;
  const before=S.psiDie,r=die(before);let after=before;
  if(r===before)after=psiStepDown(before);else if(r===1)after=psiStepUp(before);
  return {before,r,after};
}
function usePsiKnack(){
  const rr=psiRollWithFlux();if(!rr)return toast('Dé psionique épuisé.');
  commit('Truc de psi','d'+rr.before+' = '+rr.r+(rr.after!==rr.before?' · dé → '+(rr.after?'d'+rr.after:'épuisé'):''),()=>{S.psiDie=rr.after;S.psiKnackLast='+'+rr.r+' au test maîtrisé · dé '+(rr.after?'d'+rr.after:'épuisé');},'psychic');
  abilityFeedback('resource','BONUS AU TEST','+'+rr.r,S.psiKnackLast);
}
function usePsiWhispers(){
  if(!S.economy.action)return toast('Action déjà utilisée.');
  const rr=psiRollWithFlux();if(!rr)return toast('Dé psionique épuisé.');
  commit('Murmures psychiques',rr.r+' créature'+(rr.r>1?'s':'')+' · télépathie 1 h à 1,5 km'+(rr.after!==rr.before?' · dé → '+(rr.after?'d'+rr.after:'épuisé'):''),()=>{S.economy.action=false;S.psiDie=rr.after;S.psiWhispersLast=rr.r+' créature'+(rr.r>1?'s':'')+' reliée'+(rr.r>1?'s':'');},'psychic');
  abilityFeedback('action','CRÉATURES',String(rr.r),'Télépathie 1 h à 1,5 km · action consommée.');
}
function restorePsi(){
  if(!S.psiReconstitutionReady)return toast('Reconstitution du psi déjà utilisée.');
  if(!S.economy.bonus)return toast('Action bonus déjà utilisée.');
  commit('Reconstitution du psi','Dé psionique restauré à d10.',()=>{S.economy.bonus=false;S.psiDie=10;S.psiReconstitutionReady=false;},'psychic');
  abilityFeedback('bonus','DÉ PSIONIQUE','d10','Action bonus consommée.');
}
function psychicTeleport(){
  if(window.RufusCombat?.online()&&!window.RufusCombat.consuming())return window.RufusCombat.effect({kind:'rufus-teleport',source:'Téléportation psychique',meters:12},()=>psychicTeleport());
  if(!S.economy.bonus)return toast('Action bonus déjà utilisée.');
  if(!S.psiDie)return toast('Dé psionique épuisé.');
  const before=S.psiDie,after=psiStepDown(before);
  commit('Téléportation psychique','Jusqu’à 12 m · dé d'+before+' → '+(after?'d'+after:'épuisé'),()=>{S.economy.bonus=false;S.psiDie=after;},'teleport psychic');
  abilityFeedback('bonus','DISTANCE MAXIMALE','12 m','Action bonus consommée · dé '+(after?'d'+after:'épuisé')+'.');
}
function useGuidedStrikePending(){
  if(window.RufusCombat?.online()&&!window.RufusCombat.guidanceGranted())return toast('Frappes autoguidées attend le raté proposé par le MJ.');
  const p=S.pending;if(!p||p.kind!=='attack'||!attacks[p.key]?.psychic||p.nat===1||!S.psiDie)return;
  if(p.guidedPsiRoll)return toast('Frappes autoguidées déjà lancée sur cette attaque.');
  const r=die(S.psiDie);pushHistory();p.guidedPsiRoll=r;p.total+=r;logEvent('Frappes autoguidées','+'+r+' au jet d’attaque · si cela transforme le raté en touche, le dé diminuera.');save();render();
}
function rollDamage(count,sides){const arr=dice(count,sides);return {arr,total:sum(arr)};}
function rufusEncounterSaveContext(label){const s=window.RPGConnect?.getStatus?.()||{};if(!s.connected)return{connected:false,target:null};if(!s.target){toast(label+' : sélectionne une cible Encounter.');return{connected:true,target:null}}return{connected:true,target:s.target}}
function rufusRequestSave(effect){return window.RPGConnect?.requestSave?.(effect)}
function resolveAttack(hit){window.__lastAttackHit=hit;
  const p=S.pending;if(!p||p.kind!=='attack')return;const spec=attacks[p.key];
  if(!hit){
    window.__lastDamageComponents=null;resolvePendingHistory(p);S.pending=null;logEvent('Attaque ratée · '+spec.name,'Jet '+p.total);save();render();window.CompanionResultFocus?.showStructured?.({eventId:p.resultId,title:spec.name+' — RATÉ',attack:{dice:p.rolls,mode:p.mode,bonus:p.bonus,extra:(p.guidedPsiRoll||0)+(p.ravenRoll||0),total:p.total}});
    return;
  }
  resolvePendingHistory(p);
  const visionCrit=p.visionCritical&&p.nat>=17;
  const crit=p.nat===20||visionCrit;
  const multiplier=crit?2:1;
  const base=rollDamage(spec.count*multiplier,spec.sides);
  const sharp=(p.sharp??(spec.ranged&&S.sharpshooter))?10:0;
  const primaryBase=base.total+spec.mod+sharp,parts=[primaryBase+' '+spec.type];
  let total=primaryBase,sneakAmount=0,fireAmount=0,sneakDice=[],fireDice=[],veilPsychic=null;
  if(spec.extraPsychic){veilPsychic=rollDamage(multiplier,spec.extraPsychic);total+=veilPsychic.total;parts.push(veilPsychic.total+' psychiques');}
  let sneakText='',fireText='';
  const useSneak=p.sneakDeclared===true&&p.useSneak===true;
  if(useSneak){
    const sneak=rollDamage(6*multiplier,6);sneakAmount=sneak.total;sneakDice=sneak.arr;total+=sneakAmount;sneakText=sneakAmount+' Sournoise';
    if(p.sneakTurnStamp===sneakTurnStamp())S[p.sneakBucket]=true;
    S.sneakArmed=false;
    if(S.fireBlade.armed&&S.fireBlade.ready){
      const fire=rollDamage(2*multiplier,6);fireAmount=fire.total;fireDice=fire.arr;total+=fireAmount;fireText=fireAmount+' feu';
      S.fireBlade.ready=false;S.fireBlade.armed=false;
    }
  }
  if(sneakText)parts.push(sneakText);if(fireText)parts.push(fireText);
  window.__lastDamageComponents=[{amount:primaryBase+sneakAmount,type:spec.type},...(veilPsychic?[{amount:veilPsychic.total,type:'psychiques'}]:[]),...(fireAmount?[{amount:fireAmount,type:'feu'}]:[])];
  // Special projectiles are table rulings. Their damage stays out of the RPG Connect ledger.
  const projectile=spec.ranged&&p.projectile?.icon?ammo.profile(p.projectile):null;
  const additional=ammo.damage(projectile,rollDamage);
  const projectileSummary=ammo.summary(projectile);
  const refereeNote=projectile?'MJ · '+projectile.name+(projectileSummary?' · '+projectileSummary:''):'';
  if(additional?.amount)parts.push(additional.amount+' '+additional.type+' ('+projectile.name+')');
  const detail=(total+(additional?.amount||0))+' dégâts ('+parts.join(' + ')+')'+(crit?' · CRITIQUE':'')+(fireText?' · CON DD16 ou aveuglé':'')+(refereeNote?' · '+refereeNote:'');
  if(window.RPGConnect?.getStatus?.().controlled){
    if(fireText)rufusRequestSave({ability:'CON',dc:16,source:'Lame du Feu Caché',condition:{name:'Aveuglé',durationType:'sourceTurnEnd',remaining:2,source:'Lame du Feu Caché',sourceCharacterId:'rufus'}});
  }
  const fxDuration=crit||fireAmount?1260:useSneak?930:530;
  S.turnDamage+=total;if(p.guidedPsiRoll)S.psiDie=psiStepDown(S.psiDie);S.pending=null;logEvent('Touché · '+spec.name,detail+(window.RPGConnect?.getStatus?.().controlled&&!!fireText?' · JdS Encounter en attente':'')+(p.guidedPsiRoll?' · Frappes autoguidées : dé → '+(S.psiDie?'d'+S.psiDie:'épuisé'):''));save();render();{
    const fxKinds=[spec.psychic?'psychic':spec.ranged?'crossbow':'dagger'];
    if(p.key==='veille'||p.key==='hexen'||p.key==='bow')fxKinds.push(p.key);
    if(projectile?.icon)fxKinds.push('ammo-'+projectile.icon);
    if(useSneak)fxKinds.push('sneak');
    if(crit)fxKinds.push('crit');
    if(fireText)fxKinds.push('fire');
    playFx(fxKinds.join(' '),useSneak?'':crit?'Critique':spec.name,fxDuration);
  }
  const shown=window.CompanionResultFocus?.showStructured?.({eventId:p.resultId,title:spec.name+(crit?' — CRITIQUE':''),attack:{dice:p.rolls,mode:p.mode,bonus:p.bonus,extra:(p.guidedPsiRoll||0)+(p.ravenRoll||0),total:p.total,critical:crit},damageTotal:true,damages:[{label:'Arme',type:spec.type,amount:primaryBase,formula:(spec.count*multiplier)+'d'+spec.sides,dice:base.arr,bonus:spec.mod+sharp},...(veilPsychic?[{label:'Bonus de Veille-songe',type:'psychiques',amount:veilPsychic.total,formula:multiplier+'d6',dice:veilPsychic.arr}]:[]),...(sneakAmount?[{label:'Sournoise',type:spec.type,amount:sneakAmount,formula:(6*multiplier)+'d6',dice:sneakDice}]:[]),...(fireAmount?[{label:'Lame du Feu Caché',type:'feu',amount:fireAmount,formula:(2*multiplier)+'d6',dice:fireDice}]:[]),...(additional?.amount?[{...additional,label:p.projectile.name}]:[])],note:[fireText?'CON DD 16 ou Aveuglé':'',refereeNote].filter(Boolean).join(' · '),fxDuration,potential:true});
  if(!shown){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)toast(detail);
    else setTimeout(()=>toast(detail),fxDuration+32);
  }
}
function renderPending(){
  const el=$('#pendingAttack');const p=S.pending;
  if(!p){el.hidden=true;el.innerHTML='';return;}
  el.hidden=false;
  if(p.kind==='wound'){
    const rolls=p.rolls?.length>1?p.rolls.join(' / ')+' → '+p.nat:String(p.nat??'—');
    el.innerHTML='<div class="pending-head"><div><div class="eyebrow">Blessure · attaque de sort</div><div class="pending-roll">'+esc(rolls)+' '+fmt(p.bonus||0)+' = '+esc(p.total??'—')+'</div></div><div class="sneak-badge">'+(p.crit?'CRITIQUE':'JET')+'</div></div><div class="pending-details">'+esc(p.mode||'normal')+' · 3d10 nécrotiques'+(p.crit?' doublés sur critique':'')+'</div><h3 class="pending-question">Est-ce que cette attaque touche ?</h3><div class="pending-actions"><button class="primary" data-special-hit="wound">Oui'+(p.crit?' · critique':'')+'</button><button class="ability" data-special-miss="wound">Non · raté</button>'+(window.RufusCombat?.online()&&S.lucky>0?'<button class="ability" data-lucky-pending>Chanceux · '+S.lucky+'/3</button>':'')+(window.RufusCombat?.online()&&S.ravenMemoryBonus?'<button class="ability" data-raven-pending>Ombre · +1d8</button>':'')+'</div>';
    return;
  }
  const spec=attacks[p.key],eligible=p.sneakDeclared===true&&p.useSneak===true,critRange=p.visionCritical?'17–20':'20';
  const rolls=p.rolls.length>1?p.rolls.join(' / ')+' → '+p.nat:String(p.nat);
  if(p.nat===1){
    el.innerHTML='<div class="pending-head"><div><div class="eyebrow">'+esc(spec.name)+(p.projectile?.icon?' · '+esc(p.projectile.name):'')+' · '+esc(p.mode)+'</div><div class="pending-roll">'+esc(rolls)+' '+fmt(p.bonus)+' = '+p.total+'</div></div><div class="sneak-badge used">1 naturel</div></div>'+
      '<div class="pending-details">Échec automatique. Chanceux peut encore fournir un autre d20 avant la résolution.</div>'+
      '<h3 class="pending-question">1 naturel · attaque ratée</h3>'+
      '<div class="pending-actions"><button class="ability dangerish" data-miss>Confirmer le raté</button>'+(S.lucky>0?'<button class="ability" data-lucky-pending>Chanceux · '+S.lucky+'/3</button>':'')+(!controlledCombat()?'<button class="ability" data-cancel-attack>Annuler le jet</button>':'')+'</div>';
    return;
  }
  el.innerHTML='<div class="pending-head"><div><div class="eyebrow">'+esc(spec.name)+(p.projectile?.icon?' · '+esc(p.projectile.name):'')+' · '+esc(p.mode)+'</div><div class="pending-roll">'+esc(rolls)+' '+fmt(p.bonus)+' = '+p.total+'</div></div><div class="sneak-badge '+(eligible?'':'used')+'">'+(eligible?'Sournoise armée · 6d6':p.sneakDeclared?'Sournoise armée · non éligible':'Sournoise non armée')+'</div></div>'+
    '<div class="pending-details">Critique : '+critRange+(p.ravenRoll?' · Ombre +'+p.ravenRoll:'')+(p.luckyRoll?' · Chanceux '+p.luckyRoll:'')+'</div>'+
    '<h3 class="pending-question">'+(controlledCombat()?'Validation Encounter en attente':'Est-ce que cette attaque touche ?')+'</h3>'+
    '<div class="pending-actions">'+
      '<button class="primary" data-hit>Touché'+(p.nat===20||p.visionCritical&&p.nat>=17?' · critique':'')+'</button>'+
      '<button class="ability dangerish" data-miss>Raté</button>'+
      (!controlledCombat()?'<button class="ability" data-cancel-attack>Annuler le jet</button>':'')+
      (S.lucky>0?'<button class="ability" data-lucky-pending>Chanceux · '+S.lucky+'/3</button>':'')+
      (spec.psychic&&S.psiDie&&!p.guidedPsiRoll?'<button class="ability" data-guided-psi>Frappes autoguidées · d'+S.psiDie+'</button>':'')+
      (S.ravenMemoryBonus?'<button class="ability" data-raven-pending>Ombre · +1d8</button>':'')+
    '</div>';
}

async function useWound(){
  if(window.RPGConnect?.getStatus()?.controlled&&!window.RPGConnect.getStatus().target){window.RPGConnect.openTargetPicker();return false;}
  if(!S.woundReady)return toast('Blessure déjà utilisée aujourd’hui.');
  if(!S.economy.action)return toast('Action déjà utilisée.');
  const raw=(await RPGDialogs.prompt('Bonus d’attaque de sort pour Blessure :',''));
  if(raw===null)return;
  const bonus=Number(String(raw).trim());
  if(!Number.isInteger(bonus)||bonus<-20||bonus>30)return toast('Bonus d’attaque invalide.');
  window.__lastDamageComponents=null;
  const mode=window.RPGHealth?.weaponRollMode(effectiveRollMode())||effectiveRollMode(),rr=rollAttackD20(mode);$('#manualRoll').value='';
  const bless=window.RPGPlayerSaves?.takeAttackBless?.()||0;const total=rr.nat+bonus+bless,crit=rr.nat===20||(visionMatches()&&rr.nat>=17);
  commit('Jet d’attaque · Blessure',(rr.rolls.length>1?rr.rolls.join(' / ')+' → '+rr.nat:rr.nat)+' '+fmt(bonus)+(bless?' + Bénédiction (1d4 = '+bless+')':'')+' = '+total+' · '+mode,()=>{
    breakInvisibilityForAttack();S.economy.action=false;S.woundReady=false;
    S.pending={attackKind:'spell',resultId:crypto.randomUUID(),kind:'wound',name:'Blessure',useSneak:false,targetId:window.RPGConnect?.getStatus()?.target?.id||null,visionCritical:visionMatches(),rolls:rr.rolls,nat:rr.nat,total,bonus,blessRoll:bless,mode,crit,detail:(rr.rolls.length>1?rr.rolls.join(' / ')+' → '+rr.nat:String(rr.nat))+' '+fmt(bonus)+' = '+total};
  });
  beginPendingTransaction();
}
function resolveWound(hit){window.__lastAttackHit=hit;
  const p=S.pending;if(!p||p.kind!=='wound')return;
  resolvePendingHistory(p);S.pending=null;
  if(!hit){window.__lastDamageComponents=null;logEvent('Blessure ratée','Jet '+(p.total??'—')+' · aucun dégât.');save();render();window.CompanionResultFocus?.showStructured?.({eventId:p.resultId,title:'Blessure — RATÉ',attack:{dice:p.rolls,mode:p.mode,bonus:p.bonus,extra:p.blessRoll,total:p.total}});return;}
  const diceCount=p.crit?6:3,r=rollDamage(diceCount,10);window.__lastDamageComponents=[{amount:r.total,type:'nécrotiques'}];S.turnDamage+=r.total;logEvent('Blessure · touché',(p.crit?'CRITIQUE · ':'')+r.total+' dégâts nécrotiques ('+r.arr.join('+')+')');save();render();playFx('raven','Blessure · touché');window.CompanionResultFocus?.showStructured?.({eventId:p.resultId,title:'Blessure'+(p.crit?' — CRITIQUE':''),attack:{dice:p.rolls,mode:p.mode,bonus:p.bonus,extra:p.blessRoll,total:p.total,critical:p.crit},damages:[{type:'nécrotiques',amount:r.total,formula:diceCount+'d10',dice:r.arr}],fxDuration:1050,potential:true});
}
async function useInvisibility(confirmed=false){
  if(!S.invisibilityReady)return toast('Invisibilité déjà utilisée aujourd’hui.');
  if(!S.economy.action)return toast('Action déjà utilisée.');
  if(!confirmed&&S.concentration&&S.concentration.name!=='Invisibilité'&&!(await RPGDialogs.confirm('Mettre fin à « '+S.concentration.name+' » ?')))return;
  if(!S.invisibilityReady||!S.economy.action)return;
  if(window.RufusCombat?.online()&&!window.RufusCombat.consuming())return window.RufusCombat.invisibility(()=>useInvisibility(true));
  commit('Invisibilité','Concentration jusqu’à 1 h.',()=>{S.economy.action=false;S.invisibilityReady=false;S.concentration={name:'Invisibilité',source:'quotidien'};S.vision.active=false;},'raven');
  abilityFeedback('action','CONCENTRATION','1 h max.','Action consommée · invisibilité activée.');
}
async function useVision(confirmed=false){
  if(!S.economy.action)return toast('Action déjà utilisée.');
  const selected=window.RPGConnect?.getStatus()?.controlled?window.RPGConnect.getStatus().target:null,target=selected?.name||$('#visionTarget').value.trim()||'cible';
  if(!confirmed&&S.concentration&&S.concentration.name!=='Vision de la Vérité'&&!(await RPGDialogs.confirm('Mettre fin à « '+S.concentration.name+' » ?')))return;
  if(!S.economy.action)return;
  if(window.RufusCombat?.online()&&!window.RufusCombat.consuming())return window.RufusCombat.vision(()=>useVision(true));
  const previous=S.vision.uses,dc=10+previous,r1=die(20),r2=S.vision.wisPenalty>0?die(20):null,r=r2===null?r1:Math.min(r1,r2),total=r+2,failed=total<dc;
  const rollText=r2===null?String(r1):(r1+' / '+r2+' → '+r+' · désavantage Vision');
  commit('Vision de la Vérité','Cible : '+target+' · JdS SAG '+rollText+' +2 = '+total+' / DD '+dc+(failed?' · échec':' · réussite'),()=>{
    S.economy.action=false;S.vision.active=true;S.vision.target=target;S.vision.targetId=selected?.id||null;S.vision.uses++;if(failed)S.vision.wisPenalty++;
    S.concentration={name:'Vision de la Vérité',source:'pouvoir maison'};
  },'raven');
  abilityFeedback('action','JDS SAG',String(total)+' / DD '+dc,failed?'Échec du JdS · pénalité de Sagesse accrue.':'Réussite du JdS · concentration active.');
}
async function castHex(name,cost,concentration){
  if(name==='Image miroir'&&window.RufusCombat?.online()&&!window.RufusCombat.consuming())return window.RufusCombat.effect({kind:'rufus-mirror',source:name},()=>castHex(name,cost,concentration));
  const isPattern=name==='Motif hypnotique';
  if(isPattern&&controlledCombat())window.RPGConnect?.prepareTargets?.({targetMode:'multi',open:false});
  const saveNet=isPattern&&controlledCombat()?rufusEncounterSaveContext(name):{connected:false,target:null};if(saveNet.connected&&!saveNet.target){window.RPGConnect?.openTargetPicker?.();return;}
  if(S.hexCharges<cost)return toast('Pas assez de charges Hexen Blade.');
  if(!S.economy.action)return toast('Action déjà utilisée.');
  if(concentration&&S.concentration&&S.concentration.name!==name&&!(await RPGDialogs.confirm('Mettre fin à « '+S.concentration.name+' » ?')))return;
  commit('Hexen Blade · '+name,cost+' charge'+(cost>1?'s':''),()=>{
    S.hexCharges-=cost;S.economy.action=false;
    if(concentration){S.concentration={name,source:'Hexen Blade'};S.vision.active=false;}
  },'raven');
  abilityFeedback('action','CHARGES HEXEN',String(S.hexCharges)+' / 5',cost+' charge(s) dépensée(s) · '+(isPattern?'JdS SAG DD 15 à résoudre.':concentration?'Concentration active.':'Action consommée.'));
  if(isPattern&&!saveNet.connected)toast('SAG DD 15 · Échec : charmé, incapacité et vitesse 0 · Réussite : aucun effet.');
  if(isPattern&&saveNet.connected)rufusRequestSave({ability:'SAG',dc:15,source:'Motif hypnotique',targetMode:'multi',damageRollMode:'shared',conditions:[{name:'Charmé',durationType:'rounds',remaining:10,source:'Motif hypnotique'},{name:'Incapacité',durationType:'rounds',remaining:10,source:'Motif hypnotique'},{name:'Vitesse 0',durationType:'rounds',remaining:10,source:'Motif hypnotique'}],failureEffect:'L’effet cesse si la cible subit des dégâts ou si une créature utilise une action pour la secouer.'});
}
function hexDawn(logTitle='Aube · Hexen Blade'){
  const gain=die(4)+1,before=S.hexCharges;
  S.hexCharges=clamp(S.hexCharges+gain,0,5);logEvent(logTitle,'1d4+1 = '+gain+' · '+before+' → '+S.hexCharges);
  return gain;
}
function useCunning(name){
  if(window.RufusCombat?.online()&&!window.RufusCombat.consuming())return window.RufusCombat.effect({kind:'rufus-cunning',source:'Ruse · '+name,operation:name},()=>useCunning(name));
  if(!S.economy.bonus)return toast('Action bonus déjà utilisée.');
  commit('Ruse · '+name,'Action bonus',()=>{S.economy.bonus=false;});
  abilityFeedback('bonus','ACTION BONUS','Consommée',name+' · effet à appliquer à la table.');
}
function useReaction(name='Esquive instinctive'){
  if(window.RPGConnect?.getStatus()?.controlled)return window.RufusCombat?.manualDodge();
  if(!S.economy.reaction)return toast('Réaction déjà utilisée.');
  commit(name,'Réaction consommée · dégâts de l’attaque divisés par deux si l’attaquant est visible.',()=>{S.economy.reaction=false;});
  abilityFeedback('reaction','DÉGÂTS DE L’ATTAQUE','−50 %','Réaction consommée. Appliquer la réduction à la table si l’attaquant est visible.');
}
function toggleFireBlade(){
  if(S.pending)return;
  if(!S.fireBlade.ready){
    if(controlledCombat()&&window.RPGCorrections)return window.RPGCorrections.request('fireBladeReady',true,'Correction cockpit');
    return commit('Lame du Feu Caché','Disponibilité restaurée manuellement.',()=>{S.fireBlade={ready:true,armed:false};});
  }
  commit(S.fireBlade.armed?'Lame du Feu Caché désarmée':'Lame du Feu Caché armée','La prochaine Sournoise réussie '+(S.fireBlade.armed?'ne consommera pas':'consommera')+' le pouvoir.',()=>{S.fireBlade.armed=!S.fireBlade.armed;});
}
function spendLucky(){
  if(window.RufusCombat?.online()&&S.pending)return window.RufusCombat.luckyPending();
  if(S.lucky<=0)return toast('Plus de points de Chance.');
  const r=die(20);commit('Chanceux','d20 supplémentaire : '+r,()=>{S.lucky--;});
  abilityFeedback('resource','D20 SUPPLÉMENTAIRE',String(r),'Choisissez le d20 à utiliser · '+S.lucky+' point(s) de Chance restant(s).');
}
function useLinceul(kind){
  if(kind==='ravenShadow'&&window.RufusCombat?.online()&&!window.RufusCombat.consuming())return window.RufusCombat.absorb(()=>useLinceul(kind));
  if(S.linceul.state==='unequipped')return toast('Le Linceul n’est pas équipé.');
  if(['ravenShadow','pilgrim'].includes(kind)&&S.linceul.state!=='awakened')return toast('Pouvoir disponible uniquement à l’état Éveillé.');
  const labels={judgment:'Jugement différé',lastBreath:'Langue du Dernier Souffle',ravenShadow:'Ombre du Corbeau',pilgrim:'Corbeau Pèlerin'};
  if(kind==='judgment'&&!S.linceul.judgment)return toast('Jugement différé déjà dépensé.');
  if(kind==='lastBreath'&&!S.linceul.lastBreath)return toast('Langue du Dernier Souffle déjà utilisée aujourd’hui.');
  if(kind==='ravenShadow'&&S.linceul.ravenShadow<=0)return toast('Ombre du Corbeau déjà dépensée.');
  if(kind==='pilgrim'&&!S.linceul.pilgrim)return toast('Corbeau Pèlerin déjà utilisé.');
  commit(labels[kind],kind==='ravenShadow'?'+1d8 au prochain jet d’attaque ou sauvegarde.':'Pouvoir du Linceul consommé.',()=>{
    if(kind==='judgment')S.linceul.judgment=false;
    if(kind==='lastBreath')S.linceul.lastBreath=false;
    if(kind==='ravenShadow'){S.linceul.ravenShadow=Math.max(0,S.linceul.ravenShadow-1);S.ravenMemoryBonus=true;}
    if(kind==='pilgrim')S.linceul.pilgrim=false;
  },'raven');
  abilityFeedback('resource','POUVOIR DU LINCEUL',kind==='ravenShadow'?'+1d8':'Activé',kind==='ravenShadow'?'Bonus disponible au prochain jet d’attaque ou de sauvegarde.':'Utilisation consommée · effet à résoudre à la table.');
}
function shortRest(){companionRestConfirm('short','Économie du tour restaurée et concentration terminée. Le dé psionique et Reconstitution du psi ne reviennent pas au repos court.',()=>{commit('Repos court','Économie du tour restaurée. Le dé psionique et Reconstitution du psi ne se restaurent pas au repos court.',()=>{S.economy={action:true,bonus:true,reaction:true,move:true};S.turnDamage=0;S.pending=null;S.psychicFollowup=false;S.physicalFollowup=false;if(S.concentration){S.concentration=null;S.vision.active=false;}})})}
function longRest(){companionRestConfirm('long','PV, Chanceux, dé psionique d10, Reconstitution du psi, Vision, Lame du Feu Caché et pouvoirs du Linceul sont restaurés. Concentration et états de tour sont réinitialisés.',()=>{commit('Repos long','PV, Chanceux, dé psionique d10, Reconstitution du psi, Vision, Lame du Feu Caché et ressources / repos long restaurés.',()=>{S.maxHp=veilleWorn(S.inventory)?80:58;S.hp=S.maxHp;S.tempHp=0;S.lucky=3;S.psiDie=10;S.psiReconstitutionReady=true;S.fireBlade={ready:true,armed:false};S.vision={active:false,target:'',uses:0,wisPenalty:0};S.linceul.judgment=true;S.linceul.judgmentCycle=(S.linceul.judgmentCycle||0)+1;S.linceul.ravenShadow=2;S.linceul.pilgrim=true;S.ravenMemoryBonus=false;S.economy={action:true,bonus:true,reaction:true,move:true};S.sneakOwn=false;S.sneakReaction=false;S.sneakArmed=false;S.psychicFollowup=false;S.physicalFollowup=false;S.turnDamage=0;S.concentration=null;S.pending=null;},'raven')})}
function newDay(){
  commit('Nouveau jour','Blessure, Invisibilité, Langue du Dernier Souffle et recharge Hexen.',()=>{
    S.woundReady=true;S.invisibilityReady=true;S.linceul.lastBreath=true;hexDawn('Recharge Hexen Blade');
  });
}
function restoreSneak(context){
  const bucket=sneakBucket(context);
  if(!S.pending&&S[bucket])commit('Attaque sournoise','Ressource restaurée manuellement.',()=>{S[bucket]=false;});
}
$('#restoreSneak').onclick=()=>restoreSneak('own');
function nextTurn(){
  commit('Tour suivant','Économie du tour restaurée.',()=>{
    S.turn++;S.round++;
    S.turnDamage=0;S.economy={action:true,bonus:true,reaction:true,move:true};S.sneakOwn=false;S.sneakReaction=false;S.psychicFollowup=false;S.physicalFollowup=false;S.conditions.allyAdjacent=false;S.conditions.agony=false;S.pending=null;
  });
  if(!window.RPGHealth?.authoritative()&&S.hp===0&&S.linceul.state!=='unequipped'&&S.linceul.judgment){
    commit('Jugement différé','Rufus revient automatiquement à 1 PV au début de son tour.',()=>{S.hp=1;S.linceul.judgment=false;},'raven');
  }
}

const abilities=[
  {name:'Force',abbr:'FOR',score:8,mod:-1,save:-1,prof:false},
  {name:'Dextérité',abbr:'DEX',score:16,mod:3,save:7,prof:true},
  {name:'Constitution',abbr:'CON',score:10,mod:0,save:0,prof:false},
  {name:'Intelligence',abbr:'INT',score:13,mod:1,save:5,prof:true},
  {name:'Sagesse',abbr:'SAG',score:14,mod:2,save:2,prof:false},
  {name:'Charisme',abbr:'CHA',score:16,mod:3,save:3,prof:false}
];
function effectiveAbilities(){return abilities.map(a=>a.abbr==='CON'&&veilleWorn(S.inventory)?{...a,score:14,mod:2,save:2}:a)}
const skills=[
  ['Athlétisme','FOR',-1,''],['Acrobaties','DEX',7,'Maîtrise'],['Discrétion','DEX',11,'Expertise'],['Escamotage','DEX',7,'Maîtrise'],
  ['Arcanes','INT',1,''],['Histoire','INT',1,''],['Investigation','INT',5,'Maîtrise'],['Nature','INT',1,''],['Religion','INT',1,''],
  ['Dressage','SAG',2,''],['Intuition','SAG',2,''],['Médecine','SAG',2,''],['Perception','SAG',6,'Maîtrise'],['Survie','SAG',2,''],
  ['Intimidation','CHA',7,'Maîtrise'],['Persuasion','CHA',11,'Expertise'],['Représentation','CHA',3,''],['Tromperie','CHA',7,'Maîtrise']
];
async function socialRoll(label,bonus,isSave=false,ability=''){
  const visionDis=ability==='SAG'&&S.vision.wisPenalty>0;
  const mode=visionDis?(S.socialMode==='adv'?'normal':'dis'):S.socialMode;
  const a=die(20),b=mode==='normal'?null:die(20),chosen=mode==='adv'?Math.max(a,b):mode==='dis'?Math.min(a,b):a;
  let raven=0;if(isSave&&S.ravenMemoryBonus&&(await RPGDialogs.confirm('Utiliser le +1d8 d’Ombre du Corbeau sur ce JdS ?'))){raven=die(8);pushHistory();S.ravenMemoryBonus=false;}
  const total=chosen+bonus+raven,details=(b===null?'d20 '+a:'d20 '+a+' / '+b+' → '+chosen)+' '+fmt(bonus)+(raven?' + Ombre '+raven:'')+' = '+total+(visionDis?' · Vision : désavantage SAG ('+S.vision.wisPenalty+')':'');
  logEvent('Social · '+label,details);save();renderSocial();const out=$('#socialResult');out.hidden=false;out.textContent=label+' : '+details;window.CompanionSocialDice?.show({label,dice:b===null?a:[a,b],bonus:bonus+raven,total,mode});
}
function renderSocial(){
  const c=$('#socialContent');if(!c)return;const tab=S.ui.socialTab;
  const inventoryMode=tab==='inventory';$$('[data-social-surface]').forEach(b=>b.classList.toggle('active',(b.dataset.socialSurface==='inventory')===inventoryMode));const profileTabs=$('.social-profile-tabs');if(profileTabs)profileTabs.hidden=inventoryMode;$$('[data-social-tab]').forEach(b=>b.classList.toggle('active',b.dataset.socialTab===tab));
  $$('[data-social-mode]').forEach(b=>b.classList.toggle('on',b.dataset.socialMode===S.socialMode));
  $('#socialSheetPane').hidden=inventoryMode;$('#socialInventoryPane').hidden=!inventoryMode;if(inventoryMode){renderInventory();return;}
  if(tab==='skills'){
    c.innerHTML='<div class="social-passives"><span>Perception passive <b>16</b></span><span>Intuition passive <b>12</b></span><span>Investigation passive <b>15</b></span><span>Maîtrise <b>+4</b></span></div><div class="skills-grid">'+skills.map((s,i)=>'<button class="skill-btn '+(s[3]==='Expertise'?'expert':'')+'" data-skill="'+i+'"><span><b>'+esc(s[0])+'</b><small>'+s[1]+(s[3]?' · '+s[3]:'')+'</small></span><strong>'+fmt(s[2])+'</strong></button>').join('')+'</div>';
    $$('[data-skill]',c).forEach(b=>b.onclick=async ()=>{const s=skills[Number(b.dataset.skill)];(await socialRoll(s[0],s[2],false,s[1]));});
  }else if(tab==='abilities'){
    c.innerHTML='<div class="social-passives"><span>JdS maîtrisés <b>DEX, INT</b></span><span>DEX <b>16</b></span><span>CHA <b>16</b></span></div><div class="abilities-grid">'+effectiveAbilities().map((a,i)=>'<div class="ability-card"><div class="ability-card-head"><div><span>'+a.abbr+'</span><h3>'+a.name+'</h3></div><strong>'+a.score+'</strong></div><div class="ability-values"><span>Mod.<b>'+fmt(a.mod)+'</b></span><span>Test<b>'+fmt(a.mod)+'</b></span><span class="'+(a.prof?'proficient':'')+'">JdS<b>'+fmt(a.save)+'</b></span></div><div class="ability-actions"><button class="ability" data-check="'+i+'">Tester</button><button class="ability" data-save="'+i+'">JdS</button></div></div>').join('')+'</div>';
    $$('[data-check]',c).forEach(b=>b.onclick=async ()=>{const a=effectiveAbilities()[Number(b.dataset.check)];(await socialRoll('Test de '+a.name,a.mod,false,a.abbr));});
    $$('[data-save]',c).forEach(b=>b.onclick=async ()=>{const a=effectiveAbilities()[Number(b.dataset.save)];(await socialRoll('JdS de '+a.name,a.save,true,a.abbr));});
  }else{
    c.innerHTML='<div class="social-passives"><span>Perception passive <b>16</b></span><span>Intuition passive <b>12</b></span><span>Investigation passive <b>15</b></span><span>Initiative <b>+3</b></span></div><div class="rp-grid"><div class="rp-box"><b>Expertises</b><span>Discrétion +11 · Persuasion +11</span></div><div class="rp-box"><b>Maîtrises clés</b><span>Acrobaties +7 · Escamotage +7 · Investigation +5 · Perception +6 · Intimidation +7 · Tromperie +7</span></div><div class="rp-box"><b>Langues</b><span>Commun · Elfique · jargon des voleurs</span></div><div class="rp-box"><b>Outils & infiltration</b><span>Outils de voleur · accessoires de déguisement · matériel de contrefaçon · kit d’empoisonneur</span></div><div class="rp-box"><b>Jets de sauvegarde</b><span>DEX +7 · INT +5 maîtrisés</span></div><div class="rp-box"><b>Défense</b><span>Résistance nécrotique · Esquive totale · Esquive instinctive</span></div><div class="rp-box"><b>Âme Acérée</b><span>Talent psionique · Murmures psychiques · Frappes autoguidées · Téléportation psychique</span></div><div class="rp-box"><b>Rôle</b><span>Éclaireur · infiltration · burst mono-cible · visage social</span></div><div class="rp-box"><b>Identité</b><span>Rufus « Le Renard » · Ruvius D. Medani</span></div></div>';
  }
}

function inferItemIcon(i){
  if(i.icon&&i.icon!=='auto'&&inventoryIcons[i.icon])return i.icon;
  const n=(i.name||'').toLowerCase();
  if(/linceul|corbeau/.test(n))return 'raven';
  if(/dague|hexen|lame/.test(n))return 'blade';
  if(/arbal|arc/.test(n))return 'bow';
  if(/armure|cuir/.test(n))return 'armor';
  if(/venin|poison|sérum/.test(n))return 'poison';
  if(/bague/.test(n))return 'ring';
  if(/chausson|botte/.test(n))return 'boots';
  if(/amulette/.test(n))return 'amulet';
  if(/sac/.test(n))return 'bag';
  if(/globe/.test(n))return 'globe';
  if(/éléphant|elephant/.test(n))return 'elephant';
  if(/déguis|contrefa/.test(n))return 'disguise';
  if(/carreau|flèche|munition/.test(n))return 'ammo';
  return i.category==='equipment'?'blade':i.category==='consumable'?'poison':'misc';
}
function itemVisual(i){
  if(i.image)return '<img alt="" src="'+esc(i.image)+'" loading="lazy">';
  const key=inferItemIcon(i);
  if(key==='poison')return '<img class="rpg-asset-icon" src="assets/icons/damage/degats_poison.png" alt="">';
  return window.RufusAssets.html(inventoryIcons[key]||'actions.use-object');
}
function renderInventory(){
  const grid=$('#inventoryGrid');if(!grid)return;
  $$('.inventory-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.inventoryTab===S.inventoryTab));
  const term=($('#inventorySearch')?.value||'').trim().toLowerCase();
  const rows=S.inventory.map((i,index)=>({i,index})).filter(x=>x.i.category===S.inventoryTab&&(!term||(x.i.name+' '+x.i.note).toLowerCase().includes(term)));
  const count=$('#inventoryCount');if(count)count.textContent=rows.length+' objet'+(rows.length>1?'s':'');
  grid.innerHTML=rows.length?rows.map(({i,index})=>
    '<details class="inventory-object '+(i.equipped?'active':'')+'">'+
      '<summary><span class="inventory-object-icon">'+itemVisual(i)+'</span>'+
      '<span class="inventory-object-name"><b>'+esc(i.name)+'</b><small>'+esc(inventoryCategoryLabels[i.category]||'Objet')+'</small>'+(i.equipped?'<span class="equipped-mark">ACTIF</span>':'')+'</span>'+
      '<span class="inventory-qty">× '+i.qty+'</span><span class="inventory-chevron">⌄</span></summary>'+
      '<div class="inventory-object-body"><p>'+esc(i.note||'Aucune note.')+'</p><div class="inventory-object-actions"><span class="qty-label">Quantité : <b>'+i.qty+'</b></span><button class="ability" data-item-dec="'+index+'">−</button><button class="ability" data-item-inc="'+index+'">＋</button><button class="ability" data-edit-item="'+index+'">Modifier</button></div></div>'+
    '</details>'
  ).join(''):'<p class="meta">Aucun objet dans cette catégorie.</p>';
  $$('[data-edit-item]',grid).forEach(b=>b.onclick=e=>{e.preventDefault();openItemEditor(Number(b.dataset.editItem));});
  $$('[data-item-dec]',grid).forEach(b=>b.onclick=e=>{e.preventDefault();const index=Number(b.dataset.itemDec),i=S.inventory[index];if(!i||i.qty<=0)return;pushHistory();i.qty=Math.max(0,i.qty-1);logEvent('Inventaire · '+i.name,'Quantité '+i.qty);save();renderInventory();renderAmmo();renderResultRibbon();});
  $$('[data-item-inc]',grid).forEach(b=>b.onclick=e=>{e.preventDefault();const index=Number(b.dataset.itemInc),i=S.inventory[index];if(!i||i.qty>=999)return;pushHistory();i.qty=Math.min(999,i.qty+1);logEvent('Inventaire · '+i.name,'Quantité '+i.qty);save();renderInventory();renderAmmo();renderResultRibbon();});
  const loadout=$('#inventoryLoadout');if(loadout){
    const priority=['Dague spectrale','Hexen Blade','Linceul du Jugement Noir','Amulette de résistance occulte','Arbalète légère duergar','Chaussons araignée'];
    const chosen=[];
    priority.forEach(name=>{const index=S.inventory.findIndex(i=>i.name===name);if(index>=0&&!chosen.some(x=>x.index===index))chosen.push({i:S.inventory[index],index});});
    S.inventory.forEach((i,index)=>{if(i.equipped&&!chosen.some(x=>x.index===index))chosen.push({i,index});});
    loadout.innerHTML=chosen.slice(0,4).map(({i,index})=>
      '<button class="loadout-item" type="button" data-loadout-item="'+index+'"><span class="loadout-icon">'+itemVisual(i)+'</span><small>'+(i.equipped?'Équipé / actif':'Signature')+'</small><b>'+esc(i.name)+'</b><p>'+esc(i.note||'')+'</p>'+(i.equipped?'<span class="active-dot">ACTIF</span>':'')+'</button>'
    ).join('');
    $$('[data-loadout-item]',loadout).forEach(b=>b.onclick=()=>openItemEditor(Number(b.dataset.loadoutItem)));
  }
}
function openItemEditor(index=-1){
  const f=$('#itemEditor');f.hidden=false;f.reset();f.elements.index.value=index;
  const i=index>=0?S.inventory[index]:{name:'',category:S.inventoryTab,qty:1,note:'',image:'',icon:'auto',equipped:false};
  f.elements.name.value=i.name;f.elements.category.value=i.category;f.elements.qty.value=i.qty;f.elements.note.value=i.note;f.elements.image.value=i.image;f.elements.icon.value=i.icon||'auto';f.elements.equipped.checked=i.equipped;
  $('#itemEditorTitle').textContent=index>=0?'Modifier · '+i.name:'Ajouter un objet';
  $('#deleteItemBtn').hidden=index<0;
  setTimeout(()=>f.elements.name.focus(),30);
}
function closeItemEditor(){$('#itemEditor').hidden=true;}
function saveItem(e){
  e.preventDefault();const f=e.currentTarget,index=Number(f.elements.index.value);
  const item=sanitizeItem({ammoId:S.inventory[index]?.ammoId,name:f.elements.name.value,category:f.elements.category.value,qty:parseInt(f.elements.qty.value,10),note:f.elements.note.value,image:f.elements.image.value,icon:f.elements.icon.value,equipped:f.elements.equipped.checked});
  if(!item.name.trim())return;
  pushHistory();if(index>=0)S.inventory[index]=item;else S.inventory.push(item);syncVeilleHp(S);
  logEvent(index>=0?'Objet modifié':'Objet ajouté',item.name);save();closeItemEditor();render();renderJournal();renderResultRibbon();
}
async function deleteItem(){
  const index=Number($('#itemEditor').elements.index.value);if(index<0)return;if(!(await RPGDialogs.confirm('Supprimer cet objet ?')))return;
  const name=S.inventory[index]?.name||'Objet';pushHistory();S.inventory.splice(index,1);syncVeilleHp(S);logEvent('Objet supprimé',name);save();closeItemEditor();render();renderJournal();renderResultRibbon();
}
function pickImage(){$('#imageFile').click();}
function handleImage(file){
  if(!file||!file.type.startsWith('image/'))return;if(file.size>260000)return toast('Image trop lourde : 260 ko max pour protéger localStorage.');
  const r=new FileReader();r.onload=()=>{$('#itemEditor').elements.image.value=String(r.result||'').slice(0,350000);toast('Image ajoutée à l’objet.');};r.readAsDataURL(file);
}

function renderJournal(){
  const list=$('#journalList');if(!list)return;
  list.innerHTML=S.journal.length?S.journal.map(e=>'<div class="journal-entry"><small>'+esc(e.time)+'</small><b>'+esc(e.title)+'</b><p>'+esc(e.detail||'')+'</p></div>').join(''):'<p class="meta">Le journal mécanique est vide.</p>';
  $('#notesInput').value=S.notes;
  $('#notesInput').hidden=!!S.notesPreview;$('#notesPreview').hidden=!S.notesPreview;$('#togglePreviewBtn').textContent=S.notesPreview?'Éditer':'Aperçu';
  if(S.notesPreview)$('#notesPreview').innerHTML=renderNotePreview(S.notes);
}
function renderNotePreview(text){
  return esc(text).split('\n').map(line=>{
    if(/^###\s/.test(line))return '<b>'+line.replace(/^###\s/,'')+'</b>';
    if(/^##\s/.test(line))return '<h3>'+line.replace(/^##\s/,'')+'</h3>';
    if(/^#\s/.test(line))return '<h2>'+line.replace(/^#\s/,'')+'</h2>';
    if(/^[-*]\s/.test(line))return '• '+line.replace(/^[-*]\s/,'');
    return line||'&nbsp;';
  }).join('<br>');
}
function download(name,body,type='application/json'){
  const url=URL.createObjectURL(new Blob([body],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function exportData(){download('Rufus-Companion-V3.json',JSON.stringify({format:'rufus-companion-v3',schema:4,exportedAt:new Date().toISOString(),state:S},null,2));logEvent('Export JSON','Sauvegarde complète exportée.');save();renderJournal();}
function exportNotes(){
  const mechanics=S.journal.slice().reverse().map(e=>'- '+e.time+' · '+e.title+(e.detail?' — '+e.detail:'')).join('\n');
  const body='# Rufus — Notes de session\n\n'+(S.notes||'_Aucune note libre._')+'\n\n## Journal mécanique\n\n'+(mechanics||'_Journal vide._')+'\n';
  download('Rufus-Notes-Session.md',body,'text/markdown');
  logEvent('Export Markdown','Notes de session et journal mécanique exportés.');save();renderJournal();
}
function exportInventory(){
  download('Rufus-Inventaire-V3.json',JSON.stringify({format:'rufus-inventory-v3',schema:2,items:S.inventory},null,2));
}
function importInventory(file){
  if(!file)return;const r=new FileReader();r.onload=()=>{
    try{
      const x=JSON.parse(r.result),items=x?.format==='rufus-inventory-v3'?x.items:x?.items;
      if(!Array.isArray(items))throw Error('items');
      localStorage.setItem(BACKUP,JSON.stringify(S));S.inventory=items.slice(0,200).map(sanitizeItem).filter(i=>i.name.trim().toLocaleLowerCase('fr')!=='dague spectrale');if(!S.inventory.some(i=>i.name.trim().toLocaleLowerCase('fr')==='veille-songe'))S.inventory.unshift(clone(defaultItems[0]));syncVeilleHp(S);logEvent('Inventaire importé',S.inventory.length+' objets.');save();render();
      toast('Inventaire importé.');
    }catch{toast('Import inventaire refusé : fichier incompatible.');}
  };r.readAsText(file);
}
function importData(file){
  if(!file)return;const r=new FileReader();r.onload=()=>{
    try{
      const x=JSON.parse(r.result);const incoming=x?.format==='rufus-companion-v3'?x.state:x;
      localStorage.setItem(BACKUP,JSON.stringify(S));S=normalize(incoming);S.pending=null;save();render();toast('Import terminé. Une copie précédente est disponible.');
    }catch(e){toast('Import refusé : fichier incompatible.');}
  };r.readAsText(file);
}
function restoreBackup(){
  try{const raw=localStorage.getItem(BACKUP);if(!raw)return toast('Aucune copie disponible.');const current=JSON.stringify(S);S=normalize(JSON.parse(raw));localStorage.setItem(BACKUP,current);save();render();toast('Copie restaurée.');}catch{toast('Copie illisible.');}
}
async function resetAll(){
  if(!(await RPGDialogs.confirm('Remettre Rufus à zéro ? Un backup de l’état actuel sera conservé.')))return;
  try{localStorage.setItem(BACKUP,JSON.stringify(S));}catch{}S=defaults();save();render();toast('État initial restauré.');
}

function renderSubtabs(group){
  const root=$('[data-subtabs="'+group+'"]');if(!root)return;const selected=S.ui.subtabs?.[group]||root.querySelector('.subtab')?.dataset.subtab;
  root.querySelectorAll('.subtab').forEach(b=>b.classList.toggle('active',b.dataset.subtab===selected));
  const view=$('#'+group);if(view)view.querySelectorAll(':scope > .subpane').forEach(p=>p.classList.toggle('active',p.dataset.subpane===selected));
}
function setSubtab(group,id){
  S.ui.subtabs=S.ui.subtabs||{};S.ui.subtabs[group]=id;save();renderSubtabs(group);if(window.matchMedia('(min-width:768px)').matches)window.scrollTo({top:0,behavior:'instant'});
}
function switchView(id){
  S.ui.view=id;$$('.nav [data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===id));$$('.view').forEach(v=>v.classList.toggle('active',v.id===id));save();
  if(id!=='combat')cockpit?.close();
  if(id==='combat')renderAmmo();if(id==='social')renderSocial();if(id==='journal')renderJournal();if(['combat','arsenal','journal'].includes(id))renderSubtabs(id);if(window.matchMedia('(min-width:768px)').matches)window.scrollTo({top:0,behavior:'instant'});
}
function render(){
  const ac=acInfo();$('#hpInput').value=S.hp;$('#tempHpInput').value=S.tempHp;$('#maxHpValue').textContent=S.maxHp;$('#acValue').textContent=ac.ac;$('#acLabel').textContent=ac.label;
  $('#turnNo').textContent=S.turn;$('#roundNo').textContent=S.round;$('#turnDamageValue').textContent=S.turnDamage;
  $('#mobileHp').textContent=S.hp+'/'+S.maxHp;$('#mobileTempHpInput').value=S.tempHp;$('#mobileAc').textContent=ac.ac;$('#mobileTurn').textContent=S.turn;$('#mobileTurnDamage').textContent=S.turnDamage;
  $('#mobileConcentration').classList.toggle('none',!S.concentration);$('#mobileConcText').textContent=S.concentration?S.concentration.name:'Aucune';
  $$('[data-mobile-econ]').forEach(b=>{const k=b.dataset.mobileEcon,on=!!S.economy[k];b.classList.toggle('free',on);b.classList.toggle('used',!on);});
  $$('.economy[data-econ]').forEach(b=>{const k=b.dataset.econ,on=!!S.economy[k];b.classList.toggle('used',!on);const sm=$('small',b);if(sm)sm.textContent=k==='move'?(on?'9 m':'utilisé'):(on?'disponible':'utilisée');});
  const conc=S.concentration;$('#turnConcentration').classList.toggle('none',!conc);$('#turnConcText').textContent=conc?conc.name:'Aucune';
  $$('.nav [data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===S.ui.view));$$('.view').forEach(v=>v.classList.toggle('active',v.id===S.ui.view));
  $$('[data-roll-mode]').forEach(b=>{const on=b.dataset.rollMode===S.rollMode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});
  $$('[data-cond]').forEach(b=>{const k=b.dataset.cond;const on=k==='agony'&&window.RufusCombat?.online()?window.RufusCombat.agonyEligible():!!S.conditions[k];b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));if(k==='agony')b.disabled=S.linceul.state!=='awakened';});
  $('#sharpshooterToggle').classList.toggle('on',S.sharpshooter);
  $('#sharpshooterToggle').setAttribute('aria-pressed',String(S.sharpshooter));
  $$('[data-attack]').forEach(b=>{const a=attacks[b.dataset.attack];const actionUsed=a.cost==='action'&&!S.economy.action,bonusUsed=a.cost==='bonus'&&!S.economy.bonus,followup=(b.dataset.attack==='psychic2'&&!S.psychicFollowup)||(b.dataset.attack==='kori'&&!S.physicalFollowup);b.disabled=!!S.pending||actionUsed||bonusUsed||followup;b.title=actionUsed?'Action déjà utilisée':bonusUsed?'Action bonus déjà utilisée':followup?(b.dataset.attack==='kori'?'Disponible après une attaque avec Veille-songe':'Disponible après la première Lame psychique'):'';});
  $$('.reaction-attack,.reaction-action').forEach(b=>{b.disabled=!S.economy.reaction;b.title=b.disabled?'Réaction déjà utilisée':'';});$$('.bonus-action').forEach(b=>{b.disabled=!S.economy.bonus;b.title=b.disabled?'Action bonus déjà utilisée':'';});
  $('#fireBladeBtn').disabled=!!S.pending;$('#fireBladeBtn').textContent=!S.fireBlade.ready?'Restaurer':S.fireBlade.armed?'Désarmer':'Armer';$('#fireBladeStatus').textContent=!S.fireBlade.ready?'Consommée':S.fireBlade.armed?'Armée':'Disponible';
  $('#visionTarget').value=S.vision.target||'';$('#visionTarget').readOnly=!!window.RPGConnect?.getStatus()?.controlled;$('#visionBtn').disabled=!S.economy.action||!!S.pending;$('#visionStatus').className='status-line '+(S.vision.active?'active':'');$('#visionStatus').textContent=(S.vision.active?'ACTIVE sur '+(S.vision.target||'cible')+' · avantage · critique 17–20. ':'Inactive. ')+'Utilisations depuis repos long : '+S.vision.uses+' · pénalités SAG : '+S.vision.wisPenalty;
  $('#woundBtn').disabled=!S.woundReady||!S.economy.action;$('#woundBtn').textContent=S.woundReady?'Utiliser':'Dépensé aujourd’hui';$('#invisibilityBtn').disabled=!S.invisibilityReady||!S.economy.action;$('#invisibilityBtn').textContent=S.invisibilityReady?'Lancer':'Dépensée aujourd’hui';
  $('#hexCharges').textContent=S.hexCharges;$$('.hex-spell').forEach(b=>{b.disabled=!S.economy.action||S.hexCharges<Number(b.dataset.cost);if(b.dataset.hexSpell==='Image miroir')b.textContent=S.rpgRufusMirror?.mirror?'Actif · '+S.rpgRufusMirror.mirror.doubles+' doubles':'Lancer';});
  $('#linceulState').value=S.linceul.state;const li=acInfo();$('#linceulSummary').innerHTML='<div><small>CA actuelle</small><b>'+li.ac+' · '+esc(li.label)+'</b></div><div><small>Jugement différé</small><b>'+(S.linceul.judgment?'prêt':'dépensé')+'</b></div><div><small>Ombre du Corbeau</small><b>'+(S.linceul.state==='awakened'?(S.linceul.ravenShadow+' / 2'):'verrouillée')+'</b></div>';
  $$('.awakened-only').forEach(x=>x.classList.toggle('locked',S.linceul.state!=='awakened'));
  $$('.linceul-use').forEach(b=>{const k=b.dataset.linceulUse;let disabled=S.linceul.state==='unequipped';if(k==='judgment')disabled||=!S.linceul.judgment;if(k==='lastBreath')disabled||=!S.linceul.lastBreath;if(k==='ravenShadow')disabled||=S.linceul.state!=='awakened'||S.linceul.ravenShadow<=0;if(k==='pilgrim')disabled||=S.linceul.state!=='awakened'||!S.linceul.pilgrim;b.disabled=disabled;});
  $('#luckValue').textContent=S.lucky+' / 3';$('#luckPips').innerHTML=[0,1,2].map(i=>'<button class="pip '+(i<S.lucky?'':'off')+'" aria-label="Point de Chance '+(i+1)+'"></button>').join('');$('#luckSpendBtn').disabled=S.lucky<=0;
  $('#psiDieValue').textContent=S.psiDie?'d'+S.psiDie:'épuisé';if($('#psiDieHeroValue'))$('#psiDieHeroValue').textContent=S.psiDie?'d'+S.psiDie:'épuisé';$$('[data-psi]').forEach(b=>b.classList.toggle('on',Number(b.dataset.psi)===S.psiDie));
  if($('#psiKnackResult'))$('#psiKnackResult').textContent=S.psiKnackLast||'Prêt.';if($('#psiWhispersResult'))$('#psiWhispersResult').textContent=S.psiWhispersLast||'Prêt.';
  if($('#psiRestoreBtn'))$('#psiRestoreBtn').disabled=!S.psiReconstitutionReady||!S.economy.bonus;if($('#psiRestoreStatus'))$('#psiRestoreStatus').textContent=S.psiReconstitutionReady?'Prête · 1/repos long':'Dépensée jusqu’au repos long';
  if($('#psiTeleportBtn'))$('#psiTeleportBtn').disabled=!S.economy.bonus||!S.psiDie;if($('#psiWhispersBtn'))$('#psiWhispersBtn').disabled=!S.economy.action||!S.psiDie;if($('#psiKnackBtn'))$('#psiKnackBtn').disabled=!S.psiDie;
  $('#rufusPassives').textContent='Esquive totale'+(window.__CompanionBridge.defenses().resistances.length?' · Résistance nécrotique':'');
  cockpit?.render();renderAmmo();renderPending();renderSocial();renderInventory();renderJournal();renderResultRibbon();renderSubtabs('arsenal');renderSubtabs('journal');
}

function toggleSneak(context){
  if(S.pending||S[sneakBucket(context)])return;
  commit('Attaque sournoise',S.sneakArmed?'Désarmée':'Armée',()=>{S.sneakArmed=!S.sneakArmed;});
}
function setCounter(label,key,value,max){
  if(!Number.isInteger(value)||value<0||value>max||S[key]===value)return;
  if(controlledCombat()&&window.RPGCorrections)return window.RPGCorrections.request(key,value,'Correction cockpit');
  commit(label,'Correction · '+S[key]+' → '+value,()=>{S[key]=value;});
}
async function correctCounter(label,key,max){
  const input=await RPGDialogs.prompt(label+' · 0 à '+max,String(S[key]));
  if(input!==null&&String(input).trim())setCounter(label,key,Number(input),max);
}
function bind(){
  $$('.nav [data-view]').forEach(b=>b.addEventListener('click',()=>switchView(b.dataset.view)));
  $$('[data-subtabs]').forEach(root=>root.querySelectorAll('.subtab').forEach(b=>b.onclick=()=>setSubtab(root.dataset.subtabs,b.dataset.subtab)));
  $('#damageBtn').onclick=$('#mobileDamage').onclick=async ()=>(await changeHp('damage'));$('#healBtn').onclick=$('#mobileHeal').onclick=async ()=>(await changeHp('heal'));bindHpInputs();

  $('#nextTurn').onclick=$('#mobileNextTurn').onclick=nextTurn;const stopConc=async ()=>{if(S.concentration&&(await RPGDialogs.confirm('Mettre fin à « '+S.concentration.name+' » ?')))endConcentration('arrêt manuel');};$('#turnConcentration').onclick=stopConc;$('#mobileConcentration').onclick=stopConc;
  $$('[data-roll-mode]').forEach(b=>b.onclick=()=>{const before=sneakEligible(attacks.psychic,'own');S.rollMode=b.dataset.rollMode;save();render();if(!before&&sneakEligible(attacks.psychic,'own'))playFx('sneak-ready','');});
  $$('[data-cond]').forEach(b=>b.onclick=()=>{const before=sneakEligible(attacks.psychic,'own');const k=b.dataset.cond;if(k==='agony'&&window.RufusCombat?.online())return window.RufusCombat.requestAgony();if(k==='agony'&&S.linceul.state!=='awakened')return;S.conditions[k]=!S.conditions[k];save();render();if(k==='allyAdjacent'&&!before&&sneakEligible(attacks.psychic,'own'))playFx('sneak-ready','');});
  $('#sharpshooterToggle').onclick=()=>{S.sharpshooter=!S.sharpshooter;save();render();};
  $$('[data-attack]').forEach(b=>b.onclick=()=>startAttack(b.dataset.attack,'own'));$$('[data-reaction-attack]').forEach(b=>b.onclick=()=>startAttack(b.dataset.reactionAttack,'reaction'));
  $('#pendingAttack').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-hit'))resolveAttack(true);else if(b.hasAttribute('data-miss'))resolveAttack(false);else if(b.hasAttribute('data-cancel-attack')&&!controlledCombat())undo();else if(b.hasAttribute('data-lucky-pending'))(await spendLuckyPending());else if(b.hasAttribute('data-guided-psi'))useGuidedStrikePending();else if(b.hasAttribute('data-raven-pending'))useRavenPending();else if(b.hasAttribute('data-special-hit'))resolveWound(true);else if(b.hasAttribute('data-special-miss'))resolveWound(false);});
  $$('[data-cunning]').forEach(b=>b.onclick=()=>useCunning(b.dataset.cunning));$$('.reaction-action').forEach(b=>b.onclick=()=>useReaction());
  $('#armSneak').onclick=()=>toggleSneak('own');
  $('#cockpitReactionSneak').onclick=()=>S[sneakBucket('reaction')]?restoreSneak('reaction'):toggleSneak('reaction');
  $('#cockpitLastResult').onclick=()=>{
    const opened=document.body.classList.toggle('cockpit-result-open');
    $('#cockpitLastResult').setAttribute('aria-expanded',String(opened));
    if(opened)$('#resultRibbon').classList.remove('collapsed');
  };
  $('#cockpitAdvancedResources').onclick=()=>{cockpit.close();window.RPGCorrections?.open('psiDie');};
  $('#cockpitCorrectLuck').onclick=()=>correctCounter('Points de Chance','lucky',3);
  $('#cockpitHexCharges').onclick=()=>correctCounter('Charges Hexen','hexCharges',5);
  $$('[data-hex-step]').forEach(button=>button.onclick=()=>setCounter('Charges Hexen','hexCharges',S.hexCharges+Number(button.dataset.hexStep),5));
  $('#fireBladeBtn').onclick=toggleFireBlade;$('#visionBtn').onclick=()=>useVision();$('#woundBtn').onclick=useWound;$('#invisibilityBtn').onclick=useInvisibility;
  $$('.hex-spell').forEach(b=>b.onclick=async ()=>(await castHex(b.dataset.hexSpell,Number(b.dataset.cost),b.dataset.concentration==='true')));
  $('#hexDawnBtn').onclick=()=>commit('Aube · Hexen Blade','Recharge 1d4+1.',()=>{hexDawn();});
  $('#linceulState').onchange=e=>commit('Linceul · état','État : '+e.target.value,()=>{S.linceul.state=e.target.value;if(e.target.value!=='awakened')S.conditions.agony=false;});
  $$('.linceul-use').forEach(b=>b.onclick=()=>useLinceul(b.dataset.linceulUse));$('#luckSpendBtn').onclick=spendLucky;
  $$('[data-psi]').forEach(b=>b.onclick=()=>setCounter('Dé psionique','psiDie',Number(b.dataset.psi),10));
  $('#shortRestBtn').onclick=shortRest;$('#longRestBtn').onclick=longRest;$('#quickShortRestBtn').onclick=shortRest;$('#quickLongRestBtn').onclick=longRest;$('#mobileShortRest').onclick=shortRest;$('#mobileLongRest').onclick=longRest;$('#newDayBtn').onclick=newDay;$('#undoBtn').onclick=undo;
  $('#psiKnackBtn').onclick=usePsiKnack;$('#psiWhispersBtn').onclick=usePsiWhispers;$('#psiRestoreBtn').onclick=restorePsi;$('#psiTeleportBtn').onclick=psychicTeleport;
  $$('[data-social-mode]').forEach(b=>b.onclick=()=>{S.socialMode=b.dataset.socialMode;save();renderSocial();});$$('[data-social-surface]').forEach(b=>b.onclick=()=>{S.ui.socialTab=b.dataset.socialSurface==='inventory'?'inventory':'skills';save();renderSocial();});$$('[data-social-tab]').forEach(b=>b.onclick=()=>{S.ui.socialTab=b.dataset.socialTab;save();renderSocial();});
  $$('.inventory-tabs button').forEach(b=>b.onclick=()=>{S.inventoryTab=b.dataset.inventoryTab;save();renderInventory();});$('#inventorySearch').oninput=renderInventory;$('#addItemBtn').onclick=()=>openItemEditor(-1);$('#itemEditor').onsubmit=saveItem;$('#deleteItemBtn').onclick=deleteItem;$('#closeItemBtn').onclick=closeItemEditor;$('#pickImageBtn').onclick=pickImage;$('#imageFile').onchange=e=>handleImage(e.target.files?.[0]);
  $('#ribbonUndo').onclick=undo;$('#ribbonToggle').onclick=()=>$('#resultRibbon').classList.toggle('collapsed');$('#resultRibbon').addEventListener('click',e=>{if(e.target.closest('button'))return;if($('#resultRibbon').classList.contains('collapsed'))$('#resultRibbon').classList.remove('collapsed');});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#itemEditor').hidden)closeItemEditor();});
  $('#notesInput').addEventListener('input',e=>{S.notes=e.target.value.slice(0,150000);save();});$('#togglePreviewBtn').onclick=()=>{S.notesPreview=!S.notesPreview;save();renderJournal();};
  $('#clearJournalBtn').onclick=async ()=>{if((await RPGDialogs.confirm('Vider le journal mécanique ?'))){S.journal=[];save();renderJournal();}};
  $('#inventoryExportBtn').onclick=exportInventory;$('#inventoryImportBtn').onclick=()=>$('#inventoryImportFile').click();$('#inventoryImportFile').onchange=e=>importInventory(e.target.files?.[0]);$('#exportBtn').onclick=exportData;$('#exportNotesBtn').onclick=exportNotes;$('#importBtn').onclick=()=>$('#importFile').click();$('#importFile').onchange=e=>importData(e.target.files?.[0]);$('#restoreBackupBtn').onclick=restoreBackup;$('#resetBtn').onclick=resetAll;
}

window.__CompanionBridge={concentrationProfile:()=>({modifier:veilleWorn(S.inventory)?2:0}),id:'rufus',name:'Rufus',get maxHp(){return S.maxHp},initiative:{bonus:3,mode:'normal'},read:()=>S,healthRefresh:()=>{render();save()},used:false,ac:()=>acInfo().ac,inventory:()=>S.inventory,resources:s=>({psiDie:s.psiDie,lucky:s.lucky,hexCharges:s.hexCharges,psiReconstitutionReady:s.psiReconstitutionReady,ravenShadow:s.linceul.ravenShadow,pilgrim:s.linceul.pilgrim,judgment:s.linceul.judgment,fireBladeReady:s.fireBlade.ready,visionUses:s.vision.uses}),statuses:s=>[s.linceul.state!=='unequipped'?'linceul '+s.linceul.state:null,s.vision.active?'vision':null].filter(Boolean),custom:s=>({sneak:{own:s.sneakOwn,reaction:s.sneakReaction},linceul:s.linceul,fireBlade:s.fireBlade,vision:s.vision,pending:s.pending?{kind:s.pending.kind,attackId:s.pending.attackId}:null}),cancelPending:()=>{S.pending=null;render();save();},pending:()=>S.pending,lastHit:()=>window.__lastAttackHit??null,lastDamage:()=>Array.isArray(window.__lastDamageComponents)?window.__lastDamageComponents:null,commands:{damage:n=>applyHp('damage',n),heal:n=>applyHp('heal',n),setHP:n=>commit('PV fixés',`${n} PV`,()=>{S.hp=Math.min(S.maxHp,n)}),setTemporaryHP:n=>commit('PV temporaires',`${n} PV temp`,()=>{S.tempHp=n}),setResource:(k,v)=>{if(!['lucky','hexCharges','psiDie'].includes(k))throw Error('Ressource inconnue');commit('Ressource ajustée',`${k} : ${v}`,()=>{S[k]=v})},changeResource:(k,d)=>window.__CompanionBridge.commands.setResource(k,Math.max(0,S[k]+d)),setRollMode:m=>commit('Mode de jet',m,()=>{S.rollMode=m}),resetCombat:()=>commit('Prépa Fight','Données de tour réinitialisées · Tour 1.',()=>{S.turn=1;S.round=1;S.turnDamage=0;S.economy={action:true,bonus:true,reaction:true,move:true};window.__CompanionBridge.correctionLog=text=>commit('Correction',text,()=>{});S.sneakOwn=false;S.sneakReaction=false;S.sneakArmed=false;S.psychicFollowup=false;S.physicalFollowup=false;S.conditions.allyAdjacent=false;S.conditions.agony=false;S.pending=null}),nextTurn,clearConcentration:()=>endConcentration('contrôle réseau'),setConcentration:name=>commit('Concentration',String(name),()=>{S.concentration={name:String(name),source:'manuel'}}),addInventoryItem:item=>commit('Objet ajouté',String(item.name||'Objet'),()=>{S.inventory.push(sanitizeItem(item))}),updateInventory:item=>commit('Objet modifié',String(item.id||item.name),()=>{let i=S.inventory.find(x=>x.name===item.id||x.name===item.name);if(!i)throw Error('Objet inconnu');if(item.qty!==undefined)i.qty=clamp(item.qty,0,999);if(item.note!==undefined)i.note=String(item.note).slice(0,3000)}),removeInventoryItem:id=>commit('Objet retiré',String(id),()=>{S.inventory=S.inventory.filter(x=>x.name!==id)}),applyHitDecision:hit=>S.pending?.kind==='wound'?resolveWound(hit):resolveAttack(hit),undo}};
window.__CompanionBridge.hasteWeapons=()=>Object.entries(attacks).filter(([id,spec])=>spec.cost!=='bonus'&&(!spec.ranged||equippedRanged().includes(id))).map(([id,spec])=>({id,label:spec.name}));window.__CompanionBridge.hasteAttack=weapon=>startAttack(weapon||'psychic','haste');
window.__CompanionBridge.checkProfile=ability=>({modifier:effectiveAbilities().find(x=>x.abbr===ability)?.mod,disadvantage:ability==='SAG'&&S.vision.wisPenalty>0});
window.__CompanionBridge.saveProfile=ability=>({modifier:effectiveAbilities().find(x=>x.abbr===ability)?.save,disadvantage:ability==='SAG'&&S.vision.wisPenalty>0});
window.__CompanionBridge.defenses=()=>{const collier=S.inventory.find(i=>i.name==='Collier de résistance nécrotique'&&i.equipped&&i.qty>0);return {resistances:collier?['nécrotiques']:[],sources:collier?[{name:collier.name,resistance:'nécrotiques'}]:[]};};
window.__CompanionBridge.rufusNative={guided:useGuidedStrikePending,absorb:()=>useLinceul('ravenShadow'),commit,log:logEvent,fx:playFx,die,visionMatches};
window.__CompanionBridge.combatTurn=q=>{if(!q.activeParticipantId||q.session?.markerOnly)return;const stamp=JSON.stringify([q.combatId,q.activeParticipantId,q.session?.turnStartRevision??q.turnStartRevision??q.round]);if(S.rpgSneakTurnStamp!==stamp){S.rpgSneakTurnStamp=stamp;S.sneakReaction=false;save();render()}};
window.__CompanionBridge.adjustTurnDamage=delta=>{S.turnDamage=Math.max(0,(Number(S.turnDamage)||0)+delta);render()};
const topSection=$('.app > .top');
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{
  topSection.parentElement.style.setProperty('--rufus-top-height',topSection.getBoundingClientRect().height+'px');
}).observe(topSection);
load();bind();
cockpit=window.RufusCockpit.bind({
  state:()=>S,attacks,equipped:equippedRanged,guided:controlledCombat,select:selectWeapon,
  eligibility:sneakEligible,bucket:sneakBucket,rollMode:attackRollMode,
  abilities:effectiveAbilities,
  openArsenal:id=>{switchView('arsenal');setSubtab('arsenal',id);}
});
renderAmmo=window.RufusAmmoUI.bind({
  state:()=>S,weapon:activeWeapon,controlled:controlledCombat,download,toast,
  change:mutate=>{mutate(S);save();cockpit.render();renderAmmo();},
  commit:(title,detail,mutate)=>commit(title,detail,()=>mutate(S),undefined,true)
});
function refreshCockpit(){cockpit.render();renderAmmo();}
window.addEventListener('rpg-table:mode',refreshCockpit);
window.addEventListener('rpg-table:context',refreshCockpit);
window.addEventListener('rpg-resolution:change',refreshCockpit);
render();switchView(S.ui.view||'combat');
if(migrated)toast('Anciennes données Rufus récupérées dans Companion V3.');
})();

