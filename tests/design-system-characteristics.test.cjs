const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f));
const version='design-system/characteristics/v1.0.0';
const assets='assets/icons/gold/v1.0.1/webp/characteristics/';
test('DS-CAR pinned assets and CSS, all six local WebP cached',()=>{
  const source=JSON.parse(read(version+'/source.json'));
  assert.equal(source.goldVersion,'1.0.1');
  const files=['strength','dexterity','constitution','intelligence','wisdom','charisma'];
  const sw=read('rufus-offline.js').toString();
  for(const name of files){
    const file=read(assets+name+'.webp');
    assert.equal(file.subarray(8,12).toString(),'WEBP');
    assert.equal(crypto.createHash('sha256').update(file).digest('hex'),source.sha256[name+'.webp']);
    assert.ok(sw.includes("'"+name+"'"));
  }
  const css=version+'/characteristics.css';
  assert.equal(crypto.createHash('sha256').update(read(css)).digest('hex'),source.sha256[css]);
  assert.ok(read('index.html').toString().includes(css));
  assert.ok(sw.includes(assets));
});
