import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=process.cwd();
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{
 const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
 if(!path.startsWith(root+'/'))throw Error('Path');
 const data=await readFile(path);
 res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'}).end(data);
}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const engine=process.env.E2E_BROWSER==='webkit'?webkit:chromium;
let browser;
try{
 browser=await engine.launch({executablePath:process.env.E2E_BROWSER_PATH,args:engine===chromium?['--no-sandbox']:[]});
 const page=await browser.newPage({viewport:{width:1180,height:820},hasTouch:true,reducedMotion:'reduce'});
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.CompanionCompact&&window.CompanionSaveUI);
 const id=await page.evaluate(()=>window.__CompanionBridge.id);
 const btn=page.locator(id==='rufus'?'[data-save-quick]':'.rpg-ds-characteristic button:last-child').first();
 const effects=page.locator('.cc-turn-effects');
 const dlg=page.locator('.cc-compact-effects[open]');
 const inputs=dlg.locator('fieldset').last().locator('input');
 const base=await page.evaluate(()=>window.__CompanionBridge.saveProfile('FOR',{conditions:[]}).modifier);
 const before=await page.evaluate(()=>window.CompanionAPI.getState().resources);
 const result=page.locator('#ccDiceOverlay.open .cc-dice-result.show, .cc-save-static[open]').first();
 async function dismiss(){if(await page.locator('.cc-save-static[open]').count())await page.locator('.cc-save-static[open]').getByRole('button',{name:'Continuer'}).click();else await page.locator('#ccDiceOverlay').click({position:{x:20,y:20}});await page.waitForTimeout(200)}
 async function setEffects(a,b){await effects.click();await inputs.first().setChecked(b);if(id!=='zephyr')await inputs.last().setChecked(a);await dlg.getByRole('button',{name:'Fermer',exact:true}).click()}
 assert.equal(await page.evaluate(()=>window.CompanionCompact.preference()),'cinematic');
 await effects.click();
 assert.equal(await inputs.count(),id==='zephyr'?1:2);
 for(const input of await inputs.all())assert.equal(await input.isChecked(),false);
 await dlg.getByRole('button',{name:'Fermer',exact:true}).click();
 await page.evaluate(()=>{const original=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1){a[0]=9;return a}return original(a)}});
 for(const [a,b] of [[false,false],[true,false],[false,true],[true,true]]){
  await setEffects(a,b);await btn.click();await result.waitFor();
  assert.equal(await page.locator('#rpgPlayerSavePopup[open]').count(),0);
  assert.equal(Number(await result.locator('.cc-dice-total').textContent()),10+base+(a&&id!=='zephyr'?4:0));
  assert.equal(await result.locator('.cc-save-aura').count(),a||id==='zephyr'?1:0);
  assert.equal(await result.locator('.cc-save-bless').count(),b?1:0);
  if(b)assert.match(await result.locator('.cc-save-bless').textContent(),/Lancez un d4/);
  await dismiss();
 }
 const box=await btn.boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.waitForTimeout(600);await page.mouse.up();
 await page.locator('.cc-save-mode-menu').getByRole('button',{name:'Désavantage',exact:true}).click();
 await result.waitFor();assert.match(await result.locator('.cc-dice-detail').textContent(),/10 \/ 10/);await dismiss();
 await btn.click();await result.waitFor();assert.match(await page.locator('#ccDiceOverlay.open .cc-dice-status, .cc-save-static[open] p').first().textContent(),/Jet normal/);await dismiss();
 assert.deepEqual(await page.evaluate(()=>window.CompanionAPI.getState().resources),before);
 const reaction=page.locator('.cc-turn-reaction'),menu=page.locator('#turn-command-dropdown');
 await reaction.click();await menu.getByRole('button',{name:'Dépenser manuellement'}).click();assert.equal(await page.evaluate(()=>CompanionAPI.getState().turn.reaction),false);
 await reaction.click();await menu.getByRole('button',{name:'Restaurer la réaction'}).click();assert.equal(await page.evaluate(()=>CompanionAPI.getState().turn.reaction),true);
 await page.locator('.cc-turn-rest:visible').click();await menu.getByRole('button',{name:'Repos court',exact:true}).click();await menu.getByRole('button',{name:'Annuler'}).click();
 assert.deepEqual(await page.evaluate(()=>CompanionAPI.getState().resources),before);
 assert.equal(await page.locator('dialog[open]').count(),0);
 await page.setViewportSize({width:1180,height:760});
 assert.equal(await page.locator('.cc-turn-rest:visible').count(),1);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);
 console.log(id,engine.name(),'compact cockpit, JDS four configurations, hold, economy and rest cancel PASS');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
