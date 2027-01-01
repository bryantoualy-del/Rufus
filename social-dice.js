window.CompanionDiceTheme={"id":"rufus","primary":"#684092","rim":"#b992eb","secondary":"#543070","floor":"#120c20","surface":["#9466c2","#65418c","#3b245e","#231535"],"edge":"#e1c8ff","aura":"rgba(120,65,178,.26)","border":"#7852a5","panel":"#342144","glow":"#ad74e588","text":"#f4eaff"};
/* Companion social rolls use the character's own rules; this only presents Pik's d20 engine. */
(function(){
  const theme=window.CompanionDiceTheme;
  const key='ccDiceSettingsV1:'+theme.id;
  const defaults={speed:'cinematic',sound:true,haptics:true};
  const read=()=>{try{return {...defaults,...JSON.parse(localStorage.getItem(key)||'{}')}}catch{return {...defaults}}};
  const write=patch=>{const value={...read(),...patch};try{localStorage.setItem(key,JSON.stringify(value))}catch{}window.CompanionDiceEngine?.setSettings(value);paint()};
  const pending=[];
  let last='',scheduled=false;
  const root=document.documentElement;
  for(const [name,value] of Object.entries({aura:theme.aura,highlight:theme.rim,border:theme.border,panel:theme.panel,glow:theme.glow,text:theme.text}))root.style.setProperty('--cc-dice-'+name,value);
  function dispatch(opts){if(window.CompanionDiceEngine)window.CompanionDiceEngine.roll(opts);else pending.push(opts)}
  window.CompanionSocialDice={
    show({label,dice,bonus,total,mode}){
      const rolls=(Array.isArray(dice)?dice:[dice]).map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=20).slice(0,2);
      if(!rolls.length)return;
      const m=mode==='advantage'?'adv':mode==='disadvantage'?'dis':mode||'normal';
      const chosen=rolls.length===1?rolls[0]:m==='adv'?Math.max(...rolls):m==='dis'?Math.min(...rolls):rolls[0];
      const sign=bonus<0?'− ':'+ ';
      const detail='d20 '+rolls.join(' / ')+(rolls.length===2?' → '+chosen:'')+' '+sign+Math.abs(bonus)+' = '+total;
      last=label+' : '+detail;
      dispatch({label,rolls,chosen,total,detail,mode:m});
    },
    last:()=>last
  };
  window.addEventListener('companiondice:ready',()=>{pending.splice(0).forEach(dispatch);paint()});
  window.addEventListener('companiondice:settings',paint);
  function paint(){
    const s=read();
    document.querySelectorAll('.cc-dice-settings button').forEach(b=>{
      const active=b.dataset.diceSpeed?s.speed===b.dataset.diceSpeed:!!s[b.dataset.diceToggle];
      b.classList.toggle('active',active);b.classList.toggle('muted',!active&&!!b.dataset.diceToggle);
      b.setAttribute('aria-pressed',String(active));
    });
  }
  function ensureSettings(){
    const mode=document.querySelector('.kentaro-roll-modes,.social-roll-modes,.v3-social-mode,.social-modebar');
    if(!mode)return;
    const after=mode.closest('.social-head')||mode;
    if(after.nextElementSibling?.classList.contains('cc-dice-settings'))return;
    const bar=document.createElement('div');bar.className='cc-dice-settings';bar.setAttribute('role','group');bar.setAttribute('aria-label','Animation des dés sociaux');
    bar.innerHTML='<button type="button" data-dice-speed="cinematic">Dés · Ciné</button><button type="button" data-dice-speed="fast">Rapide</button><button type="button" data-dice-speed="off">Off</button><button type="button" data-dice-toggle="sound">Son</button><button type="button" data-dice-toggle="haptics">Vibration</button>';
    bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.stopPropagation();if(b.dataset.diceSpeed)write({speed:b.dataset.diceSpeed});else if(b.dataset.diceToggle){const k=b.dataset.diceToggle;write({[k]:!read()[k]})}});
    after.after(bar);paint();
  }
  function scheduleSettings(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;ensureSettings()})}
  ensureSettings();new MutationObserver(scheduleSettings).observe(document.body,{childList:true,subtree:true});
})();

/* Voluntary saving throw UX v1: no setup screen on tap, one-shot mode on hold. */
(function(){
  'use strict';
  const signed=n=>n<0?'− '+Math.abs(n):'+ '+n;
  const create=(tag,cls,content)=>{const el=document.createElement(tag);el.className=cls;if(content!=null)el.textContent=content;return el;};
  function render(root,options){
    const detail=root.querySelector('.cc-dice-detail');
    if(!options.saveBreakdown){detail.textContent=options.detail||('d20 '+options.chosen);return;}
    const {base,aura=0,bless=false,dc=0}=options.saveBreakdown;
    const rolls=options.rolls;
    const formula=create('span','cc-save-formula','d20 '+rolls.join(' / ')+(rolls.length>1?' → '+options.chosen:'')+' '+signed(base));
    if(aura)formula.append(create('span','cc-save-aura',' + '+aura+' Aura de protection'));
    formula.append(document.createTextNode(' = '+options.total+(dc?' / DD '+dc:'')));
    detail.replaceChildren(formula);
    if(bless)detail.append(create('div','cc-save-bless','Bénédiction active · Lancez un d4 et ajoutez son résultat au total.'));
  }
  function show(options){
    if(window.CompanionDiceEngine)return window.CompanionDiceEngine.roll(options);
    // Keep the result available if external WebGL/Three cannot load (offline).
    return new Promise(resolve=>{
      const dlg=document.createElement('dialog');dlg.className='cc-save-static';
      dlg.setAttribute('aria-label',options.label);
      const heading=create('h2','',options.label);
      const mode=create('p','',options.mode==='adv'?'Avantage · meilleur résultat':options.mode==='dis'?'Désavantage · résultat le plus faible':'Jet normal');
      const verdict=create('div','cc-dice-verdict',options.verdict);
      const total=create('div','cc-dice-total',String(options.total));
      const detail=create('div','cc-dice-detail');
      const close=create('button','','Continuer');close.type='button';close.onclick=()=>dlg.close();
      dlg.append(heading,mode,verdict,total,detail,close);render(dlg,options);
      dlg.addEventListener('close',()=>{dlg.remove();resolve();},{once:true});
      document.body.append(dlg);dlg.showModal();
    });
  }
  function bind(selector,launch){
    let gesture=null,menu=null,suppressed=null;
    const target=e=>e.target.closest?.(selector);
    function close(restore=false){
      if(!menu)return;
      const button=menu.anchor;button.setAttribute('aria-expanded','false');
      menu.node.remove();menu=null;if(restore&&button.isConnected)button.focus({preventScroll:true});
    }
    function open(button){
      if(!button.isConnected)return;
      close();const node=create('div','cc-save-mode-menu');
      node.setAttribute('role','group');node.setAttribute('aria-label','Mode de ce jet de sauvegarde');
      for(const [mode,label] of [['normal','Normal'],['adv','Avantage'],['dis','Désavantage']]){
        const choice=create('button','',label);choice.type='button';
        choice.onclick=()=>{close();launch(button,mode);};
        node.append(choice);
      }
      document.body.append(node);menu={node,anchor:button};button.setAttribute('aria-expanded','true');
      const box=button.getBoundingClientRect(),width=node.offsetWidth,height=node.offsetHeight;
      node.style.left=Math.max(8,Math.min(innerWidth-width-8,box.left))+'px';
      node.style.top=(box.bottom+height+8<=innerHeight?box.bottom+4:Math.max(8,box.top-height-4))+'px';
      node.firstElementChild.focus({preventScroll:true});
    }
    function stop(){if(gesture){clearTimeout(gesture.timer);gesture=null;}}
    document.addEventListener('pointerdown',e=>{
      const button=target(e);if(!button||e.button!==0||!e.isPrimary)return;
      stop();suppressed=null;close();
      const g={button,x:e.clientX,y:e.clientY,id:e.pointerId};
      g.timer=setTimeout(()=>{if(gesture===g){suppressed=button;open(button);}},480);gesture=g;
    },true);
    document.addEventListener('pointermove',e=>{if(gesture?.id===e.pointerId&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>12)stop();},true);
    document.addEventListener('pointerup',e=>{if(gesture?.id===e.pointerId)stop();},true);
    document.addEventListener('pointercancel',stop,true);
    document.addEventListener('contextmenu',e=>{const b=target(e);if(!b)return;e.preventDefault();stop();suppressed=b;open(b);},true);
    document.addEventListener('keydown',e=>{const b=target(e);if(e.key==='Escape'&&menu){e.preventDefault();close(true);}else if(b&&((e.shiftKey&&e.key==='F10')||(e.altKey&&e.key==='Enter'))){e.preventDefault();open(b);}},true);
    document.addEventListener('click',e=>{
      const b=target(e);
      if(b){e.preventDefault();e.stopImmediatePropagation();
        if(suppressed===b){suppressed=null;return;}
        close();launch(b,'normal');return;
      }
      if(menu&&!menu.node.contains(e.target))close();
    },true);
    window.addEventListener('resize',()=>close());
  }
  window.CompanionSaveUI={render,show,bind};
})();

window.CompanionSaveUI.bind('[data-save-quick]',(button,mode)=>window.RPGPlayerSaves.prepareLocal(button.dataset.saveQuick,{quick:true,mode}));
