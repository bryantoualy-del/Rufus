import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=process.cwd();
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost'),file=resolve(root,'.'+u.pathname.replace(/\/$/,'/index.html'));
 if(!file.startsWith(root+'/'))throw Error('Path outside repo');
 const data=await readFile(file);
 res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'})[extname(file)]||'application/octet-stream');
 res.end(data);
}catch{res.writeHead(404).end()}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const browser=await (process.env.E2E_BROWSER==='webkit'?webkit:chromium).launch({headless:true});
try{
 const base='http://127.0.0.1:'+server.address().port;
 const page=await browser.newPage({viewport:{width:1180,height:790},hasTouch:true});
 await page.route('https://**',route=>route.abort());
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.CompanionResultFocus&&window.RPGReactions);
 const $=s=>page.locator(s),state=()=>page.evaluate(()=>window.__CompanionBridge.read());
 const tap=s=>$(s).click();
 const expectEffect=async(title,value)=>{
   await $('#companion-result-focus.crf-effect-mode:not([hidden])').waitFor();
   assert.equal(await $('#companion-result-focus .crf-title').textContent(),title);
   if(value!==undefined)assert.equal(await $('#companion-result-focus .crf-figure strong').textContent(),value);
   assert.ok(await page.evaluate(()=>{const e=document.querySelector('#companion-result-focus'),r=e.getBoundingClientRect();return r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth&&getComputedStyle(e).pointerEvents==='none';}));
 };
 const capture=async name=>{if(process.env.RUFUS_CAPTURES){await mkdir(process.env.RUFUS_CAPTURES,{recursive:true});await page.screenshot({path:resolve(process.env.RUFUS_CAPTURES,name+'.png')});}};
 const close=()=>$('#companion-result-focus .crf-head button').click();
 const before=await state();
 await tap('[data-cockpit-menu=reaction]');await tap('.reaction-action');
 await expectEffect('Esquive instinctive','−50 %');
 const after=await state();
 assert.equal(after.economy.reaction,false);assert.equal(after.hp,before.hp);assert.equal(after.journal.length,before.journal.length+1);
 assert.match(after.journal[0].detail,/dégâts de l’attaque divisés par deux/);
 await capture('feedback-esquive-instinctive');
 await close();
 await page.evaluate(()=>window.__CompanionBridge.commands.undo());
 assert.equal((await state()).economy.reaction,true);
 assert.equal(await $('#companion-result-focus').isHidden(),true);
 // Ruse and other explicit transactional confirmations.
 await tap('[data-cockpit-menu=bonus]');await tap('[data-cunning=Foncer]');
 await expectEffect('Ruse · Foncer','Consommée');assert.equal((await state()).economy.bonus,false);
 await capture('feedback-ruse');await close();
 const luck=(await state()).lucky;
 await tap('[data-cockpit-menu=other]');await tap('[data-native-control="#luckSpendBtn"]');
 await expectEffect('Chanceux');assert.equal((await state()).lucky,luck-1);
 assert.ok(Number(await $('#companion-result-focus .crf-figure strong').textContent())>=1);
 await capture('feedback-chanceux');await close();
 await tap('[data-weapon-card=hexen]');
 const hex=(await state()).hexCharges;
 await tap('[data-native-control=".hex-spell[data-cost=\'1\']"]');
 await expectEffect('Hexen Blade · Déguisement',String(hex-1)+' / 5');
 assert.equal((await state()).hexCharges,hex-1);assert.equal((await state()).economy.action,false);
 await capture('feedback-hexen');await close();
 // Actual native reaction engine, with a synthetic MJ request/grant; no real combat session.
 await page.evaluate(()=>{RPGReactions.setAvailable(true);RPGReactions.receive('reaction:request',{reactionId:'qa-effect-1',combatId:'qa',kind:'uncanny-dodge',attackerName:'QA',source:'Attaque test',damage:17});});
 await tap('[data-reaction-option=uncanny-dodge]');
 assert.equal((await state()).economy.reaction,true,'Claim is not a debit');
 const grant=()=>page.evaluate(()=>RPGReactions.receive('reaction:grant',{reactionId:'qa-effect-1',combatId:'qa',kind:'uncanny-dodge',optionId:'uncanny-dodge'}));
 const hp=(await state()).hp;
 await grant();await expectEffect('Esquive instinctive','−50 %');
 assert.equal((await state()).economy.reaction,false);assert.equal((await state()).hp,hp);
 await page.waitForFunction(()=>RPGReactions.pending().some(q=>q.result?.damageMultiplier===.5));
 await capture('feedback-esquive-grant');await close();
 await grant();await page.waitForTimeout(300);
 assert.equal(await $('#companion-result-focus').isHidden(),true,'Replay does not show another card');
 assert.equal((await state()).economy.reaction,false);
 // Explicit non-numeric feedback auto-dismisses and does not mutate state.
 await page.evaluate(()=>CompanionResultFocus.showEffect({eventId:'qa-display',title:'Contrôle',label:'CAPACITÉ',value:'Activée',kind:'resource'}));
 await expectEffect('Contrôle','Activée');
 await $('#companion-result-focus').waitFor({state:'hidden',timeout:6500});
 await page.evaluate(()=>CompanionResultFocus.showStructured({eventId:'qa-roll',title:'Attaque test',attack:{total:18,dice:[11],bonus:7}}));
 assert.equal(await $('#companion-result-focus.crf-effect-mode').count(),0);
 assert.equal(await $('#companion-result-focus .crf-figure strong').textContent(),'18');
 console.log('PASS local abilities, undo, simulated MJ grant, replay, timer and numeric result');
}finally{await browser.close();await new Promise(ok=>server.close(ok));}
