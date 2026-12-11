/* Holophone 4.4.0 — Persona = application.
   Décommissionne l'ancien paradigme messagerie/import-sauvegarde/appel sans
   casser les journaux techniques utilisés par Gemini, la mémoire et le diagnostic. */
(() => {
  'use strict';

  const H=window.Holo440={version:'4.7.1',decommissioned:{inbox:true,thread:true,importExport:true,backup:true,restore:true,phoneCall:true,legacyMindUi:true}};
  const q=s=>document.querySelector(s);
  const qa=s=>[...document.querySelectorAll(s)];
  const userName=()=>{try{return String((typeof USER!=='undefined'&&USER&&USER.name)||'Utilisateur').trim()||'Utilisateur'}catch(_){return'Utilisateur'}};
  const personaName=()=>{try{const c=C();return String(characterName(c)||c.first||'Persona').trim()||'Persona'}catch(_){return'Persona'}};
  /* Le noyau historique dereference encore certains IDs pendant refreshSys().
     Tant que ce noyau n'est pas physiquement refactorise, on decommissionne
     ces entrees par masquage/inertage, jamais par suppression du DOM. */
  const softHide=id=>{const x=q(id);if(!x)return;x.classList.add('h440-decommissioned');x.setAttribute('aria-hidden','true');try{x.tabIndex=-1}catch(_){}};
  const removeDynamic=id=>{const x=q(id);if(x)try{x.remove()}catch(_){x.style.display='none'}};

  function injectCss(){
    if(q('#h440Style'))return;
    const s=document.createElement('style');s.id='h440Style';s.textContent=`
      #screenInbox,#screenThread,#screenTransfer,#screenSave{display:none!important;pointer-events:none!important}
      #homeCall,#homeMic{display:none!important}
      .h440-decommissioned{display:none!important}
      .h440-control-note{margin:8px 0 12px;padding:9px 11px;border-left:2px solid var(--teal);background:rgba(7,13,16,.42);color:var(--dim);font-size:12.5px;line-height:1.4}
    `;document.head.appendChild(s);
  }

  function personaGroup(){return q('[data-setgroup="character"] .setgroupbody')}
    function experienceGroup(){return q('[data-setgroup="conversations"]')}

  function paintSettingsLabels(){
    const exp=experienceGroup();if(exp){const b=exp.querySelector('.setgrouphead b'),i=exp.querySelector('.setgrouphead i');if(b)b.textContent='Expériences';if(i)i.textContent='interactions, Refuge et HoloDream'}
    const app=q('[data-setgroup="application"]');if(app){const i=app.querySelector('.setgrouphead i');if(i)i.textContent='apparence, sécurité et maintenance'}
    const hood=q('#goHood');if(hood){const b=hood.querySelector('.tt b'),i=hood.querySelector('.tt i');if(b)b.textContent='Panneau de contrôle';if(i)i.textContent='diagnostic, moteurs, journaux et stockage'}
    const me=q('#goMe .tt b');if(me)me.textContent=userName();
    const presence=q('#presenceMenuLabel');if(presence)presence.textContent='Présence de '+personaName();
    const id=q('#idState');if(id&&/relation/i.test(id.textContent||''))id.textContent='identité et emploi du temps';
  }

  function moveReboot(){
    const b=q('#goRebootPersona'),g=personaGroup();if(!b||!g)return;
    b.querySelector('.tt b').textContent='Reboot complet de la Persona';
    const sub=b.querySelector('.tt i');if(sub)sub.textContent='nouvelle naissance · Esprit et relation à zéro';
    const before=q('#goAvatars');g.insertBefore(b,before||null);
    b.onclick=()=>askConfirm('Reboot complet de '+personaName()+' ?',
      'Son Esprit acquis, sa relation avec '+userName()+', ses souvenirs vécus, sa mémoire épisodique, sa Présence, son Refuge et ses états émotionnels seront remis à zéro. Son identité, ses avatars, ses médias, sa voix, les API et tes réglages restent. Les anciens échanges restent uniquement dans le diagnostic.',
      'Continuer',()=>askConfirm('Confirmer une nouvelle naissance',
        personaName()+' se réveillera comme si cette vie venait de commencer et ne connaîtra plus sa relation avec '+userName()+'. Le prochain accès à la Persona déclenchera son Éveil.',
        'REBOOT',async()=>{
          const c=C();
          if(window.Holo400&&typeof Holo400.resetMindForReboot==='function')Holo400.resetMindForReboot(c);
          if(window.Holo420&&typeof Holo420.resetRelation==='function')Holo420.resetRelation(c,false);
          await saveContacts();
          if(window.Holo351&&typeof Holo351.fullReboot==='function')await Holo351.fullReboot();
        }));
  }

  function decommissionMenus(){
    ['#goTransfer','#goSave','#goDeep','#goMem','#goAff','#wcImp','#wcFile','#langImport','#langTemplate','#langFile'].forEach(softHide);
    ['#homeCall','#homeMic'].forEach(softHide);
    paintSettingsLabels();moveReboot();
  }

  function neutralizeLegacyRoutes(){
    try{if(typeof buildInbox==='function')window.buildInbox=function(){return null}}catch(_){ }
    try{window.openContact=function(){if(window.HolophoneScene&&HolophoneScene.enter)return HolophoneScene.enter();show(q('#screenHome'));buildHome()}}catch(_){ }
    const sb=q('#sysBack');if(sb)sb.onclick=()=>{show(q('#screenHome'));buildHome()};
    const oldBack=q('#back');if(oldBack)oldBack.onclick=()=>{if(window.HolophoneScene&&HolophoneScene.active)show(q('#screenScene'));else{show(q('#screenHome'));buildHome()}};
    /* 4.4 : la Scène n'appelle plus openConv(); le vieux rendu téléphone reste inerté uniquement pour compatibilité interne. */
  }

  function decommissionSnapshotsAndCalls(){
    try{if(window.HolophoneV2){HolophoneV2.cfg.autoBackup=false;HolophoneV2.cfg.handsFree=false;if(HolophoneV2.timers&&HolophoneV2.timers.backup){clearInterval(HolophoneV2.timers.backup);HolophoneV2.timers.backup=null}}}catch(_){ }
    ['#v2BackupState','#v2BackupNow','#v2BackupRestore','#v2CallTools','#callToolsV2'].forEach(removeDynamic);
  }

  function decommissionLegacyHarvest(){
    if(typeof harvest==='function'&&!harvest.__h440){window.harvest=async function(c,conv){
      if(window.Holo420&&typeof Holo420.scheduleEvaluation==='function'){Holo420.scheduleEvaluation(c,conv,120);return{ok:true,scheduled:true,engine:'4.4.0'}}
      if(typeof maybeMemory==='function'&&maybeMemory!==window.harvest)return maybeMemory(c,conv);
      return{ok:true,scheduled:false,engine:'4.4.0'};
    };window.harvest.__h440=true}
  }

  function mindStats(c){
    try{const m=window.Holo400&&Holo400.ensureMind?Holo400.ensureMind(c):c.mind400;if(!m)return{bio:0,lived:0,total:0,constellations:0};const a=Array.isArray(m.memories)?m.memories:[];return{bio:a.filter(x=>x&&x.source==='biographical').length,lived:a.filter(x=>x&&x.source==='lived').length,total:a.length,constellations:(m.constellations||[]).length}}catch(_){return{bio:0,lived:0,total:0,constellations:0}}
  }
  function episodeCount(c){try{return window.HolophoneV2&&typeof HolophoneV2.episodes==='function'?HolophoneV2.episodes(c).length:(Array.isArray(c&&c.episodes)?c.episodes.length:0)}catch(_){return Array.isArray(c&&c.episodes)?c.episodes.length:0}}
  function rel(c){try{return window.Holo420&&Holo420.ensureRelation?Holo420.ensureRelation(c):c.relation420}catch(_){return c&&c.relation420||null}}
  function relLabel(x){return x&&x.label?String(x.label).replace(/(^|\s)\S/g,m=>m.toUpperCase()):'Inconnu'}

  function controlDetails(title,obj){
    if(typeof hoodDetails==='function')return hoodDetails(title,obj);
    const d=document.createElement('details'),s=document.createElement('summary'),p=document.createElement('pre');d.className='hooddet';p.className='hoodpre';s.textContent=title;p.textContent=JSON.stringify(obj,null,2);d.append(s,p);return d;
  }

  async function buildControlPanel(){
    const B=q('#hoodSummary'),R=q('#hoodRaw');if(!B||!R)return;
    B.innerHTML='<div class="note">Lecture des moteurs…</div>';R.innerHTML='';
    try{
      const d=await makeDiagnostic(),c=ensurePartner(),inv=d.storage.indexedDB,m=mindStats(c),r=rel(c);
      const msgs=CONVS.reduce((a,v)=>a+(v.msgs||[]).length,0),ai=CONVS.reduce((a,v)=>a+(v.ai||[]).length,0),eps=episodeCount(c);
      const vl=d.voiceLive||{},bi=d.betterInteractions460||{},dm=bi.deferredMusic||{},sm=bi.sceneMedia||{},ol=d.originLifecycle||{},oc=Array.isArray(ol.contacts)?(ol.contacts[0]||{}):{};
      B.innerHTML='';const note=document.createElement('div');note.className='h440-control-note';note.textContent='Les échanges ne sont plus une interface utilisateur. Les sessions techniques, le Live Voice, les intentions différées et leurs ponts Gemini restent auditables ici.';B.appendChild(note);
      const g=document.createElement('div');g.className='hoodgrid';[
        ['Journaux IA',CONVS.length,msgs+' entrées · '+ai+' tours IA'],
        ['Live Voice',Number(vl.totalSessions)||0,(Number(vl.pendingBridges)||0)+' pont(s) Gemini en attente · '+(Number(vl.closedBridges)||0)+' clos/normalisé(s) · '+(Number(vl.pendingContacts)||0)+' reprise(s) locale(s)'],
        ['Better Interactions',Number(dm.pending)||0,'intention(s) musique · '+(Number(sm.unseen)||0)+' média(s) Scène non vu(s)'],
        ['Origine & Éveil',oc.phase||'—',(oc.presenceFrozen?'Présence gelée':'Présence active')+' · '+Object.values(oc.intents||{}).filter(x=>x&&x.satisfied).length+'/4 intentions'],
        ['Esprit',m.total,m.bio+' biographiques · '+m.lived+' vécus · '+m.constellations+' constellation(s)'],
        ['Mémoire épisodique',eps,'épisodes sourcés'],
        ['Relation',r?Math.round(r.bond||0):0,(r?relLabel(r):'Inconnu')+' · qualification émergente'],
        ['Médias',inv.count,bytesFmt(inv.bytes)+' · '+inv.orphans.length+' orphelin(s)'],
        ['Moteur IA',API&&API.model?API.model:'—',(API&&API.prov)||'—']
      ].forEach(x=>{const a=document.createElement('div');a.className='hoodcard';const b=document.createElement('b');b.textContent=x[0];const st=document.createElement('strong');st.textContent=x[1];const i=document.createElement('i');i.textContent=x[2];a.append(b,st,i);g.appendChild(a)});B.appendChild(g);
      R.append(controlDetails('Moteurs & réglages (secrets masqués)',d.engine),controlDetails('Live Voice ElevenAgents & pont Gemini',d.voiceLive||{}),controlDetails('Better Interactions 4.7.1',d.betterInteractions460||{}),controlDetails('Origine · Torpeur · Éveil',d.originLifecycle||{}),controlDetails('Persona & Esprit',d.memoryConstellations||d.contacts),controlDetails('Relation émergente',d.relationship420||{}),controlDetails('Journaux techniques & historique IA',d.conversations),controlDetails('Mémoire épisodique',d.v2&&d.v2.longMemory||{}),controlDetails('Stockage local',d.storage));
      const hs=q('#hoodState');if(hs)hs.textContent=CONVS.length+' journal(aux) · '+(Number(vl.totalSessions)||0)+' voix · '+(Number(dm.pending)||0)+' différée(s) · '+inv.count+' médias';
    }catch(e){B.innerHTML='';try{flash(q('#hoodMsg'),'Diagnostic impossible — '+e.message,'var(--magenta)',30000)}catch(_){}}
  }

  function installControlPanel(){
    window.buildHood=buildControlPanel;
    const go=q('#goHood');if(go)go.onclick=()=>{show(q('#screenHood'));buildControlPanel()};
    const rf=q('#hoodRefresh');if(rf)rf.onclick=()=>buildControlPanel();
    const title=q('#screenHood .title');if(title){title.childNodes.forEach(n=>{if(n.nodeType===3&&String(n.textContent).trim()==='Sous le capot')n.textContent='Panneau de contrôle'});const sm=title.querySelector('small');if(sm)sm.textContent='moteurs · diagnostic · journaux'}
  }

  function wrapRefresh(){
    if(typeof refreshSys==='function'&&!refreshSys.__h440){const base=refreshSys;window.refreshSys=function(){const x=base.apply(this,arguments);paintSettingsLabels();moveReboot();decommissionMenus();return x};window.refreshSys.__h440=true}
  }

  function installDiagnostic(){
    if(typeof makeDiagnostic!=='function'||makeDiagnostic.__h440)return;const base=makeDiagnostic;window.makeDiagnostic=async function(){const d=await base.apply(this,arguments);d.architecture440={version:'4.7.1',principle:'persona-is-the-application',userDisplayName:userName(),personaDisplayName:personaName(),decommissioned:{conversationInbox:true,phoneThread:true,threadJournal:true,contactImportExport:true,fullBackupRestore:true,automaticSnapshots:true,phoneCall:true,legacyMemoryEditors:true},logs:{keptInDiagnostic:true,restorable:false},storage:{conversationStore:'internal-log-and-gemini-session-only'},liveVoice:{provider:'ElevenAgents',sceneIntegrated:true,legacyPhoneCall:false},betterInteractions:{deferredMusic:true,sceneMediaCards:true,musicListenActivity:true,refuge460:false}};return d};window.makeDiagnostic.__h440=true;
  }

  function init(){
    injectCss();neutralizeLegacyRoutes();decommissionMenus();decommissionSnapshotsAndCalls();decommissionLegacyHarvest();wrapRefresh();installControlPanel();installDiagnostic();
    /* Le rendu V2 peut arriver après ce module : deuxième passe légère. */
    setTimeout(()=>{decommissionMenus();decommissionSnapshotsAndCalls();paintSettingsLabels();moveReboot()},700);
    setTimeout(()=>{decommissionSnapshotsAndCalls()},2500);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
