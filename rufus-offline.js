/* Cache only Rufus's static shell. Character data stays in localStorage. */
const CACHE='rufus-shell-tactical-cockpit-v3-2-premium-assets-v1-final-polish-4-mdl-v1-feedback-v1-jds-v1-compact-1-socle02-r2';
const scope=new URL(self.registration.scope);
const home=new URL('index.html',scope).href;
const icons=['explosive','fire','lightning','poison'].map(name=>'assets/ammo/'+name+'.png');
icons.push(...['veille-songe','lame-psychique','hexen-blade','arbalete-legere-duergar','arc-standard']
  .map(name=>'assets/weapons/premium-v1/'+name+'.png'));

icons.push('assets/materials/v1.0.0/shadow-steel.webp','assets/icons/shared/v1.0.0/ui.edit.webp');
icons.push(...['strength','dexterity','constitution','intelligence','wisdom','charisma']
  .map(name=>'assets/icons/gold/v1.0.1/webp/characteristics/'+name+'.webp'));

self.addEventListener('install',event=>event.waitUntil((async()=>{
  const manifestUrl=new URL('assets/icons/shared/v1.0.0/rufus-manifest.json',scope).href;
  const manifest=await fetch(manifestUrl,{cache:'reload'});
  if(!manifest.ok)throw new Error('Rufus asset manifest unavailable');
  const catalog=await manifest.clone().json();
  icons.push(...Object.values(catalog.icons).map(e=>e.path));
  const index=await fetch(home,{cache:'reload'});
  if(!index.ok)throw new Error('Rufus shell unavailable');
  const html=await index.clone().text();
  const local=[...html.matchAll(/\b(?:src|href)="([^"<>]+)"/g)]
    .map(match=>new URL(match[1],scope))
    .filter(url=>url.href.startsWith(scope.href)&&/\.(js|css|png|webp|svg|webmanifest)$/.test(url.pathname));
  const iconNames=['Acide','Contondant','Feu','Force','Foudre','Froid','Necrotique','Perforant','Poison','Psychique','Radiant','Tonnerre','Tranchant'];
  const states=['Agrippe','Assourdi','Aveugle','A_terre','Charme','Effraye','Empoisonne','Entrave','Epuise','Etourdi','Incapacite','Inconscient','Invisible','Paralyse','Petrifie'];
  icons.push(...iconNames.map(name=>'assets/icons/damage/degats_'+name.toLowerCase()+'.png'),...states.map(name=>'assets/icons/conditions/'+name+'.png'));
  const cache=await caches.open(CACHE);
  await cache.addAll([...new Set([...local.map(url=>url.href),...icons.map(path=>new URL(path,scope).href)])]);
  await cache.put(manifestUrl,manifest);
  await cache.put(home,index);
})()));

self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith('rufus-shell-')&&key!==CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));

self.addEventListener('fetch',event=>{
  const {request}=event;
  const url=new URL(request.url);
  if(request.method!=='GET'||!url.href.startsWith(scope.href))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(request.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===new URL(home).pathname)){
      try{
        const response=await fetch(request);
        if(response.ok)return response;
      }catch{}
      return await cache.match(home)||Response.error();
    }
    // Keep serving versioned assets after an offline reload.
    const cached=await cache.match(request);
    return cached||fetch(request);
  })());
});
