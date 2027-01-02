import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=process.cwd();
let serving=true;
const server=createServer(async(req,res)=>{try{
 if(!serving){res.writeHead(503);res.end();return;}
 const u=new URL(req.url,'http://localhost'),file=resolve(root,'.'+u.pathname.replace(/\/$/,'/index.html'));
 if(!file.startsWith(root+'/'))throw Error('Path outside repo');
 const data=await readFile(file);res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'})[extname(file)]||'application/octet-stream');res.end(data);
}catch{res.writeHead(404).end()}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+server.address().port;
const engine=process.env.E2E_BROWSER==='webkit'?webkit:chromium;
let browser;
try{
  browser=await engine.launch(engine===webkit?{executablePath:process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE}:{
    executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']
  });
  const errors=[];
  const page=await browser.newPage({viewport:{width:1180,height:820},hasTouch:true});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://**',route=>route.abort());
  const wire=[];
  await page.routeWebSocket('ws://127.0.0.1:9999/',socket=>{
    socket.onMessage(raw=>{
      const msg=JSON.parse(raw);
      wire.push(msg);
      if(msg.type==='hello')socket.send(JSON.stringify({type:'welcome',protocolVersion:1,
        capabilities:msg.clientCapabilities,room:'qa-rufus',payload:{sessionMode:'table-free'}}));
    });
  });
  await page.goto(base,{waitUntil:'domcontentloaded'});
  const $=selector=>page.locator(selector);
  const stock=id=>page.evaluate(id=>window.RufusAmmo.stock(window.__CompanionBridge.read().inventory,id),id);
  const state=()=>page.evaluate(()=>window.__CompanionBridge.read());
  const tap=selector=>$(selector).click();
  const enterManualRoll=async(p,n)=>{
    const field=p.locator('#manualRoll');
    if(!await field.isVisible())await p.locator('.tablet-manual summary').click();
    await field.fill(String(n));
  };
  const manual=async(n,selector='#ammoShoot')=>{
    await enterManualRoll(page,n);
    await tap(selector);
  };
  const result=async()=>$('#companion-result-focus').waitFor({state:'visible'});
  const closeResult=async()=>{
    const dialog=$('#companion-result-focus');
    if(await dialog.isVisible())await dialog.locator('button').first().click();
  };
  const undo=()=>page.evaluate(()=>window.__CompanionBridge.commands.undo());

  const capture = async name => {
    if (process.env.RUFUS_CAPTURES) {
      await page.waitForFunction(()=>{const t=document.querySelector('#toast');return !t.classList.contains('show')&&Number(getComputedStyle(t).opacity)<.01;});
      await page.screenshot({path:resolve(process.env.RUFUS_CAPTURES,name+'.png')});
    }
  };
  await $('#cc-turnbar-standard[data-compact]').waitFor();
  await $('.top>.vitals .cc-turn-effects').waitFor();
  for(const key of ['action','bonus','reaction']) {
    assert.equal(await $('.cc-turn-'+key).getAttribute('data-rpg-economy-glow'),key);
    assert.equal(await $('.cc-turn-'+key).getAttribute('aria-pressed'),'false');
  }
  assert.equal(await $('.cc-turn-conc').getAttribute('data-rpg-economy-glow'),null);
  const connect = $('.desktop-main-nav .rpg-connect-launch');
  await connect.click();
  assert.equal(await $('#rufus-connect-panel').isVisible(),true);
  await page.keyboard.press('Escape');
  assert.equal(await $('#rufus-connect-panel').isHidden(),true);
  assert.equal(await connect.getAttribute('aria-expanded'),'false');
  await page.evaluate(()=>document.body.classList.add('cc-result-fx-pending'));
  assert.equal(await connect.isHidden(),true);
  await page.evaluate(()=>document.body.classList.remove('cc-result-fx-pending'));
  assert.equal(await connect.isVisible(),true);
  const strikeBox = await $('#ammoShoot').boundingBox();
  await page.waitForFunction(()=>[...document.querySelectorAll('img.rpg-asset-icon')].filter(i=>i.getClientRects().length).every(i=>i.complete&&i.naturalWidth>0));
  assert.equal(await $('.top .rpg-stat-label img').count(),6);
  assert.equal(await $('#cc-turnbar-standard .cc-turn-icon img, .top>.vitals .cc-turn-effects .cc-turn-icon img').count(),12);
  assert.equal(await $('.cc-turn-rest:visible').count(),1);
  assert.equal(await $('.cc-turn-effects:visible').count(),1);
  assert.equal(await $('.tactical-category img').count(),4);
  assert.equal(await $('#ammoShoot .cockpit-attack-emblem img').count(),1);
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.top .stat')].every(e=>e.scrollWidth<=e.clientWidth+1)),'Stats without horizontal overflow');
  const headerBezels=await page.evaluate(()=>[...document.querySelectorAll('.top > :is(.identity,.vitals,.combat-abilities)')].map(e=>{
    const css=getComputedStyle(e);
    return {border:css.borderTop,radius:css.borderTopLeftRadius,shadow:css.boxShadow,ornament:getComputedStyle(e,'::before').display};
  }));
  assert.equal(headerBezels.length,3);
  assert.deepEqual(headerBezels[0],headerBezels[1],'Identity and vitals share a bezel');
  assert.deepEqual(headerBezels[0],headerBezels[2],'Identity and characteristics share a bezel');
  assert.equal(headerBezels[0].ornament,'none');
  const assertPolish=async(p)=> {
    const summary=p.locator('.tablet-manual summary');
    const open=await p.locator('#manualRoll').isVisible();
    if(!open)await summary.click();
    const geometry=await p.evaluate(()=>{
      const r=s=>document.querySelector(s).getBoundingClientRect();
      const controls=[...document.querySelectorAll('.cockpit-rolls > button,.tablet-manual > summary')];
      const icon=r('#ammoShoot .cockpit-attack-emblem'),label=r('#ammoShoot .cockpit-attack-label');
      const roll=r('.cockpit-rolls'),attack=r('#ammoShoot'),manual=r('.tablet-manual > label'),input=r('#manualRoll');
      return {
        separate:icon.right<=label.left+1,
        rows:roll.bottom<=attack.top+1,
        contained:input.width>0&&input.right<=manual.right+1&&input.left>=manual.left-1&&manual.left>=0&&manual.right<=innerWidth,
        rollFit:controls.every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().height>=44),
        cards:r('#cockpitFire').top-r('#cockpitSneak').bottom,
        aligned:Math.abs(r('#armSneak').width-r('#fireBladeBtn').width)<=1,
        turnFit:[...document.querySelectorAll('#cc-turnbar-standard .cc-turn-cell')].filter(e=>e.getClientRects().length).every(e=>e.scrollHeight<=e.clientHeight+1),
        attackVisible:attack.bottom<=innerHeight+1,
        detailFit:!document.querySelector('.cockpit-attack-detail').getClientRects().length ||
          r('.cockpit-attack-detail').bottom<=attack.bottom-5
      };
    });
    if(!open)await summary.click();
    assert.ok(geometry.separate,'Attack emblem does not overlap its dynamic label');
    assert.ok(geometry.rows,'Roll controls above full-width attack');
    assert.ok(geometry.contained&&geometry.rollFit,'Roll and manual input contained '+JSON.stringify(geometry));
    assert.ok(geometry.cards>=4&&geometry.aligned,'Attack modifiers separated with equal buttons');
    assert.ok(geometry.turnFit&&geometry.attackVisible,'Turnbar and attack without vertical clipping');
    assert.ok(geometry.detailFit,'Dynamic attack detail clear of lower bevel');
  };
  const assertWeaponFit=async(p,context)=>{
    const g=await p.evaluate(()=>{
      const panel=document.querySelector('.cockpit-active');
      const pr=panel.getBoundingClientRect();
      const items=[...panel.querySelectorAll('button, .combat-modifier-copy, #cockpitWeaponName, #cockpitWeaponProperties, #ammoSummary, #cockpitAdvantage')].filter(e=>e.getClientRects().length);
      // The intentional horizontally scrollable projectile list can have extra custom ammo.
      const offenders=items.filter(e=>{
        const r=e.getBoundingClientRect();
        return r.bottom>pr.bottom-2||r.top<pr.top||(!e.closest('.rufus-ammo-options')&&(r.right>pr.right-2||r.left<pr.left))||e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2;
      }).map(e=>({label:e.textContent.trim(),id:e.id,bottom:Math.round(e.getBoundingClientRect().bottom-pr.bottom),overflowX:e.scrollWidth-e.clientWidth,overflowY:e.scrollHeight-e.clientHeight}));
      return {overflow:panel.scrollHeight-panel.clientHeight,offenders};
    });
    assert.ok(g.overflow<=1&&g.offenders.length===0,'All controls inside the active weapon panel · '+context+' '+JSON.stringify(g));
  };
  await assertPolish(page);
  await capture('apres');
  // Match the reduced browser viewport visible in the real iPad capture.
  for(const height of [790,760]){
    await page.setViewportSize({width:1180,height});
    await page.waitForFunction(()=>Math.abs(parseFloat(document.documentElement.style.getPropertyValue('--rufus-viewport-height'))-innerHeight)<=2);
    await page.waitForTimeout(100);
    for(const key of ['veille','psychic','hexen','crossbow','bow']){
      await tap('[data-weapon-card='+key+']');
      await $('#cockpitWeaponImage').evaluate(img=>img.decode());
      await assertPolish(page);
      await assertWeaponFit(page,key+' '+height);
      await capture('ipad-'+height+'-'+key);
    }
  }
  await tap('[data-weapon-card=veille]');
  await page.setViewportSize({width:1180,height:820});
  await page.waitForFunction(()=>Math.abs(parseFloat(document.documentElement.style.getPropertyValue('--rufus-viewport-height'))-innerHeight)<=2);
  await page.waitForTimeout(100);
  // Premium display reads existing state only; it must follow both HP and maxHP.
  const meter = () => $('#cockpitHpMeter').evaluate(m => ({value:m.value,max:m.max,health:m.dataset.health}));
  assert.deepEqual(await meter(),{value:80,max:80,health:'healthy'});
  await page.evaluate(()=>window.__CompanionBridge.commands.setHP(20));
  assert.deepEqual(await meter(),{value:20,max:80,health:'critical'});
  await undo();
  assert.deepEqual(await meter(),{value:80,max:80,health:'healthy'});
  assert.equal(await $('.top .stat').count(),6);
  assert.equal(await $('#cockpitLiveEffects').isHidden(),true);
  await page.evaluate(()=>{window.__CompanionBridge.read().rpgTableConditions=['Aveuglé'];window.__CompanionBridge.healthRefresh();});
  assert.deepEqual(await $('#cockpitLiveEffects li').allTextContents(),['Aveuglé']);
  await page.evaluate(()=>{window.__CompanionBridge.read().rpgTableConditions=[];window.__CompanionBridge.healthRefresh();});
  assert.equal(await $('#cockpitLiveEffects').isHidden(),true);
  assert.equal(await $('.top .stat').filter({hasText:'Sournoise'}).count(),0);
  assert.ok(strikeBox.height>=60);
  assert.ok(strikeBox.y+strikeBox.height<=820);
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.combat-ability button')].every(b=>b.getBoundingClientRect().height>=44 && b.getBoundingClientRect().width>=44)));

  for (const key of ['action','bonus','reaction']) {
    await tap('.cc-turn-'+key);
    if(key==='reaction')await $('#turn-command-dropdown').getByRole('button',{name:'Dépenser manuellement'}).click();
    assert.equal((await state()).economy[key],false,key);
    await page.waitForFunction(key=>!document.querySelector('.cc-turn-'+key).hasAttribute('data-rpg-economy-glow'),key);
    assert.equal((await state()).pending,null);
    await tap('.cc-turn-'+key);
    if(key==='reaction')await $('#turn-command-dropdown').getByRole('button',{name:'Restaurer la réaction'}).click();
    assert.equal((await state()).economy[key],true,key);
    await page.waitForFunction(key=>document.querySelector('.cc-turn-'+key).dataset.rpgEconomyGlow===key,key);
  }
  for(const key of ['action','bonus','reaction','other']){
    await tap('[data-cockpit-menu='+key+']');
    assert.equal(await $('[data-cockpit-pane='+key+']').isVisible(),true);
    assert.equal((await state()).economy.action,true);
    assert.equal((await state()).economy.bonus,true);
    assert.equal((await state()).economy.reaction,true);
    assert.deepEqual(await $('#ammoShoot').boundingBox(),strikeBox);
    const box = await $('#cockpitPopup').boundingBox();
    const col = await $('.cockpit-tactics').boundingBox();
    assert.ok(box.x>=col.x && box.x+box.width<=col.x+col.width+1 &&
      box.y>=col.y && box.y+box.height<=col.y+col.height+1,'Tactical panel stays in right column');
    assert.equal(await $('#cockpitPopup').evaluate(p=>p.parentElement.classList.contains('cockpit-tactics')),true);
    assert.equal(await $('#cockpitVision').isVisible(),true);
    assert.equal(await $('[data-cockpit-menu='+key+']').getAttribute('aria-expanded'),'true');
    await capture('tactique-'+key);
    await tap('[data-cockpit-menu='+key+']');
    assert.equal(await $('#cockpitPopup').isHidden(),true);
    assert.equal(await $('[data-cockpit-menu='+key+']').getAttribute('aria-expanded'),'false');
  }
  assert.equal(await $('.rpg-ds-characteristic-icon').count(),6);
  await page.waitForFunction(()=>[...document.querySelectorAll('.rpg-ds-characteristic-icon')].every(i=>i.complete&&i.naturalWidth===144));
  assert.deepEqual(await $('.rpg-ds-characteristic-icon').evaluateAll(imgs=>imgs.map(i=>i.getAttribute('src').split('/').pop())),
    ['strength.webp','dexterity.webp','constitution.webp','intelligence.webp','wisdom.webp','charisma.webp']);
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.rpg-ds-characteristic')].every(t=>t.scrollWidth<=t.clientWidth+1&&t.scrollHeight<=t.clientHeight+1)));
  assert.equal(await $('.rpg-ds-characteristics-heading').innerText(),'Caractéristiques');
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.rpg-ds-characteristic')].every(tile=>{
    const right=tile.getBoundingClientRect().right;
    return [...tile.querySelectorAll('strong > span,strong > b')].every(el=>right-el.getBoundingClientRect().right>=6);
  })), 'DS-CAR score/labels have >=6px clearance from tile edge');
  const abilityLabels = await $('.combat-ability').allTextContents();
  assert.deepEqual(abilityLabels,['FOR 8Test -1JDS -1','DEX 16Test +3JDS +7','CON 14Test +2JDS +2',
    'INT 13Test +1JDS +5','SAG 14Test +2JDS +2','CHA 16Test +3JDS +3']);
  assert.deepEqual(await $('.combat-ability[data-proficient=true] > strong').allTextContents(),['DEX 16','INT 13']);
  if(process.env.RUFUS_CAPTURES)await $('.top').screenshot({path:resolve(process.env.RUFUS_CAPTURES,'entete.png')});
  await tap('#cockpitVision');
  await $('#visionTarget').fill('Sentinelle de recette');
  await capture('vision');
  await $('#cockpitVisionDialog').getByRole('button',{name:'Fermer'}).click();
  assert.equal((await state()).vision.uses,0);
  await tap('#cockpitVision');
  await $('#visionTarget').fill('Sentinelle de recette');
  await tap('#visionBtn');
  assert.equal((await state()).vision.target,'Sentinelle de recette');
  assert.equal((await state()).vision.uses,1);
  assert.equal((await state()).economy.action,false);
  await undo();
  assert.equal((await state()).vision.uses,0);
  assert.equal((await state()).economy.action,true);

  const loadedIcons=()=>page.evaluate(()=>{
    const icons=[...document.querySelectorAll('.cockpit-weapon img, #ammoOptions img')];
    return icons.length===9&&icons.every(icon=>icon.complete&&icon.naturalWidth>0&&/\.(webp|png)$/.test(icon.src));
  });
  assert.equal(await $('[data-weapon-card=bow]').isEnabled(),true);
  assert.equal(await $('[data-weapon-card=bow]').isVisible(),true);
  assert.equal(await $('#cockpitAmmo').isHidden(),true);
  for(const key of ['hexen','psychic','veille','bow','crossbow']){
    await tap('[data-weapon-card='+key+']');
    assert.equal(await $('[data-weapon-card='+key+']').getAttribute('aria-pressed'),'true');
    assert.equal((await state()).economy.action,true);
    assert.equal((await state()).pending,null);
    assert.deepEqual(await $('#ammoShoot').boundingBox(),strikeBox);
    await $('#cockpitWeaponImage').evaluate(img=>img.decode());
    const geometry=await page.evaluate(()=>{
      const body=document.querySelector('.cockpit-weapon-body').getBoundingClientRect();
      const ammo=document.querySelector('#cockpitAmmo');
      const sneak=document.querySelector('.cockpit-sneak').getBoundingClientRect();
      const panel=document.querySelector('.cockpit-active');
      return {
        bodyBottom:body.bottom,sneakTop:sneak.top,
        ammoTop:ammo.hidden?null:ammo.getBoundingClientRect().top,
        ammoBottom:ammo.hidden?null:ammo.getBoundingClientRect().bottom,
        panelOverflow:panel.scrollHeight-panel.clientHeight
      };
    });
    assert.ok(geometry.bodyBottom<=geometry.sneakTop+1,'Arme et sournoise sans chevauchement · '+key);
    if(geometry.ammoTop!==null){
      assert.ok(geometry.bodyBottom<=geometry.ammoTop+1&&geometry.ammoBottom<=geometry.sneakTop+1,
        'Munitions entre l’arme et les capacités · '+key);
    }
    assert.ok(geometry.panelOverflow<=1,'Carte centrale visible sans défilement · '+key+' ('+geometry.panelOverflow+' px)');
    assert.equal(await $('#sharpshooterToggle').isVisible(),['bow','crossbow'].includes(key));
    assert.equal(await $('#cockpitFire').isVisible(),true);
    await assertPolish(page);
    await assertWeaponFit(page,key+' 820');
    await capture('arme-'+key);
  }
  await page.waitForFunction(()=>[...document.querySelectorAll('.cockpit-weapon img, #ammoOptions img')]
    .every(icon=>icon.complete&&icon.naturalWidth>0));
  assert.equal(await loadedIcons(),true);
  assert.equal(await stock('bolt'),20);
  assert.equal(await stock('fire'),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),1180);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight),820);
  assert.ok(await page.evaluate(()=>document.querySelector('#ammoShoot').getBoundingClientRect().bottom<=innerHeight));
  await tap('[data-weapon-card=hexen]');
  await tap('[data-hex-step="-1"]');
  assert.equal((await state()).hexCharges,4);
  assert.equal((await state()).economy.action,true);
  await tap('[data-hex-step="1"]');
  await $('#cockpitActiveWeapon').getByRole('button',{name:'Image miroir · 2'}).click();
  assert.equal((await state()).hexCharges,3);
  assert.equal((await state()).economy.action,false);
  await undo();
  assert.equal((await state()).hexCharges,5);
  assert.equal((await state()).economy.action,true);
  await tap('[data-native-control="#hexDawnBtn"]');
  assert.equal((await state()).hexCharges,5);
  await tap('[data-weapon-card=veille]');
  assert.equal(await $('#ammoShoot').getAttribute('data-attack'),'veille');
  await manual(12);
  await tap('[data-miss]');
  await result();
  await closeResult();
  assert.equal(await $('[data-attack=kori]').isEnabled(),true);
  await assertPolish(page);
  await capture('transition-kori');
  await tap('.cc-turn-bonus');
  assert.equal(await $('#ammoShoot').isDisabled(),true);
  assert.equal(await $('#ammoShoot').getAttribute('data-attack'),'veille');
  await tap('.cc-turn-bonus');
  assert.equal(await $('#ammoShoot').getAttribute('data-attack'),'kori');
  assert.deepEqual(await $('#ammoShoot').boundingBox(),strikeBox);
  await manual(12,'[data-attack=kori]');
  assert.equal((await state()).economy.bonus,false);
  await tap('[data-cancel-attack]');
  assert.equal((await state()).economy.bonus,true);
  await undo();
  // Exercise the fallback even when a service worker or the runner already warmed the CDN.
  await page.evaluate(()=>Object.defineProperty(window,'CompanionDiceEngine',{
    configurable:true,get:()=>undefined,set:()=>{}
  }));
  assert.equal(await $('#cockpitDesktopSaves, [data-cockpit-menu=saves]').count(),0);
  assert.equal(await $('#cockpitActiveWeapon #fireBladeBtn').count(),1);
  assert.equal(await $('#cockpitActiveWeapon #armSneak').count(),1);
  const selectorBox = await $('.cockpit-weapon-grid').boundingBox();
  assert.ok(Math.abs((selectorBox.y+selectorBox.height)-(strikeBox.y+strikeBox.height))<14);
  const roll = $('#rpgPlayerSavePopup');
  for(const [name,modifier,label] of [
    ['Test de Force',-1,'Test FOR'],['Jet de sauvegarde de Force',-1,'JdS FOR'],
    ['Test de Dextérité',3,'Test DEX'],['Jet de sauvegarde de Dextérité · maîtrisé',7,'JdS DEX'],
    ['Test de Constitution',2,'Test CON'],['Jet de sauvegarde de Constitution',2,'JdS CON'],
    ['Test de Intelligence',1,'Test INT'],['Jet de sauvegarde de Intelligence · maîtrisé',5,'JdS INT'],
    ['Test de Sagesse',2,'Test SAG'],['Jet de sauvegarde de Sagesse',2,'JdS SAG'],
    ['Test de Charisme',3,'Test CHA'],['Jet de sauvegarde de Charisme',3,'JdS CHA']
  ]){
    const previous=await page.evaluate(()=>window.RPGPlayerSaves.lastLocal?.requestId??null);
    await page.getByRole('button',{name,exact:true}).click();
    assert.equal(await roll.isHidden(),true);
    if(label.startsWith('JdS')){
      const save=$('.cc-save-static[open]');
      await save.waitFor({state:'visible'});
      assert.match(await save.locator('h2').innerText(),new RegExp(label,'i'));
      const shown=Number(await save.locator('.cc-dice-total').innerText());
      await save.getByRole('button',{name:'Continuer'}).click();
      await save.waitFor({state:'detached'});
      await page.waitForFunction(id=>window.RPGPlayerSaves.lastLocal?.requestId!=null&&window.RPGPlayerSaves.lastLocal.requestId!==id,previous);
      assert.equal((await page.evaluate(()=>window.RPGPlayerSaves.lastLocal)).total,shown);
    }else{
      await $('.rpg-native-dialog p').waitFor({state:'visible'});
      assert.match(await $('.rpg-native-dialog p').innerText(),new RegExp(label));
    }
    const direct = await page.evaluate(()=>window.RPGPlayerSaves.lastLocal);
    assert.equal(direct.baseModifier,modifier);
    assert.equal(direct.circumstantialModifier,0);
    assert.equal(direct.rolls.length,1);
    assert.equal(direct.total,direct.natural+modifier);
    if(label.startsWith('Test'))await tap('.rpg-native-dialog [data-dialog-accept]');
  }
  await tap('[data-weapon-card=crossbow]');
  await tap('[data-projectile=fire]');
  assert.equal(await $('#ammoShoot').isDisabled(),true);
  await tap('[data-projectile=bolt]');

  await manual(12);
  assert.equal(await stock('bolt'),19);
  assert.equal((await state()).pending.total,19);
  assert.equal(await $('#ammoShoot').isDisabled(),true);
  await tap('[data-miss]');
  await result();
  assert.equal(await stock('bolt'),19);
  await closeResult();
  await undo();
  assert.equal(await stock('bolt'),20);
  assert.equal((await state()).economy.action,true);

  await tap('#ammoManageBtn');
  await tap('[aria-label="Modifier · Feu"]');
  await $('#ammoEditor [name=qty]').fill('2');
  await $('#ammoEditor [name=formula]').fill('4');
  await tap('#ammoEditor details summary');
  await $('#ammoEditor [name=ability]').selectOption('CON');
  await $('#ammoEditor [name=dc]').fill('14');
  await $('#ammoEditor [name=effect]').fill('Brûlure');
  await $('#ammoEditor [name=duration]').fill('1 tour');
  await tap('#ammoEditor [type=submit]');
  assert.equal(await stock('fire'),2);
  await tap('[aria-label="Ajouter · Feu"]');
  assert.equal(await stock('fire'),3);
  await tap('[aria-label="Retirer · Feu"]');
  assert.equal(await stock('fire'),2);
  await tap('#ammoAdd');
  await $('#ammoEditor [name=name]').fill('Carreau sifflant');
  await $('#ammoEditor [name=bow]').uncheck();
  await $('#ammoEditor [name=qty]').fill('1');
  await tap('#ammoEditor [type=submit]');
  const custom=(await state()).ammo.types.find(row=>row.name==='Carreau sifflant');
  assert.ok(custom);
  assert.equal(await stock(custom.id),1);
  await undo();
  assert.equal((await state()).ammo.types.some(row=>row.id===custom.id),false);
  assert.equal(await stock(custom.id),0);
  const json={format:'rufus-ammo-v1',ammo:(await state()).ammo,stocks:{bolt:20,arrow:30,explosive:0,fire:2,lightning:0,poison:0}};
  await $('#ammoFile').setInputFiles({name:'ammo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(json))});
  await page.waitForFunction(()=>window.__CompanionBridge.read().journal[0]?.title==='Munitions importées');
  const download=page.waitForEvent('download');
  await tap('#ammoExport');
  assert.equal((await download).suggestedFilename(),'Rufus-Munitions.json');
  await tap('#ammoManagerClose');

  await tap('[data-projectile=fire]');
  await page.reload({waitUntil:'domcontentloaded'});
  assert.equal(await $('[data-projectile=fire]').getAttribute('aria-pressed'),'true');
  await manual(20);
  assert.equal(await stock('fire'),1);
  await page.reload({waitUntil:'domcontentloaded'});
  assert.equal(await stock('fire'),1);
  await tap('[data-hit]');
  assert.equal(await $('#fxStage').evaluate(el=>el.classList.contains('play'))||await $('#companion-result-focus').isHidden(),true);
  await result();
  assert.equal(await $('#fxStage').evaluate(el=>el.classList.contains('play')),false);
  assert.match(await $('#companion-result-focus').innerText(),/FEU\s*4/i);
  assert.match(await $('#companion-result-focus').innerText(),/JdS CON DD 14.*Brûlure.*1 tour/);
  assert.equal((await state()).turnDamage,(await page.evaluate(()=>window.__lastDamageComponents)).reduce((n,x)=>n+x.amount,0));
  await closeResult();
  await undo();
  assert.equal(await stock('fire'),2);

  await tap('[data-weapon-card=psychic]');
  await tap('#armSneak');
  await tap('#fireBladeBtn');
  assert.equal(await $('#cockpitSneak').getAttribute('data-state'),'armed');
  assert.equal(await $('#fireBladeBtn').getAttribute('aria-pressed'),'true');
  assert.equal(await $('#ammoShoot .cockpit-attack-detail').innerText(),'');
  await manual(12);
  await tap('[data-hit]');
  await result();
  assert.equal((await state()).sneakArmed,true);
  assert.equal((await state()).fireBlade.armed,true);
  assert.equal((await state()).sneakOwn,false);
  await closeResult();
  await undo();
  await tap('[data-cond=allyAdjacent]');
  await manual(12);
  assert.equal((await state()).pending.projectile,null);
  await tap('[data-miss]');
  await result();
  assert.equal((await state()).sneakArmed,true);
  assert.equal((await state()).fireBlade.armed,true);
  await closeResult();
  await undo();
  await manual(20);
  assert.match(await $('#pendingAttack').innerText(),/Sournoise armée/);
  await tap('[data-hit]');
  assert.equal(await $('#companion-result-focus').isHidden(),true);
  await result();
  const damage=await $('#companion-result-focus').innerText();
  assert.match(damage,/Sournoise.*12d6/);
  assert.match(damage,/Lame du Feu Caché.*4d6/);
  assert.match(damage,/TOTAL DES DÉGÂTS/);
  assert.equal((await state()).sneakArmed,false);
  assert.equal((await state()).fireBlade.ready,false);
  assert.equal((await state()).sneakOwn,true);
  await closeResult();
  await tap('#restoreSneak');
  assert.equal((await state()).sneakOwn,false);
  await capture('transition-seconde-lame');
  await manual(12,'[data-attack=psychic2]');
  assert.equal((await state()).economy.bonus,false);
  await tap('[data-miss]');
  await closeResult();
  await undo();
  await tap('[data-cockpit-menu=bonus]');
  assert.equal((await state()).economy.bonus,true);
  await tap('[data-cunning=Foncer]');
  assert.equal((await state()).economy.bonus,false);
  await tap('[data-cockpit-menu=reaction]');
  assert.equal((await state()).economy.reaction,true);
  await tap('.reaction-action');
  assert.equal((await state()).economy.reaction,false);

  await page.evaluate(()=>{
    const bridge=window.__CompanionBridge;
    bridge.read().economy.reaction=true;
    bridge.read().sneakOwn=true;
    bridge.combatTurn({combatId:'test-fight',activeParticipantId:'enemy-a',round:2,turnStartRevision:5});
  });
  await tap('[data-cockpit-menu=reaction]');
  await tap('#cockpitReactionSneak');
  await manual(12,'[data-reaction-attack=veille]');
  assert.equal((await state()).pending.sneakBucket,'sneakReaction');
  await tap('[data-hit]');
  await result();
  assert.equal((await state()).sneakReaction,true);
  assert.equal((await state()).sneakOwn,true);
  await closeResult();
  await page.evaluate(()=>window.__CompanionBridge.combatTurn({
    combatId:'test-fight',activeParticipantId:'enemy-b',round:2,turnStartRevision:6
  }));
  assert.equal((await state()).sneakReaction,false);
  assert.equal((await state()).sneakOwn,true);
  assert.equal((await state()).economy.reaction,false);

  await page.evaluate(()=>{
    const value=window.__CompanionBridge.read();
    value.inventory.find(row=>row.name==='Arc standard').equipped=true;
    value.economy.action=true;
    window.__CompanionBridge.healthRefresh();
  });
  await tap('[data-weapon-card=bow]');
  await $('#cockpitWeaponImage').evaluate(img=>img.decode());
  await capture('arme-bow');
  assert.equal(await $('[data-projectile=arrow]').getAttribute('aria-pressed'),'true');
  await tap('#sharpshooterToggle');
  assert.equal(await $('#sharpshooterToggle').getAttribute('aria-pressed'),'true');
  await manual(12);
  assert.equal((await state()).pending.key,'bow');
  assert.equal((await state()).pending.total,14);
  assert.equal(await stock('arrow'),29);
  await tap('[data-miss]');
  await closeResult();
  await undo();
  await tap('#sharpshooterToggle');
  await tap('[data-weapon-card=crossbow]');
  assert.equal(await $('[data-projectile=fire]').getAttribute('aria-pressed'),'true');
  await manual(12);
  await tap('[data-cancel-attack]');
  assert.equal(await stock('fire'),2);
  assert.equal((await state()).economy.action,true);
  await tap('.desktop-main-nav [data-view=arsenal]');
  await tap('[data-subtabs=arsenal] [data-subtab=powers]');
  await page.evaluate(()=>{window.RPGDialogs.prompt=async()=>'+7';});
  await tap('#woundBtn');
  await page.waitForFunction(()=>window.__CompanionBridge.read().pending?.kind==='wound');
  assert.equal((await state()).pending.kind,'wound');
  await tap('.desktop-main-nav [data-view=combat]');
  await tap('[data-special-miss]');
  await result();
  await closeResult();
  await undo();
  assert.equal(await stock('fire'),2);

  // Real client handshake over an intercepted WebSocket using the existing v5 messages.
  await page.evaluate(()=>{
    const node=document.querySelector('.rpg-connect');
    node.querySelector('[name=endpoint]').value='ws://127.0.0.1:9999/';
    node.querySelector('[name=room]').value='qa-rufus';
    node.querySelector('[name=token]').value='local-qa';
    node.querySelector('[data-connect]').click();
  });
  await page.waitForFunction(()=>window.RPGConnect.getStatus().connected&&window.RPGTable.active());
  assert.equal(await page.evaluate(()=>window.RPGConnect.getStatus().controlled),false);
  await page.waitForFunction(()=>document.querySelector('[data-rufus-target-toggle]')?.getClientRects().length&&
    document.querySelector('#ammoShoot').getBoundingClientRect().bottom<=innerHeight);
  const bonusBeforeCorrection = (await state()).economy.bonus;
  for (const available of [!bonusBeforeCorrection,bonusBeforeCorrection]) {
    await tap('.cc-turn-bonus');
    assert.equal((await state()).economy.bonus,available);
    assert.equal(await stock('fire'),2);
  }
  assert.ok(await page.evaluate(()=>{
    const nav=document.querySelector('.desktop-main-nav');
    const buttons=[...nav.children].filter(e=>e.getClientRects().length);
    const tops=buttons.map(e=>e.getBoundingClientRect().top);
    return Math.max(...tops)-Math.min(...tops)<3 && nav.scrollWidth<=nav.clientWidth+1;
  }), 'Connected navigation stays on one row including RPG');
  await page.waitForFunction(()=>!document.querySelector('#toast.show'));
  await page.evaluate(()=>{const t=document.querySelector('#toast');t.textContent='Notification de recette';t.classList.add('show');});
  await page.waitForFunction(()=>{const t=document.querySelector('#toast'),b=t.getBoundingClientRect(),h=document.querySelector('#combatAbilities').getBoundingClientRect();const status=document.querySelector('[data-session-banner]')?.getBoundingClientRect();return b.top>h.bottom&&Number(getComputedStyle(t).opacity)>.9&&b.bottom<=innerHeight&&(!status||b.bottom<=status.top);});
  if(process.env.RUFUS_CAPTURES)await page.screenshot({path:resolve(process.env.RUFUS_CAPTURES,'notification.png')});
  await page.evaluate(()=>document.querySelector('#toast').classList.remove('show'));
  await capture('table-libre-connectee');
  await page.setViewportSize({width:1180,height:790});
  await page.waitForFunction(()=>Math.abs(parseFloat(document.documentElement.style.getPropertyValue('--rufus-viewport-height'))-innerHeight)<=2);
  await page.waitForTimeout(100);
  await assertWeaponFit(page,'connected crossbow with special projectile 790');
  await capture('ipad-790-connecte');
  await page.setViewportSize({width:1180,height:820});
  await page.waitForFunction(()=>Math.abs(parseFloat(document.documentElement.style.getPropertyValue('--rufus-viewport-height'))-innerHeight)<=2);
  await page.waitForTimeout(100);
  await tap('[data-cockpit-menu=reaction]');
  assert.equal(await $('#cockpitPopup').evaluate(p=>p.parentElement.classList.contains('cockpit-tactics')),true);
  assert.ok(await page.evaluate(()=>{
    const panel=document.querySelector('#cockpitPopup').getBoundingClientRect();
    const vision=document.querySelector('#cockpitVision').getBoundingClientRect();
    const attack=document.querySelector('#ammoShoot').getBoundingClientRect();
    return panel.right<=innerWidth && panel.bottom<=vision.top && attack.bottom<=innerHeight;
  }));
  await tap('[data-cockpit-menu=reaction]');
  await tap('[data-rufus-target-toggle]');
  assert.equal(await $('#rpg-target-dock').isVisible(),true);
  await tap('[data-rufus-target-toggle]');
  assert.equal(await $('#rpg-target-dock').isHidden(),true);

  await manual(12);
  assert.equal(await stock('fire'),1);
  await tap('[data-hit]');
  await result();
  assert.match(await $('#companion-result-focus').innerText(),/Brûlure/);
  assert.ok(wire.some(msg=>msg.type==='state'));
  assert.ok(wire.every(msg=>msg.type==='hello'||msg.type==='state'),JSON.stringify(wire.map(x=>x.type)));
  await closeResult();
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  serving=false;
  await page.reload();
  assert.equal(await $('[data-weapon-card=crossbow]').getAttribute('aria-pressed'),'true');
  assert.equal(await loadedIcons(),true);
  assert.equal(await page.evaluate(()=>[...document.styleSheets].some(x=>x.href?.includes('rufus-premium-polish.css')&&x.cssRules.length>0)),true);
  assert.equal(await page.evaluate(()=>[...document.styleSheets].some(x=>x.href?.includes('rufus-responsive-refinement.css')&&x.cssRules.length>0)),true);
  assert.equal(await page.evaluate(()=>[...document.styleSheets].some(x=>x.href?.includes('rufus-combat-card.css')&&x.cssRules.length>0)),true);
  assert.deepEqual(await page.locator('.premium-combat-card img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode().then(()=>img.naturalWidth)))),[144,144,144]);
  assert.ok(await page.evaluate(()=>parseFloat(document.documentElement.style.getPropertyValue('--rufus-viewport-height'))>0));
  await undo();
  await manual(12);
  assert.equal(await stock('fire'),1);
  await tap('[data-miss]');
  await closeResult();
  await page.close();
  serving=true;

  const guided=await browser.newPage({viewport:{width:1180,height:820},hasTouch:true});
  guided.on('pageerror',error=>errors.push(error.message));
  await guided.route('https://**',route=>route.abort());
  const guidedWire=[];
  let sendGuidedVerdict;
  const command=(socket,id,type,payload)=>socket.send(JSON.stringify({
    type:'command',characterId:'rufus',event:{id,type,payload}
  }));
  await guided.routeWebSocket('ws://127.0.0.1:9999/',socket=>socket.onMessage(raw=>{
    const msg=JSON.parse(raw);
    guidedWire.push(msg);
    if(msg.type==='hello'){
      socket.send(JSON.stringify({type:'welcome',protocolVersion:1,
        capabilities:msg.clientCapabilities,room:'guided-qa',payload:{sessionMode:'guided'}}));
      command(socket,'target-guided','targets:set',{
        targets:[{id:'enemy-a',name:'Cible de recette'}],selectedTargetId:'enemy-a'
      });
    }
    if(msg.type==='event')socket.send(JSON.stringify({type:'ack',id:msg.event.id}));
    if(msg.type==='event'&&msg.event.type==='attack:pending-hit'){
      const id=msg.event.payload.attackId;
      sendGuidedVerdict=()=>{
        command(socket,'verdict-guided','attack:decision',{attackId:id,hit:true});
        command(socket,'verdict-guided','attack:decision',{attackId:id,hit:true});
      };
    }
  }));
  await guided.goto(base,{waitUntil:'domcontentloaded'});
  await guided.evaluate(()=>{
    const node=document.querySelector('.rpg-connect');
    node.querySelector('[name=endpoint]').value='ws://127.0.0.1:9999/';
    node.querySelector('[name=room]').value='guided-qa';
    node.querySelector('[name=token]').value='local-qa';
    node.querySelector('[data-connect]').click();
  });
  await guided.waitForFunction(()=>window.RPGConnect.getStatus().controlled&&window.RPGConnect.getStatus().target);
  await guided.locator('[data-weapon-card=crossbow]').click();
  await guided.waitForFunction(()=>document.querySelector('[data-rufus-target-toggle]')?.getClientRects().length&&
    document.querySelector('#ammoShoot').getBoundingClientRect().bottom<=innerHeight);
  assert.match(await guided.locator('[data-rufus-target-toggle]').innerText(),/Cible de recette/);

  await guided.locator('[data-cond=allyAdjacent]').click();
  await guided.locator('#armSneak').click();
  await enterManualRoll(guided,12);
  await guided.locator('#ammoShoot').click();
  await guided.locator('#pendingAttack').waitFor({state:'visible'});
  assert.equal(await guided.locator('#pendingAttack [data-hit]').isHidden(),true);
  assert.equal(await guided.locator('[data-network-sneak]').count(),0);
  for(let elapsed=0;!sendGuidedVerdict&&elapsed<2000;elapsed+=20)await new Promise(ok=>setTimeout(ok,20));
  assert.ok(sendGuidedVerdict,'The guided attack was sent to Encounter');
  sendGuidedVerdict();
  await guided.locator('#companion-result-focus').waitFor({state:'visible'});
  assert.match(await guided.locator('#companion-result-focus').innerText(),/Sournoise.*6d6/);
  const guidedResult=await guided.evaluate(()=>{
    const state=window.__CompanionBridge.read();
    return {sneak:state.sneakOwn,pending:state.pending,stock:window.RufusAmmo.stock(state.inventory,'bolt'),
      hits:state.journal.filter(row=>row.title==='Touché · Arbalète légère duergar').length};
  });
  assert.deepEqual(guidedResult,{sneak:true,pending:null,stock:20,hits:1});
  const damageDeliveries=guidedWire.filter(msg=>msg.type==='event'&&msg.event.type==='attack:damage').map(msg=>msg.event);
  assert.ok(damageDeliveries.length>0);
  assert.equal(new Set(damageDeliveries.map(event=>event.id)).size,1,'One logical damage event');
  for(const copy of damageDeliveries)assert.deepEqual(copy.payload,damageDeliveries[0].payload,'Transport replay preserves the result');
  await guided.close();

  const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  mobile.on('pageerror',error=>errors.push(error.message));
  await mobile.route('https://**',route=>route.abort());
  await mobile.goto(base,{waitUntil:'domcontentloaded'});
  await mobile.waitForFunction(()=>!!window.__CompanionBridge);
  const viewGeometry=async(p)=>p.evaluate(()=>{
    const rect=s=>document.querySelector(s).getBoundingClientRect();
    const turnbar=rect('#cc-turnbar-standard'),attack=rect('#ammoShoot'),nav=rect('.mobile-main-nav');
    return {width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,turnbar:{top:turnbar.top,bottom:turnbar.bottom,left:turnbar.left,right:turnbar.right},
      attack:{top:attack.top,bottom:attack.bottom,left:attack.left,right:attack.right},
      nav:{top:nav.top,bottom:nav.bottom},topBottom:rect('.top').bottom,combatTop:rect('.rufus-cockpit').top,
      nativeHud:!!document.querySelector('#mobileHud').getClientRects().length,
      weaponBottom:rect('.cockpit-weapon-body').bottom,sneakTop:rect('.cockpit-sneak').top};
  });
  assert.equal(await mobile.locator('#mobileHud').isVisible(),true);
  assert.equal(await mobile.locator('[data-mobile-econ=action]').getAttribute('aria-pressed'),'false');
  assert.equal(await mobile.locator('[data-weapon-card=bow]').isVisible(),true);
  // Real portrait -> landscape -> compact landscape -> phone -> landscape layout, without reload.
  for(const [w,h] of [[820,1180],[1180,720],[1024,768],[1180,620],[744,900],[844,390],[390,844],[1180,820],[390,844]]){
    await mobile.setViewportSize({width:w,height:h});
    await mobile.waitForFunction(()=>Math.abs(parseFloat(document.documentElement.style.getPropertyValue('--rufus-viewport-height'))-innerHeight)<=2);
    // Let sticky positions/visual viewport and ResizeObserver settle.
    await mobile.waitForTimeout(100);
    const g=await viewGeometry(mobile);
    const nav = w<768||(w<1000&&h<=560)?'.mobile-main-nav':'.desktop-main-nav';
    assert.equal(await mobile.locator(nav+' .rpg-connect-launch').count(),1);
    assert.equal(await mobile.locator('.rpg-connect-launch').count(),1);
    assert.equal(g.width,w,'No horizontal overflow '+w+'x'+h);
    if(w>=1000){
      assert.ok(g.turnbar.top>=g.topBottom-1&&g.turnbar.bottom<=g.combatTop+1,'Turnbar stays above cockpit after rotation '+w+'x'+h);
      assert.ok(g.turnbar.left>=0&&g.turnbar.right<=w,'Turnbar contained');
      assert.ok(g.attack.top>=0&&g.attack.bottom<=h+1,'Attack visible after rotation');
      assert.ok(g.weaponBottom<=g.sneakTop+1,'No central panel overlap');
      assert.ok(g.height<=h+1,'No main page scroll');
    }else if(w<768||h<=560){
      assert.ok(g.nativeHud,'Native mobile HUD visible');
      assert.ok(g.attack.bottom<=g.nav.top+1&&g.nav.bottom<=h+1,'Attack dock clear of mobile navigation');
      assert.ok(g.attack.top>=0,'Attack dock fully visible');
      assert.ok(g.nav.bottom-g.nav.top<90,'Single-row mobile navigation');
    }
    assert.equal(await mobile.evaluate(()=>window.__CompanionBridge.read().economy.action),true);
  }
  // Existing saves get precisely one loadout migration, preserving HP, stocks,
  // and a later deliberate manual unequip.
  await mobile.evaluate(()=>{const s=window.__CompanionBridge.read();delete s.equipmentRevision;s.inventory.find(x=>x.name==='Arc standard').equipped=false;s.hp=64;window.__CompanionBridge.healthRefresh();});
  await mobile.reload({waitUntil:'domcontentloaded'});
  await mobile.waitForFunction(()=>window.__CompanionBridge?.read()?.equipmentRevision===1);
  assert.equal(await mobile.evaluate(()=>window.__CompanionBridge.read().hp),64);
  assert.equal(await mobile.locator('[data-weapon-card=bow]').isVisible(),true);
  assert.equal(await mobile.evaluate(()=>window.RufusAmmo.stock(window.__CompanionBridge.read().inventory,'arrow')),30);
  await mobile.evaluate(()=>{window.__CompanionBridge.read().inventory.find(x=>x.name==='Arc standard').equipped=false;window.__CompanionBridge.healthRefresh();});
  await mobile.reload({waitUntil:'domcontentloaded'});
  assert.equal(await mobile.locator('[data-weapon-card=bow]').isHidden(),true);
  await mobile.evaluate(()=>{window.__CompanionBridge.read().inventory.find(x=>x.name==='Arc standard').equipped=true;window.__CompanionBridge.healthRefresh();});
  assert.equal(await mobile.locator('[data-weapon-card=bow]').isVisible(),true);
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth),390);
  await mobile.locator('.mobile-main-nav [data-view=arsenal]').click();
  await mobile.locator('.mobile-main-nav [data-view=combat]').click();
  assert.equal(await mobile.locator('.identity').isVisible(),true);
  await mobile.locator('[data-cockpit-menu=reaction]').click();
  assert.equal(await mobile.locator('#cockpitPopup').evaluate(p=>p.classList.contains('cockpit-popup-inline')),false);
  await mobile.locator('[data-cockpit-close]').click();
  assert.equal(await mobile.locator('#cockpitPopup').isHidden(),true);
  assert.deepEqual(errors,[]);
  console.log('Rufus V3.2 cockpit browser smoke passed:',process.env.E2E_BROWSER||'chromium');
}finally{await browser?.close();await new Promise(ok=>server.close(ok));}
