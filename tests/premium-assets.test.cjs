const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f));
test('50 source-pinned local icon assets incl. complete 27 Gold icons',()=>{
 const manifest=JSON.parse(read('assets/icons/shared/v1.0.0/rufus-manifest.json'));
 const entries=Object.entries(manifest.icons);
 assert.equal(entries.length,50);
 assert.equal(entries.filter(([,a])=>a.path.includes('/gold/v1.0.1/')).length,27);
 for(const [key,a] of entries){
  assert.equal(crypto.createHash('sha256').update(read(a.path)).digest('hex'),a.sha256,key);
 }
 const window={};vm.runInNewContext(read('rufus-assets.js').toString(),{window});
 assert.equal(Object.keys(window.RufusAssets.icons).length,50);
 for(const [key,a] of entries){assert.equal(window.RufusAssets.icons[key],a.path);assert.match(window.RufusAssets.html(key),/alt=""/);}
 assert.equal(window.RufusAssets.html('unknown'),'');
 assert.match(read('rufus-offline.js').toString(),/Object.values\(catalog.icons\)/);
});
test('Zero Emoji: no pictographic Unicode in root application HTML CSS JS',()=>{
 for(const f of fs.readdirSync(root).filter(f=>/\.(html|css|js)$/.test(f))){
  assert.doesNotMatch(read(f).toString(),/\p{Extended_Pictographic}|\p{Emoji_Presentation}/u,f);
 }
});
