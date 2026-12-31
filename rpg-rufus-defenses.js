/* The native reaction ledger owns the cost; Encounter owns final damage. */
(()=>{'use strict';const engine=window.RPGReactions;if(!engine)return;
 const result=()=>({success:true,consumed:true,damageMultiplier:.5});
 engine.register({id:'uncanny-dodge',kind:'uncanny-dodge',label:'ACCEPTER · dégâts divisés par deux',matches:q=>q.kind==='uncanny-dodge',available:()=>engine.available(),execute:q=>{engine.setAvailable(false);window.CompanionResultFocus?.showEffect?.({eventId:'reaction:'+q.reactionId,title:'Esquive instinctive',kind:'reaction',label:'DÉGÂTS DE L’ATTAQUE',value:'−50 %',detail:'Réaction consommée · Encounter applique les dégâts finaux.'});return result()},recover:()=>result()});
})();
