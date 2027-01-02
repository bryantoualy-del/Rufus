import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';

const root=process.cwd();
const out=resolve(process.env.MDL_CAPTURES || 'mdl-captures');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
  try {
    const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
    assert(path.startsWith(root+'/'));
    res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');
    res.end(await readFile(path));
  } catch {res.writeHead(404).end();}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+server.address().port;
const engine=process.env.E2E_BROWSER==='webkit'?webkit:chromium;
let browser;
try {
  browser=await engine.launch();
  const report=[];
  for(const height of [820,760]) {
    const ctx=await browser.newContext({viewport:{width:1180,height},hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
    try {
      await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
      const page=await ctx.newPage();
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(base+'/',{waitUntil:'load'});
      await page.locator('#cc-turnbar-standard[data-compact]').waitFor();
      await page.locator('.top>.vitals .cc-turn-effects').waitFor();
      await page.evaluate(()=>document.fonts.ready);
      const getGeometry=()=>page.evaluate(()=>({
        width:document.documentElement.scrollWidth,
        height:document.documentElement.scrollHeight,
        controls:[...document.querySelectorAll('button,input,select,textarea')].filter(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0).map(e=>{
          const r=e.getBoundingClientRect(),s=getComputedStyle(e);
          return [e.id,e.textContent.trim().slice(0,120),...['x','y','width','height'].map(k=>Math.round(r[k]*100)/100),s.color,s.backgroundColor,s.borderColor,e.disabled];
        })
      }));
      const image=await page.evaluate(async()=>{
        const bg=getComputedStyle(document.body).backgroundImage;
        const url=bg.match(/url\("([^"]+)"\)/)?.[1];
        if(!url)return null;
        const image=new Image();image.src=url;await image.decode();
        return {url,width:image.naturalWidth,height:image.naturalHeight};
      });
      assert(image?.url.includes('/assets/materials/v1.0.0/'),'approved local background loaded');
      assert.equal(image.width,1254);assert.equal(image.height,1254);
      const active=await getGeometry();
      await page.screenshot({path:resolve(out,`after-${height}.png`),animations:'disabled'});
      await page.evaluate(()=>{const link=document.querySelector('link[href^="companion-material-v1.css"]');link.disabled=true;});
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const baseline=await getGeometry();
      await page.screenshot({path:resolve(out,`before-${height}.png`),animations:'disabled'});
      assert.deepEqual(active,baseline,'background must not change geometry, control styles or availability');
      report.push({height,image,controls:active.controls.length,scrollWidth:active.width,scrollHeight:active.height,errors,geometryIdentical:true});
      assert.deepEqual(errors,[],'no application exceptions');
    } finally {await ctx.close();}
  }
  await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));
  console.log('MDL preview PASS',JSON.stringify(report));
} finally {await browser?.close();server.close();}
