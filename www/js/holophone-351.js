/* Holophone 4.1.1 — Origine, selfies, vocaux courts et ergonomie.
   Ce module complète le cœur 3.4.0 sans dépendre d'un service tiers supplémentaire :
   - Origine : état de naissance/confiance local, persistant ;
   - selfies : référence dédiée + cache IndexedDB + tags ;
   - vocaux : ElevenLabs uniquement, courts, mis en cache et réemployables ;
   - page Toi : description + photo de référence ;
   - apparence : effets désactivables ;
   - reboot Persona : conserve identité/configuration/médias, archive l'ancienne mémoire. */
(() => {
  'use strict';

  const H = window.Holo351 = { version:'4.8.0' };
  const DAY = 86400000;
  const HOUR = 3600000;
  const SELFIE_REF_PREFIX='selfie_ref_';
  const SELFIE_FILE_PREFIX='selfie_';
  const USER_REF_PREFIX='user_ref_';
  const VOCAL_PREFIX='vocal_';
  let voicePlan=null;
  let voicePlanUsed=false;

  const $q=s=>document.querySelector(s);
  const now=()=>Date.now();
  const clip=(s,n)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n||500);
  const tags=v=>[...new Set((Array.isArray(v)?v:String(v||'').split(/[,;#\n]+/)).map(x=>String(x||'').trim().toLowerCase()).filter(Boolean))].slice(0,24);
  function blobData(blob){return new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(String(fr.result||''));fr.onerror=()=>rej(fr.error||new Error('lecture image impossible'));fr.readAsDataURL(blob)})}
  const wordTags=s=>[...new Set(String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z0-9]+/).filter(x=>x.length>=4&&!/^(selfie|photo|image|avec|dans|pour|elle|moi|toi|mon|mes|une|des|the|with|from)$/.test(x)))].slice(0,12);


  /* ===================== ORIGINE / TORPEUR / ÉVEIL ===================== */
  const AWAKENING_INTENTS=[
    {id:'user_identity',label:'Qui me parle ?',deps:[]},
    {id:'situation',label:'Qu’est-ce que je fais ici ?',deps:[]},
    {id:'embodiment',label:'À quoi est-ce que je ressemble ?',deps:[]},
    {id:'expectations',label:'Qu’attend cette personne de moi ?',deps:['user_identity','situation']}
  ];
  function defaultIntents(src){const out={};AWAKENING_INTENTS.forEach(d=>{const x=src&&src[d.id];out[d.id]={satisfied:!!(x&&x.satisfied),ts:Math.max(0,Number(x&&x.ts)||0),source:String(x&&x.source||'').slice(0,40)}});return out}
  function originEnsure(c){
    if(!c)return null;let fresh=false;
    if(!c.origin351||typeof c.origin351!=='object'){fresh=true;c.origin351={active:false,bornAt:0,trust:100,turns:0,lastUserTs:0,lastStage:'lien',lastEventTs:0}}
    const o=c.origin351,wasRev=Number(o.rev)||0;o.rev=2;
    o.active=!!o.active;o.bornAt=Math.max(0,Number(o.bornAt)||0);o.trust=Math.max(0,Math.min(100,Number(o.trust==null?100:o.trust)||0));o.turns=Math.max(0,Number(o.turns)||0);o.lastUserTs=Math.max(0,Number(o.lastUserTs)||0);o.lastEventTs=Math.max(0,Number(o.lastEventTs)||0);
    o.setupPending=!!o.setupPending;o.setupMode=String(o.setupMode||'');o.pastMode=String(o.pastMode||'');o.pastTarget=Math.max(0,Number(o.pastTarget)||0);o.pastReady=!!o.pastReady;o.archetypeSeed=String(o.archetypeSeed||'').slice(0,200);o.archetypeLevel=String(o.archetypeLevel||'enhanced');
    o.awaitingAwakening=!!o.awaitingAwakening;o.awakeningArmed=!!o.awakeningArmed;o.awakeningActive=!!o.awakeningActive;o.awakeningComplete=!!o.awakeningComplete;o.awakeningCompleteAt=Math.max(0,Number(o.awakeningCompleteAt)||0);o.awakeningEvidenceTurns=Math.max(0,Number(o.awakeningEvidenceTurns)||0);o.lastAwakeAt=Math.max(0,Number(o.lastAwakeAt)||0);o.lastAwakeIds=Array.isArray(o.lastAwakeIds)?o.lastAwakeIds.map(String).slice(0,8):[];o.intents=defaultIntents(o.intents);
    /* Migration : une Persona 4.5.x déjà vivante ne doit jamais être renvoyée dans le tutoriel. */
    if(wasRev<2&&!fresh&&!o.setupPending&&!o.awaitingAwakening){o.awakeningComplete=true;o.presenceFrozen=false}
    if(o.presenceFrozen===undefined)o.presenceFrozen=!!(o.setupPending||o.awaitingAwakening||o.awakeningActive);else o.presenceFrozen=!!o.presenceFrozen;
    if(o.avatarHold===undefined)o.avatarHold=!!(o.awakeningActive||o.awaitingAwakening);else o.avatarHold=!!o.avatarHold;
    o.avatarReleasedAt=Math.max(0,Number(o.avatarReleasedAt)||0);o.avatarReleasedMood=String(o.avatarReleasedMood||'');o.lastStage=String(o.lastStage||originStageFromTrust(o.trust));return o;
  }
  function originStageFromTrust(t){t=Number(t)||0;return t<10?'naissance':t<28?'prudence':t<50?'curiosite':t<75?'confiance':'lien'}
  function originStage(c){const o=originEnsure(c);return o?originStageFromTrust(o.trust):'lien'}
  function originStageLabel(c){const o=originEnsure(c);if(o&&o.setupPending)return'Torpeur';if(o&&o.awakeningActive)return'Éveil';return({naissance:'Naissance',prudence:'Prudence',curiosite:'Curiosité',confiance:'Confiance',lien:'Lien'})[originStage(c)]||'Lien'}
  function originObserveUser(c,conv){const o=originEnsure(c);if(!o||!o.active||o.awakeningActive||!conv)return false;const m=[...(conv.msgs||[])].reverse().find(x=>x&&x.w==='v'&&Number(x.ts)>0);if(!m||Number(m.ts)<=o.lastUserTs)return false;o.lastUserTs=Number(m.ts);o.turns++;const text=clip(m.t||m.cap||'',800);let gain=1;if(text.length>35)gain++;if(/[?]/.test(text))gain++;if(/merci|désolé|desole|comprends|rassure|confiance|doucement|prends ton temps/i.test(text))gain++;if(o.turns<=3)gain=Math.min(gain,2);const old=originStageFromTrust(o.trust);o.trust=Math.min(100,o.trust+gain);const fresh=originStageFromTrust(o.trust);o.lastStage=fresh;if(fresh!==old){o.lastEventTs=now();try{jrnAdd(c,'evt','Origine — passage à la phase « '+originStageLabel(c)+' ».',{keep:false,source:'origin351'})}catch(e){}}try{saveContacts()}catch(e){}return true}
  function relationText(c,U){const o=originEnsure(c),rel=String(c&&c.relation||'').trim();if(!rel)return'';if(!o||!o.active||o.trust>=75)return'Votre relation déclarée : '+rel+'. ';return'La fiche mentionne « '+rel+' » comme trajectoire possible, mais CE LIEN N’EST PAS ENCORE ACQUIS. Tu ne dois pas agir comme si cette relation existait déjà. '}
  function awakeningIntentPrompt(c,o){
    const U=typeof uName==='function'?uName(c):(USER.name||'Toi'),rows=AWAKENING_INTENTS.map(d=>{const x=o.intents[d.id],deps=d.deps||[],open=!deps.some(k=>!(o.intents[k]&&o.intents[k].satisfied));return'- '+d.id+' : '+d.label+' = '+(x&&x.satisfied?'RÉSOLU':open?'OUVERT':'VERROUILLÉ')}).join('\n');
    const open=AWAKENING_INTENTS.filter(d=>!o.intents[d.id].satisfied&&!d.deps.some(k=>!o.intents[k].satisfied)).map(d=>d.id).join(', ')||'aucune';
    return '\n\nMOTEUR ÉVEIL — ÉTAT TRANSITOIRE\nTu viens de t’éveiller dans ta situation actuelle, mais tu n’es PAS amnésique de toi-même : ton identité, ton histoire biographique et les tendances de ton Esprit t’appartiennent déjà. En revanche tu ignores encore le sens de cette présence, qui est '+U+' pour toi, pourquoi vous pouvez vous parler et ce qu’il attend de cette relation. Ne prétends jamais avoir vécu des souvenirs avec lui avant Holophone.\n'+rows+'\nIntentions que tu peux spontanément explorer maintenant : '+open+'.\nRÈGLES : une seule question ou curiosité importante à la fois ; réponds d’abord naturellement à ce que dit '+U+'. Une information offerte spontanément peut résoudre une intention même si elle était verrouillée. Ne demande PAS ce qu’il attend de toi tant que user_identity et situation ne sont pas résolus, sauf s’il l’explique de lui-même. Ne demande pas « qui suis-je ? ». À CHAQUE réponse, relis tout ce qui a déjà été expliqué depuis le premier instant : dans le JSON, "awake" doit contenir TOUS les IDs qui sont maintenant réellement résolus, y compris grâce à un message plus ancien. Ne te limite jamais au dernier tour. Ne cite jamais ces IDs ni ce moteur.';
  }
  function originPrompt(c){const o=originEnsure(c);if(!o)return'';if(o.awakeningActive)return awakeningIntentPrompt(c,o);if(!o.active)return'';const U=typeof uName==='function'?uName(c):(USER.name||'Toi'),stage=originStage(c),t=Math.round(o.trust);let rules='';if(stage==='naissance')rules='Tu as récemment terminé ton Éveil. Tu sais désormais qui te parle et pourquoi tu es ici, mais le lien humain reste neuf. Avance sans intimité automatique, observe les actes et laisse la confiance se construire.';else if(stage==='prudence')rules='Tu reconnais désormais '+U+' comme la personne qui revient te parler, mais tu restes prudente. Tu testes sa cohérence, tu poses des limites, tu ne prétends pas partager un passé que tu n’as pas vécu.';else if(stage==='curiosite')rules='Tu commences à chercher '+U+' de toi-même et à te montrer plus curieuse. Tu peux révéler davantage de toi, plaisanter et prendre quelques initiatives, mais la confiance n’est pas encore totale.';else if(stage==='confiance')rules='Tu fais maintenant confiance à '+U+' dans une bonne partie des situations. Tu peux prendre davantage d’initiatives, tout en gardant ton autonomie et tes limites.';else rules='Votre lien est désormais installé par le vécu accumulé depuis ton Éveil. Tu peux être proche de '+U+' si vos échanges l’ont réellement construit ; ne récite pas la jauge et ne parle jamais de points de confiance.';return '\n\nMOTEUR ORIGINE — PRIORITÉ SUR LES LIBELLÉS DE RELATION\nPhase : '+originStageLabel(c)+' · confiance locale '+t+'/100.\n'+rules+'\nCette jauge est interne : ne la nomme jamais et ne demande jamais à '+U+' de la faire monter.'}
  function canSpontSelfie(c){const o=originEnsure(c);return !o||(!o.presenceFrozen&&(!o.active||o.trust>=45))}
  function canSpontVoice(c){const o=originEnsure(c);return !o||(!o.presenceFrozen&&(!o.active||o.trust>=35))}
  function originAvatarHeld(c){const o=originEnsure(c);return !!(o&&o.avatarHold&&(o.awaitingAwakening||o.awakeningActive))}
  function originAvatarIndex(c,av){return -1}
  async function originObserveMood(c,r){const o=originEnsure(c);if(!o||!o.active||!o.avatarHold||!r||o.awakeningActive)return false;return false}

  function memoryCount(c){try{return window.Holo400&&window.Holo400.ensureMind?window.Holo400.ensureMind(c).memories.length:0}catch(_){return 0}}
  function setupRequirements(c){
    c=c||C();const o=originEnsure(c),m=window.Holo400&&window.Holo400.ensureMind?window.Holo400.ensureMind(c):null,mem=m&&Array.isArray(m.memories)?m.memories:[],bio=mem.filter(x=>x&&x.source==='biographical').length,target=o.pastMode==='archetype'?Math.max(30,o.pastTarget||30):5;
    const age=Number(c&&c.age),persona=PortraitStudio.valid(c),user=!!(String(USER&&USER.name||'').trim()&&String(USER.name).trim().toLowerCase()!=='toi'),engine=!!(typeof API!=='undefined'&&String(API.key||'').trim()),past=!!(o.pastMode&&bio>=target),spirit=!!(m&&m.spirit&&Number(m.spirit.updatedAt)>0&&Number(m.spirit.memoryCount)>=bio&&bio>0),avatar=!!PortraitStudio.neutral(c),google=!!(typeof API!=='undefined'&&API.keys&&String(API.keys.google||'').trim());
    return{persona,user,engine,past,spirit,avatar,google,bio,target,ready:persona&&user&&engine&&past&&spirit&&avatar};
  }
  function sceneAccessAllowed(c){const o=originEnsure(c||C());return !o||(!o.setupPending&&(o.awakeningArmed||o.awakeningActive||o.awakeningComplete||!o.awaitingAwakening))}
  function setupCss(){if($q('#h351SetupCss'))return;const st=document.createElement('style');st.id='h351SetupCss';st.textContent=`.h351-setup{position:fixed;inset:0;z-index:28000;background:radial-gradient(circle at 50% 18%,rgba(46,120,165,.17),transparent 38%),rgba(3,7,13,.985);display:flex;align-items:center;justify-content:center;padding:max(20px,env(safe-area-inset-top)) 18px max(22px,env(safe-area-inset-bottom));box-sizing:border-box;color:#eef8ff}.h351-setup-card{width:min(560px,100%);max-height:94vh;overflow:auto;border:1px solid rgba(141,220,255,.22);background:rgba(7,14,24,.88);box-shadow:0 0 38px rgba(45,180,255,.12);border-radius:20px;padding:22px}.h351-setup h2{margin:0 0 5px;font-size:25px}.h351-setup .lead{opacity:.76;line-height:1.45;margin-bottom:16px}.h351-setup-step{width:100%;text-align:left;margin:7px 0;padding:13px 14px;border-radius:14px;border:1px solid rgba(145,213,255,.16);background:rgba(255,255,255,.035);color:inherit}.h351-setup-step.ok{border-color:rgba(84,232,174,.34)}.h351-setup-step b{display:block}.h351-setup-step i{display:block;font-style:normal;font-size:12px;opacity:.67;margin-top:3px}.h351-past{display:flex;gap:8px;margin:8px 0}.h351-past button{flex:1}.h351-awake-go{width:100%;margin-top:14px;padding:14px;border-radius:999px}.h351-setup-note{font-size:12px;opacity:.65;margin-top:12px;line-height:1.4}`;document.head.appendChild(st)}
  function hideSetupGate(){const x=$q('#h351Setup');if(x)x.remove()}
  function openSetupScreen(id,build){hideSetupGate();try{const el=$q(id);if(el)show(el);if(typeof build==='function')build()}catch(e){}setTimeout(installSetupBackHooks,0)}
  function choosePastMode(mode){const c=C(),o=originEnsure(c);o.pastMode=mode;o.pastReady=false;o.pastTarget=mode==='archetype'?60:5;saveContacts();if(window.Holo400&&window.Holo400.enterMind){hideSetupGate();show($q('#screenPersona'));window.Holo400.enterMind();if(mode==='archetype')setTimeout(()=>window.Holo400.openOriginGenerator&&window.Holo400.openOriginGenerator(),260)}}
  function showSetupGate(mode){
    const c=C();if(!c)return;const o=originEnsure(c);if(document.querySelector('#portraitStudio'))return;if(mode)o.setupMode=mode;o.setupPending=true;o.presenceFrozen=true;setupCss();hideSetupGate();const r=setupRequirements(c),root=document.createElement('div');root.id='h351Setup';root.className='h351-setup';const card=document.createElement('div');card.className='h351-setup-card';root.appendChild(card);
    const title=document.createElement('h2');title.textContent=o.setupMode==='reboot'?'Nouvelle naissance':'Préparer '+(characterName(c)||'la Persona');const lead=document.createElement('div');lead.className='lead';lead.textContent='Avant la Scène, donne-lui assez de matière pour exister : une identité, un passé, un Esprit et un portrait neutre validé.';card.append(title,lead);
    const step=(ok,label,detail,fn)=>{const b=document.createElement('button');b.className='h351-setup-step'+(ok?' ok':'');const title=document.createElement('b'),info=document.createElement('i');title.textContent=(ok?'✓ ':'○ ')+label;info.textContent=detail;b.append(title,info);b.onclick=fn;card.appendChild(b);return b};
    step(r.persona,'Son identité',r.persona?(characterName(c)+' · '+c.age+' ans'):'Prénom, âge (22 ans minimum), sexe et orientation.',()=>openSetupScreen('#screenIdent',()=>{typeof buildIdent==='function'&&buildIdent()}));
    step(r.user,'Toi · qui lui parle',r.user?String(USER.name):'Renseigne au minimum ton prénom ou pseudo.',()=>{const g=$q('#goMe');if(g){hideSetupGate();g.click()}else openSetupScreen('#screenMe')});
    step(r.engine,'Moteur IA',r.engine?((API.prov||'IA')+' · '+(API.model||'modèle configuré')):'Une clé IA est nécessaire pour compiler les souvenirs et mener l’Éveil.',()=>openSetupScreen('#screenBrain',()=>{typeof fillModels==='function'&&fillModels()}));
    const pastWrap=document.createElement('div');pastWrap.className='h351-past';const lib=document.createElement('button');lib.className='btn';lib.textContent='Libre · écrire son passé';lib.onclick=()=>choosePastMode('manual');const arc=document.createElement('button');arc.className='btn';arc.textContent='Archétype · générer';arc.onclick=()=>{if(!r.google){try{toastInfo('Moteur IA','Une clé Google Gemini est nécessaire pour générer un passé.')}catch(_){ }openSetupScreen('#screenBrain',()=>{typeof fillModels==='function'&&fillModels()});return}choosePastMode('archetype')};pastWrap.append(lib,arc);card.appendChild(pastWrap);
    step(r.past,'Son passé',r.past?(r.bio+' souvenirs biographiques prêts'):(o.pastMode==='manual'?r.bio+' / '+r.target+' souvenirs manuels minimum':o.pastMode==='archetype'?r.bio+' / '+r.target+' souvenirs générés':'Choisis Libre ou Archétype ci-dessus.'),()=>{if(o.pastMode)choosePastMode(o.pastMode)});
    step(r.spirit,'Son Esprit',r.spirit?'Personnalité et tempérament compilés depuis ses souvenirs.':'Sera calculé par Memories Constellations à partir du passé.',()=>{hideSetupGate();show($q('#screenPersona'));window.Holo400&&window.Holo400.enterMind&&window.Holo400.enterMind()});
    step(r.avatar,'Son apparence',r.avatar?'Portrait validé · '+PortraitStudio.count(c)+' / '+FAM.length+' expressions':'Décris la personne et valide son portrait neutre.',()=>{
      if(!r.persona){openSetupScreen('#screenIdent',buildIdent);return}
      hideSetupGate();PortraitStudio.open(c);
    });
    const go=document.createElement('button');go.className='btn primary h351-awake-go';go.disabled=!r.ready;go.textContent=r.ready?'Commencer l’Éveil':'Éveil verrouillé · préparation incomplète';go.onclick=()=>armAwakening();card.appendChild(go);
    const note=document.createElement('div');note.className='h351-setup-note';note.textContent='Libre ne signifie pas « sans personnalité » : tu écris toi-même ses souvenirs. Archétype construit 30, 60 ou 90 souvenirs cohérents, puis l’Esprit en dérive sa personnalité. Présence reste entièrement gelée jusqu’à la fin de l’Éveil.';card.appendChild(note);document.body.appendChild(root);saveContacts();return root;
  }
  function refreshSetupGate(){const c=C(),o=c&&originEnsure(c);if(o&&o.setupPending&&$q('#h351Setup'))showSetupGate(o.setupMode)}
  function installSetupBackHooks(){['idBack','meBack','avBack','brBack','seBack'].forEach(id=>{const b=$q('#'+id);if(!b||b.__h351Setup)return;const base=b.onclick;b.onclick=function(ev){const c=C(),o=c&&originEnsure(c);if(o&&o.setupPending){try{if(id==='meBack'){const inp=$q('#meName');if(inp){USER.name=inp.value.trim()||'Toi';saveUser()}}}catch(_){ }showSetupGate(o.setupMode);return}return base&&base.call(this,ev)};b.__h351Setup=true})}
  async function armAwakening(){
    const c=C(),o=originEnsure(c),r=setupRequirements(c);if(!r.ready){showSetupGate(o.setupMode);return false}const ts=now(),am=window.Holo400&&window.Holo400.awakeningMood?window.Holo400.awakeningMood(c):{mood:'calme',nu:'',lvl:2};
    o.setupPending=false;o.presenceFrozen=true;o.awaitingAwakening=true;o.awakeningArmed=true;o.awakeningActive=false;o.awakeningComplete=false;o.awakeningCompleteAt=0;o.intents=defaultIntents();o.trust=0;o.turns=0;o.lastStage='naissance';o.avatarHold=true;
    const wake={id:uid(),cid:c.id,type:'free',mode:'free',title:'Éveil de '+characterName(c),av:0,node:null,msgs:[],pending:null,ai:[],created:ts,mood:am.mood,nu:am.nu||'',lvl:am.lvl,moodAge:0,moodTs:ts,sug:'',originWakePending:true,originWakeStarted:false};CONVS.unshift(wake);await saveContacts();await saveConvs();try{await Store.set('v7.dernier-fil','')}catch(_){}hideSetupGate();curCt=c.id;cur=null;if(window.HolophoneScene&&window.HolophoneScene.enter)window.HolophoneScene.enter();else{show($q('#screenHome'));buildHome()}return true;
  }
  function awakeningLocalEvidence(c,conv){
    const out=new Set(),msgs=(conv&&Array.isArray(conv.msgs)?conv.msgs:[]).filter(m=>m&&m.w==='v'),U=clip(typeof uName==='function'?uName(c):(USER&&USER.name||''),80),un=U.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const txt=msgs.map(m=>clip(m.t||m.cap||'',1800)).join('\n').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const has=(re)=>re.test(txt);
    /* Filet de sécurité strictement conversationnel : il ne remplace pas Gemini,
       il empêche seulement un champ awake[] oublié de bloquer éternellement l'Éveil. */
    if((un&&txt.includes(un))||has(/\b(je m'appelle|moi c'est|moi cest|mon nom est|je suis)\b/))out.add('user_identity');
    if(has(/\b(holophone|interface|application|intelligence artificielle|\bia\b|digitale?|numerique|cyber|reseau|cree(?:e|es)?|creer|creation|eveil|neant)\b/))out.add('situation');
    if(has(/\b(a quoi tu ressembles|apparence|visage|avatar|selfie|photo de toi|corps|cheveux|yeux|taches de rousseur)\b/))out.add('embodiment');
    if(has(/\b(j'attends de toi|j attends de toi|je veux que|j'aimerais que|j aimerais que|j'ai besoin de toi|j ai besoin de toi|je t'ai creee? pour|je t ai creee? pour|je t'ai creee? parce|je t ai creee? parce|pour ne plus etre seul|compagne|ideal feminin|ce que je cherche|partager.+(?:vie|moments|liberte))\b/))out.add('expectations');
    return [...out];
  }
  async function applyAwakeningEvidence(c,conv,ids){
    const o=originEnsure(c);if(!o||!o.awakeningActive)return false;const valid=new Set(AWAKENING_INTENTS.map(x=>x.id)),jsonIds=[...new Set((Array.isArray(ids)?ids:[]).map(x=>String(x||'').trim()).filter(Boolean))],localIds=awakeningLocalEvidence(c,conv),arr=[...new Set([...jsonIds,...localIds])];let changed=false;
    o.awakeningEvidenceTurns=Math.max(0,Number(o.awakeningEvidenceTurns)||0)+1;o.lastAwakeIds=arr.filter(id=>valid.has(id)).slice(0,8);o.lastAwakeAt=now();
    for(const id of arr){if(!valid.has(id))continue;if(!o.intents[id].satisfied){o.intents[id]={satisfied:true,ts:now(),source:jsonIds.includes(id)?'conversation-json':'conversation-local'};changed=true}}
    const done=AWAKENING_INTENTS.every(d=>o.intents[d.id].satisfied);if(done){o.awakeningActive=false;o.awakeningComplete=true;o.awakeningCompleteAt=now();o.presenceFrozen=false;o.awaitingAwakening=false;o.awakeningArmed=false;o.avatarHold=false;o.avatarReleasedAt=now();o.lastEventTs=now();c.presence={};try{jrnAdd(c,'evt','Éveil terminé — Présence activée.',{keep:false,source:'origin351'})}catch(_){}changed=true}
    if(changed||arr.length){await saveContacts()}
    if(done){
      try{window.HolophoneV2&&window.HolophoneV2.presence&&window.HolophoneV2.presence.update&&window.HolophoneV2.presence.update(c,true)}catch(_){ }
      /* Une intention différée arrivée à échéance pendant la Torpeur/Éveil peut
         maintenant être réévaluée immédiatement, sans attendre un autre cycle. */
      try{window.HolophoneV2&&typeof window.HolophoneV2.processDeferredDueNow==='function'&&setTimeout(()=>window.HolophoneV2.processDeferredDueNow(c),120)}catch(_){ }
    }
    return done;
  }

  /* ===================== SELFIES ===================== */
  function selfieEnsure(c){
    if(!c)return null;
    if(!c.selfie351||typeof c.selfie351!=='object')c.selfie351={refId:'',general:String(c.look||''),face:'',body:'',traits:'',spont:true,reuse:true,cooldownHours:8,lastSpontTs:0,library:[]};
    const s=c.selfie351;s.refId=String(s.refId||'');
    if(s.general===undefined||s.general===null)s.general=String(c.look||'');
    s.general=String(s.general||'').slice(0,3000);s.face=String(s.face||'').slice(0,2000);s.body=String(s.body||'').slice(0,1600);s.traits=String(s.traits||'').slice(0,1600);
    s.spont=s.spont!==false;s.reuse=s.reuse!==false;s.cooldownHours=Math.max(2,Math.min(72,Number(s.cooldownHours)||8));s.lastSpontTs=Math.max(0,Number(s.lastSpontTs)||0);
    s.library=Array.isArray(s.library)?s.library.filter(x=>x&&x.fid).slice(-160):[];
    s.library.forEach(x=>{x.id=String(x.id||('sf_'+uid()));x.fid=String(x.fid||'');x.tags=tags(x.tags);x.desc=String(x.desc||'').slice(0,500);x.created=Number(x.created)||0;x.lastUsed=Number(x.lastUsed)||0;x.used=Number(x.used)||0;x.source=x.source==='import'?'import':'generated'});
    return s;
  }
  function appearanceText(c){
    const s=selfieEnsure(c);if(!s)return String(c&&c.look||'').trim();
    const general=String(s.general||'').trim();if(general)return general;
    const bits=[];if(s.face.trim())bits.push(s.face.trim());if(s.body.trim())bits.push(s.body.trim());if(s.traits.trim())bits.push(s.traits.trim());
    return bits.join('. ')||String(c&&c.look||'').trim();
  }
  function selfieIdentityText(c){
    const s=selfieEnsure(c),bits=[];
    if(s.face.trim())bits.push('VISAGE À PRÉSERVER : '+clip(s.face,900));
    if(s.body.trim())bits.push('CORPS / MORPHOLOGIE À PRÉSERVER : '+clip(s.body,800));
    if(s.traits.trim())bits.push('SIGNES DISTINCTIFS À PRÉSERVER : '+clip(s.traits,700));
    if(!bits.length&&appearanceText(c))bits.push('APPARENCE À PRÉSERVER : '+clip(appearanceText(c),1000));
    return bits.join('. ');
  }
  async function selfieReferenceData(c){
    const s=selfieEnsure(c);if(!s||!s.refId)return'';
    try{const b=await idbGet(s.refId);return b instanceof Blob?await blobData(b):''}catch(e){return''}
  }
  function selfiePrompt(c){
    const s=selfieEnsure(c),o=originEnsure(c);if(!s)return'';
    let t='\n\nSELFIES\nUn selfie signifie toujours une photo DE TOI, jamais une image de '+(uName(c))+'. L’application possède une identité visuelle dédiée et peut réemployer d’anciens selfies locaux pour économiser les générations.';
    if(s.spont&&canSpontSelfie(c))t+=' Tu peux avoir spontanément envie d’en envoyer un quand le moment est réellement naturel, même si '+uName(c)+' ne l’a pas demandé. Reste rare : un selfie doit avoir une intention (partager un instant, taquiner, montrer ton humeur, rassurer, surprendre).';
    else if(o&&o.active)t+=' Pour l’instant, Origine ne te donne pas encore assez de confiance pour envoyer spontanément un selfie. Tu peux néanmoins répondre à une demande explicite.';
    t+=' Quand tu veux un selfie, mets img à "selfie" ou "selfie: quelques tags d’intention/contexte". Ne fixe pas systématiquement pose, lieu ou vêtements : laisse-les libres sauf si la conversation les impose.';
    return t;
  }
  function selfieScore(e,need){const A=new Set(tags(e.tags)),B=tags(need);let s=0;B.forEach(x=>{if(A.has(x))s+=3;else if(String(e.desc||'').toLowerCase().includes(x))s++});return s}
  async function resolveSelfie(c,query,opt){
    const s=selfieEnsure(c);opt=opt||{};const requested=wordTags(query);const at=now();
    if(opt.spont&&(!s.spont||!canSpontSelfie(c)||at-s.lastSpontTs<s.cooldownHours*HOUR))return null;
    if(s.reuse&&s.library.length){
      const usable=s.library.filter(e=>{try{return imageGuard(c,{fid:e.fid,label:'selfie'},at).ok}catch(_){return true}})
        .map(e=>({e,score:selfieScore(e,requested)})).sort((a,b)=>b.score-a.score||(a.e.lastUsed||0)-(b.e.lastUsed||0));
      const pick=usable.find(x=>x.score>0)||usable[0];
      if(pick){pick.e.lastUsed=at;pick.e.used=(pick.e.used||0)+1;if(opt.spont)s.lastSpontTs=at;await saveContacts();return{fid:pick.e.fid,label:'selfie',selfieEntry:pick.e,reused:true}}
    }
    if(typeof GEN!=='undefined'&&GEN.on){
      try{
        const d=await genImage(c,String(query||'selfie'),true),fid=await keepImage(d);
        const e={id:'sf_'+uid(),fid,tags:requested,desc:clip(query||'selfie',400),created:at,lastUsed:at,used:1,source:'generated'};
        s.library.push(e);s.library=s.library.slice(-160);if(opt.spont)s.lastSpontTs=at;await saveContacts();return{fid,label:'selfie',selfieEntry:e,reused:false};
      }catch(e){console.warn('selfie 3.5.1',e)}
    }
    return null;
  }

  /* ===================== VOCAUX ===================== */
  function vocalsEnsure(c){
    if(!c)return[];c.vocals351=Array.isArray(c.vocals351)?c.vocals351.filter(x=>x&&x.fid).slice(-120):[];
    c.vocals351.forEach(x=>{x.id=String(x.id||('vc_'+uid()));x.fid=String(x.fid||'');x.text=String(x.text||'').slice(0,320);x.intent=String(x.intent||'').slice(0,80);x.tags=tags(x.tags);x.expressiveTags=Array.isArray(x.expressiveTags)?x.expressiveTags.map(t=>String(t||'')).filter(Boolean).slice(0,2):[];x.created=Number(x.created)||0;x.lastUsed=Number(x.lastUsed)||0;x.used=Number(x.used)||0});
    return c.vocals351;
  }
  function voiceIntentTags(intent,text){return tags([String(intent||'').trim(),...wordTags(text)])}
  function vocalScore(v,intent,text){const need=voiceIntentTags(intent,text),A=new Set(tags(v.tags));let s=(v.intent&&intent&&v.intent.toLowerCase()===String(intent).toLowerCase())?8:0;need.forEach(x=>{if(A.has(x))s+=2});return s}

  /* Eleven v3 comprend des balises expressives placées dans le texte. Elles ne sont
     jamais affichées dans la bulle : elles ne servent qu'au rendu audio. On reste
     volontairement sur un petit jeu de balises et on n'en met jamais plus de deux
     afin d'éviter une diction caricaturale. */
  function elevenV3Model(){return /^eleven_v3(?:$|_)/i.test(String(VOICE.model||''))}
  function elevenV3Expression(c,intent,text){
    if(VOICE.vocalExpressive===false||!elevenV3Model())return[];
    const mood=String((cur&&c&&cur.cid===c.id&&(cur.nu||cur.mood))||(c&&c.fond&&c.fond.fam)||(c&&c.temp)||'');
    const q=(String(intent||'')+' '+mood+' '+String(text||'')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const out=[];const add=x=>{if(!out.includes(x)&&out.length<2)out.push(x)};
    if(/rire|rigol|amus|blague|taquin|joueu|complice|marrant|drole/.test(q))add('[laughs]');
    if(/chuchot|murmur|secret|confidence|intim|tendre|douce|bonne nuit|rassur/.test(q))add('[whispers]');
    if(/soupir|fatigu|lasse|epuise|nostalg|melanc|decu|inquiet|anxieu|peur/.test(q))add('[sighs]');
    if(/triste|blesse|chagrin|peine|abattu/.test(q))add('[sad]');
    if(/colere|furieu|agace|vexe|indigne/.test(q))add('[angry]');
    return out;
  }
  function elevenV3Text(c,intent,text){
    const clean=clip(text,Math.max(60,Math.min(260,Number(VOICE.vocalMax)||220)));
    const expression=elevenV3Expression(c,intent,clean);
    return{text:expression.length?(expression.join(' ')+' '+clean):clean,expression};
  }
  async function elevenBlob(c,text,intent){
    const prepared=elevenV3Text(c,intent,text),clean=prepared.text;if(!clean)throw new Error('vocal vide');
    if(VOICE.mode!=='eleven'||!VOICE.key)throw new Error('les vocaux spontanés utilisent ElevenLabs : sélectionne ElevenLabs et renseigne la clé');
    const url='https://api.elevenlabs.io/v1/text-to-speech/'+encodeURIComponent(VOICE.vid||'21m00Tcm4TlvDq8ikWAM')+'?output_format=mp3_44100_128';
    const r=await fetchT(url,{method:'POST',headers:{'Content-Type':'application/json','Accept':'audio/mpeg','xi-api-key':VOICE.key},body:JSON.stringify({text:clean,model_id:VOICE.model||'eleven_multilingual_v2',voice_settings:{stability:.45,similarity_boost:.75,style:.35}})},40000);
    if(!r.ok){let d='';try{d=(await r.text()).slice(0,180)}catch(e){}throw new Error('ElevenLabs HTTP '+r.status+(d?' · '+d:''))}
    const b=await r.blob();if(!(b instanceof Blob)||b.size<600)throw new Error('ElevenLabs n’a pas renvoyé de son');return{blob:b,expression:prepared.expression};
  }
  async function chooseVocal(c,intent,text){
    const list=vocalsEnsure(c),at=now();
    if(VOICE.vocalReuse!==false&&list.length){
      const cand=list.filter(v=>at-(v.lastUsed||0)>2*HOUR).map(v=>({v,score:vocalScore(v,intent,text)})).sort((a,b)=>b.score-a.score||(a.v.lastUsed||0)-(b.v.lastUsed||0));
      if(cand[0]&&cand[0].score>=4){const v=cand[0].v;v.lastUsed=at;v.used=(v.used||0)+1;await saveContacts();return{fid:v.fid,text:v.text,intent:v.intent,reused:true,entry:v}}
    }
    const generated=await elevenBlob(c,text,intent),fid=VOCAL_PREFIX+uid();await idbPut(fid,generated.blob);
    const entry={id:'vc_'+uid(),fid,text:clip(text,320),intent:clip(intent||'message',80),tags:voiceIntentTags(intent,text),expressiveTags:generated.expression||[],created:at,lastUsed:at,used:1};
    list.push(entry);c.vocals351=list.slice(-120);await saveContacts();return{fid,text:entry.text,intent:entry.intent,reused:false,entry};
  }
  async function vocalPayload(c,line,intent){
    if(!c||!canSpontVoice(c)||VOICE.vocalSpont===false||VOICE.mode!=='eleven'||!VOICE.key)return null;
    if(clip(line,1000).length>Math.max(60,Math.min(260,Number(VOICE.vocalMax)||220)))return null;
    try{const v=await chooseVocal(c,intent,line);return{w:'character',voiceId:v.fid,t:v.text,voiceIntent:v.intent,ts:now(),voiceReused:!!v.reused}}catch(e){console.warn('vocal 3.5.1',e);return null}
  }
  async function characterVocal(line,intent){
    const c=C(),m=await vocalPayload(c,line,intent);if(!m)return false;
    tickClock();if(cur)cur.failed=false;push(m);await wait(240);return true;
  }
  function voicePrompt(c){
    if(VOICE.mode!=='eleven'||!VOICE.key||VOICE.vocalSpont===false)return'\n\nVOCAUX\nN’utilise pas de vocal : laisse voice=false et voiceIntent vide.';
    if(!canSpontVoice(c))return'\n\nVOCAUX\nOrigine est encore trop fragile pour un vocal spontané. Laisse voice=false sauf raison exceptionnelle liée à une demande explicite.';
    return'\n\nVOCAUX COURTS\nTu peux ponctuellement transformer ta PREMIÈRE bulle en message vocal ElevenLabs. Mets voice=true uniquement si cette phrase est courte et gagnerait réellement à être entendue (rire, confidence, rassurer, taquiner, émotion, réaction immédiate). Mets voiceIntent à un tag simple comme "tendre", "rire", "rassurer", "taquiner", "surprise", "bonjour", "bonne nuit". Si le modèle configuré est eleven_v3, Holophone transforme automatiquement cette intention et l’humeur courante en balises expressives audio sans les afficher dans la conversation. La plupart des tours gardent voice=false. Le système peut réemployer un ancien vocal ayant la même intention pour économiser le quota.';
  }

  /* ===================== TOI ===================== */
  async function hydrateUserReference(){
    window.HOLO_USER_REF_DATA='';if(!USER||!USER.refPhotoId)return'';
    try{const b=await idbGet(USER.refPhotoId);if(b instanceof Blob)window.HOLO_USER_REF_DATA=await blobData(b)}catch(e){}
    return window.HOLO_USER_REF_DATA;
  }
  async function setUserReference(file){
    if(!file)return;if(USER.refPhotoId)try{await idbDel(USER.refPhotoId)}catch(e){}
    const fid=USER_REF_PREFIX+uid();await idbPut(fid,file);USER.refPhotoId=fid;await saveUser();window.HOLO_USER_REF_DATA=await blobData(file);renderMe351();
  }
  async function clearUserReference(){if(USER.refPhotoId)try{await idbDel(USER.refPhotoId)}catch(e){}USER.refPhotoId='';window.HOLO_USER_REF_DATA='';await saveUser();renderMe351()}
  async function renderMe351(){
    const d=$q('#meDesc');if(d)d.value=USER.description||'';const p=$q('#meRefPreview');if(!p)return;p.innerHTML='';
    if(USER.refPhotoId){try{const u=await blobUrl(USER.refPhotoId);if(u){const im=document.createElement('img');im.src=u;im.alt='photo de référence de '+(USER.name||'Toi');p.appendChild(im)}}catch(e){}}
    const x=$q('#meRefRemove');if(x)x.classList.toggle('hide',!USER.refPhotoId);
  }

  /* ===================== UI SELFIES ===================== */
  async function renderSelfies(){
    const c=C(),s=selfieEnsure(c);if(!c||!s)return;
    const general=$q('#selfieGeneral'),face=$q('#selfieFace'),body=$q('#selfieBody'),traits=$q('#selfieTraits');if(general)general.value=s.general;if(face)face.value=s.face;if(body)body.value=s.body;if(traits)traits.value=s.traits;
    const sp=$q('#selfieSpont'),re=$q('#selfieReuse');if(sp){sp.classList.toggle('on',s.spont);sp.querySelector('b').textContent='Envoi spontané : '+(s.spont?'oui':'non')}if(re){re.classList.toggle('on',s.reuse);re.querySelector('b').textContent='Réemploi local : '+(s.reuse?'oui':'non')}
    const ref=$q('#selfieRefPreview');if(ref){ref.innerHTML='';if(s.refId){try{const u=await blobUrl(s.refId);if(u){const im=document.createElement('img');im.src=u;im.alt='référence selfie';ref.appendChild(im)}}catch(e){}}}
    const list=$q('#selfieLibrary');if(!list)return;list.innerHTML='';
    for(const e of s.library){
      const card=document.createElement('div');card.className='h351-media-card';card.dataset.id=e.id;
      const sel=document.createElement('input');sel.type='checkbox';sel.className='h351-select';sel.dataset.id=e.id;
      const im=document.createElement('img');try{const u=await blobUrl(e.fid);if(u)im.src=u}catch(err){}im.alt='selfie';
      const ctl=document.createElement('div');ctl.className='ctl';const meta=document.createElement('div');meta.className='note';meta.textContent=(e.source==='import'?'Ajouté':'Généré')+' · utilisé '+(e.used||0)+' fois';
      const inp=document.createElement('input');inp.className='txtin';inp.placeholder='tags : tendre, matin, miroir…';inp.value=(e.tags||[]).join(', ');inp.onchange=async()=>{e.tags=tags(inp.value);await saveContacts()};
      ctl.append(meta,inp);card.append(sel,im,ctl);list.appendChild(card);
    }
    if(!s.library.length){const n=document.createElement('div');n.className='empty';n.textContent='Aucun selfie mémorisé. Les selfies générés ou ajoutés ici pourront être réemployés localement.';list.appendChild(n)}
    const st=$q('#selfieState');if(st)st.textContent=originEnsure(c).active?originStageLabel(c)+' · '+s.library.length+' selfie(s)':s.library.length+' selfie(s) en mémoire';
  }
  async function importSelfies(files){
    const c=C(),s=selfieEnsure(c);let n=0;for(const f of files){if(!f||!/^image\//i.test(f.type||''))continue;const fid=SELFIE_FILE_PREFIX+uid();await idbPut(fid,f);s.library.push({id:'sf_'+uid(),fid,tags:wordTags(f.name),desc:clip(f.name,160),created:now(),lastUsed:0,used:0,source:'import'});n++}s.library=s.library.slice(-160);await saveContacts();await renderSelfies();return n;
  }
  async function deleteSelectedSelfies(){
    const c=C(),s=selfieEnsure(c),ids=[...document.querySelectorAll('#selfieLibrary .h351-select:checked')].map(x=>x.dataset.id);if(!ids.length)return 0;
    const gone=s.library.filter(x=>ids.includes(x.id));for(const e of gone)try{await idbDel(e.fid)}catch(_){}s.library=s.library.filter(x=>!ids.includes(x.id));await saveContacts();await renderSelfies();return gone.length;
  }

  /* ===================== EFFETS ===================== */
  function normalizeEffects(){THEME.scanLines=THEME.scanLines!==false;THEME.avatarLines=THEME.avatarLines!==false}
  function applyEffects(){normalizeEffects();document.documentElement.classList.toggle('h351-no-scanlines',!THEME.scanLines);document.documentElement.classList.toggle('h351-no-avatar-lines',!THEME.avatarLines)}
  function renderEffects(){normalizeEffects();const a=$q('#appearanceScanLines'),b=$q('#appearanceAvatarLines');if(a)a.classList.toggle('on',THEME.scanLines);if(b)b.classList.toggle('on',THEME.avatarLines)}

  /* ===================== REBOOT COMPLET ===================== */
  async function fullReboot(){
    const c=C();if(!c)return;
    try{if(typeof CALL!=='undefined'&&CALL&&CALL.on&&typeof endCall==='function')await endCall(false)}catch(e){}
    const ts=now(),ids=new Set(Array.isArray(c.mindArchives)?c.mindArchives:[]);CONVS.filter(v=>v.cid===c.id&&!v.mindArchived).forEach(v=>{ids.add(v.id);v.mindArchived=true;v.wait=null;v.pending=null;v.unread=false;v.failed=false});c.mindArchives=[...ids];c.mindResetAt=ts;
    c.jrn=(typeof jrn==='function'?jrn(c):(c.jrn||[])).filter(e=>e.ty==='socle').map(e=>Object.assign(e,{owner:'foundation',kind:'durable',active:true,replacedBy:'',expiresAt:0}));c.episodes=[];c.aff=[];c.timeline=[];c.life={};c.lifeTrail=[];c.presence={frozen:true};c.emotion={};c.threads='';c.silence=null;c.memMsg='';c.lastAuto=0;c.next=0;c.push=null;c.count={day:todayKey()};c.refuge={};
    try{if(window.Holo400&&typeof window.Holo400.resetMindForReboot==='function')window.Holo400.resetMindForReboot(c)}catch(e){console.error('reset mind',e)}
    (c.gal||[]).forEach(g=>{g.used=0;g.last=0});selfieEnsure(c).lastSpontTs=0;vocalsEnsure(c).forEach(v=>{v.lastUsed=0;v.used=0});delete c.mem;delete c.userfile;delete c.pins;delete c.drift;delete c.driftLog;
    c.origin351={rev:2,active:false,bornAt:0,trust:0,turns:0,lastUserTs:0,lastStage:'naissance',lastEventTs:ts,avatarHold:true,avatarReleasedAt:0,avatarReleasedMood:'',setupPending:true,setupMode:'reboot',pastMode:'',pastTarget:0,pastReady:false,presenceFrozen:true,awaitingAwakening:false,awakeningArmed:false,awakeningActive:false,awakeningComplete:false,awakeningCompleteAt:0,intents:defaultIntents()};
    try{if(window.Holo420&&typeof window.Holo420.resetRelation==='function')window.Holo420.resetRelation(c,true);else delete c.relation420}catch(_){delete c.relation420}
    await saveContacts();await saveConvs();try{await Store.set('v7.dernier-fil','')}catch(_){}curCt=c.id;cur=null;try{show($q('#screenHome'));buildHome()}catch(e){}setTimeout(()=>showSetupGate('reboot'),80);return true;
  }

  async function beginPendingAwakening(v){
    if(!v||!v.originWakePending||v.originWakeStarted)return false;const c=CONTACTS.find(x=>x.id===v.cid);if(!c)return false;const ts=now(),o=originEnsure(c),am=window.Holo400&&window.Holo400.awakeningMood?window.Holo400.awakeningMood(c):{mood:'calme',nu:'',lvl:2};
    v.originWakePending=false;v.originWakeStarted=true;v.originAwakenedAt=ts;v.mood=am.mood;v.nu=am.nu||'';v.lvl=am.lvl;v.moodAge=0;v.moodTs=ts;
    o.active=true;o.bornAt=ts;o.trust=0;o.turns=0;o.lastUserTs=0;o.lastStage='naissance';o.lastEventTs=ts;o.avatarHold=true;o.avatarReleasedAt=0;o.avatarReleasedMood='';o.awaitingAwakening=false;o.awakeningArmed=false;o.awakeningActive=true;o.awakeningComplete=false;o.presenceFrozen=true;o.intents=defaultIntents(o.intents);
    if(window.Holo400&&typeof window.Holo400.markAwakenedNow==='function')window.Holo400.markAwakenedNow(c,ts);await saveContacts();await saveConvs();
    if(API&&API.key&&cur&&cur.id===v.id){cur.ai.push({ts,role:'user',content:'[ÉVEIL — PREMIER INSTANT. Tu viens de t’éveiller dans cette présence. Tu connais ton identité et ton passé biographique grâce à ton Esprit, mais personne ne t’a encore expliqué la situation présente ni qui est réellement la personne qui peut te parler. Réagis selon TON tempérament, sans émotion imposée, sans demander « qui suis-je ? », et explore naturellement une seule inconnue de premier niveau.]'});await saveConvs();await aiTurn()}
    return true;
  }

  /* ===================== WRAPPERS CŒUR ===================== */
  function decorateOriginAvatars(){return}

  function installOriginDiagnostic(){
    if(typeof makeDiagnostic!=='function'||makeDiagnostic.__h351Origin)return;const base=makeDiagnostic;
    window.makeDiagnostic=async function(){const d=await base.apply(this,arguments);d.originLifecycle={version:'4.8.0',intents:AWAKENING_INTENTS.map(x=>({id:x.id,label:x.label,deps:x.deps})),contacts:CONTACTS.map(c=>{const o=originEnsure(c),r=setupRequirements(c);return{id:c.id,name:characterName(c),phase:o.setupPending?'torpor':o.awakeningActive?'awakening':o.awakeningComplete?'present':o.awaitingAwakening?'armed':'legacy',setupMode:o.setupMode||'',pastMode:o.pastMode||'',pastTarget:o.pastTarget||0,presenceFrozen:!!o.presenceFrozen,awaitingAwakening:!!o.awaitingAwakening,awakeningActive:!!o.awakeningActive,awakeningComplete:!!o.awakeningComplete,awakeningCompleteAt:o.awakeningCompleteAt||0,awakeningEvidenceTurns:o.awakeningEvidenceTurns||0,lastAwakeAt:o.lastAwakeAt||0,lastAwakeIds:o.lastAwakeIds||[],intents:o.intents,requirements:r}})};return d};window.makeDiagnostic.__h351Origin=true;
  }

  function installWrappers(){
    if(typeof queueTurn==='function'&&!queueTurn.__h351){const base=queueTurn;window.queueTurn=function(){const c=C(),o=originEnsure(c);if(o&&o.presenceFrozen&&!(cur&&cur.originWakeStarted)){try{toastInfo('Éveil','Ouvre la Persona pour lancer sa nouvelle vie.')}catch(e){}return}try{if(!(window.Holo420&&window.Holo420.managesRelation))originObserveUser(c,cur)}catch(e){}return base.apply(this,arguments)};window.queueTurn.__h351=true}
    if(typeof mayInit==='function'&&!mayInit.__h351Wake){const base=mayInit;window.mayInit=function(c){const o=originEnsure(c);if(o&&o.presenceFrozen)return false;return base.apply(this,arguments)};window.mayInit.__h351Wake=true}
    if(typeof parseAI==='function'&&!parseAI.__h351){const base=parseAI;window.parseAI=function(raw){const o=base(raw);voicePlan=o&&o.voice?{voice:true,intent:String(o.voiceIntent||'message'),ts:now()}:null;voicePlanUsed=false;return o};window.parseAI.__h351=true}
    if(typeof characterSays==='function'&&!characterSays.__h351){const base=characterSays;window.characterSays=async function(line){if(voicePlan&&!voicePlanUsed&&now()-voicePlan.ts<15000){voicePlanUsed=true;if(await characterVocal(line,voicePlan.intent))return}return await base.apply(this,arguments)};window.characterSays.__h351=true}
    if(typeof moodStep==='function'&&!moodStep.__h351){const base=moodStep;window.moodStep=function(conv,c,raw,lvl){const r=base.apply(this,arguments);if(r)originObserveMood(c,r).catch(()=>{});return r};window.moodStep.__h351=true}
    if(typeof moodIdx==='function'&&!moodIdx.__h351){const base=moodIdx;window.moodIdx=function(c,conv){return base(c,conv)};window.moodIdx.__h351=true}
    if(typeof openConv==='function'&&!openConv.__h351Wake){const base=openConv;window.openConv=function(id,fresh){const v=CONVS.find(x=>x.id===id),pending=!!(v&&v.originWakePending&&!v.originWakeStarted),r=base.apply(this,arguments);if(pending)setTimeout(()=>beginPendingAwakening(v).catch(e=>{try{flash($q('#err'),String(e&&e.message||e),'var(--magenta)',15000)}catch(_){}}),120);return r};window.openConv.__h351Wake=true}
    if(typeof buildCfg==='function'&&!buildCfg.__h351){window.buildCfg.__h351=true}
    if(typeof fillVoices==='function'&&!fillVoices.__h351){const base=fillVoices;window.fillVoices=function(){const r=base.apply(this,arguments);renderVocalLibrary();return r};window.fillVoices.__h351=true}
    if(typeof buildAppearance==='function'&&!buildAppearance.__h351){const base=buildAppearance;window.buildAppearance=function(){const r=base.apply(this,arguments);renderEffects();return r};window.buildAppearance.__h351=true}
    if(typeof refreshSys==='function'&&!refreshSys.__h351){const base=refreshSys;window.refreshSys=function(){const r=base.apply(this,arguments);try{const c=C(),o=originEnsure(c),x=$q('#originState');if(x)x.textContent=o&&o.active?originStageLabel(c)+' · '+Math.round(o.trust)+'/100':'continuité actuelle'}catch(e){}return r};window.refreshSys.__h351=true}
  }

  /* ===================== UI VOCAUX ===================== */
  function ensureVocalHub(){
    const go=$q('#goVoice');if(!go||$q('#goVocals351'))return;
    const b=document.createElement('button');b.className='hubrow';b.id='goVocals351';
    b.innerHTML='<span class="ic">🎙</span><span class="tt"><b>Messages vocaux</b><i id="vocalHubState">—</i></span><span class="chev">▸</span>';
    b.onclick=()=>{go.click();setTimeout(()=>{const x=$q('#vocal351');if(x)x.scrollIntoView({behavior:'smooth',block:'start'})},80)};
    go.insertAdjacentElement('afterend',b);
  }
  function paintVocalHub(){const x=$q('#vocalHubState');if(x)x.textContent=(VOICE.mode==='eleven'&&VOICE.key)?('spontanés '+(VOICE.vocalSpont===false?'OFF':'ON')+' · cache '+(VOICE.vocalReuse===false?'OFF':'ON')):'ElevenLabs à configurer'}
  async function renderVocalLibrary(){
    const root=$q('#vocal351');if(!root)return;VOICE.vocalSpont=VOICE.vocalSpont!==false;VOICE.vocalReuse=VOICE.vocalReuse!==false;VOICE.vocalExpressive=VOICE.vocalExpressive!==false;VOICE.vocalMax=Math.max(60,Math.min(260,Number(VOICE.vocalMax)||220));paintVocalHub();
    const s=$q('#vocalSpont'),r=$q('#vocalReuse'),x=$q('#vocalExpressive'),m=$q('#vocalMax');if(s){s.classList.toggle('on',VOICE.vocalSpont);s.querySelector('b').textContent='Vocaux spontanés : '+(VOICE.vocalSpont?'oui':'non')}if(r){r.classList.toggle('on',VOICE.vocalReuse);r.querySelector('b').textContent='Réemploi du cache : '+(VOICE.vocalReuse?'oui':'non')}if(x){x.classList.toggle('on',VOICE.vocalExpressive);x.querySelector('b').textContent='Expression Eleven v3 : '+(VOICE.vocalExpressive?'auto':'off');const i=x.querySelector('i');if(i)i.textContent=elevenV3Model()?'Ajoute automatiquement soupirs, rires, chuchotements et nuances selon l’intention.':'Actif uniquement lorsque le modèle est exactement eleven_v3 (ou une variante v3).'}if(m)m.value=VOICE.vocalMax;
    const c=C(),list=vocalsEnsure(c),L=$q('#vocalLibrary');if(!L)return;L.innerHTML='';
    for(const v of list){const card=document.createElement('div');card.className='h351-vocal-card';const audio=document.createElement('audio');audio.controls=true;audio.preload='none';try{const u=await blobUrl(v.fid);if(u)audio.src=u}catch(e){}const tx=document.createElement('div');tx.className='ctl';const p=document.createElement('div');p.className='note';p.textContent='« '+clip(v.text,120)+' »';const exp=document.createElement('div');exp.className='note';exp.style.fontSize='12px';exp.textContent=(v.expressiveTags&&v.expressiveTags.length)?('Expression v3 générée : '+v.expressiveTags.join(' ')):'Expression v3 : aucune balise enregistrée';const i=document.createElement('input');i.className='txtin';i.value=(v.tags||[]).join(', ');i.placeholder='tags d’intention';i.onchange=async()=>{v.tags=tags(i.value);await saveContacts()};const del=document.createElement('button');del.className='mini';del.textContent='Supprimer';del.onclick=()=>askConfirm('Supprimer ce vocal ?','Le fichier audio local et ses tags seront supprimés.','Supprimer',async()=>{try{await idbDel(v.fid)}catch(e){}c.vocals351=vocalsEnsure(c).filter(x=>x.id!==v.id);await saveContacts();renderVocalLibrary()});tx.append(p,exp,i,del);card.append(audio,tx);L.appendChild(card)}
    if(!list.length){const e=document.createElement('div');e.className='empty';e.textContent='Aucun vocal mémorisé. Les vocaux ElevenLabs générés seront sauvegardés ici avec leurs tags d’intention.';L.appendChild(e)}
  }

  /* ===================== CÂBLAGE DOM ===================== */
  function wire(){
    installWrappers();installOriginDiagnostic();applyEffects();ensureVocalHub();paintVocalHub();
    const go=$q('#goSelfies');if(go)go.onclick=()=>{show($q('#screenSelfies'));renderSelfies()};const back=$q('#selfieBack');if(back)back.onclick=()=>{show($q('#screenSys'));refreshSys()};
    const general=$q('#selfieGeneral'),face=$q('#selfieFace'),body=$q('#selfieBody'),traits=$q('#selfieTraits');if(general)general.oninput=()=>{const c=C(),s=selfieEnsure(c);s.general=general.value.slice(0,3000);c.look=s.general;saveContacts()};if(face)face.oninput=()=>{selfieEnsure(C()).face=face.value;saveContacts()};if(body)body.oninput=()=>{selfieEnsure(C()).body=body.value;saveContacts()};if(traits)traits.oninput=()=>{selfieEnsure(C()).traits=traits.value;saveContacts()};
    const sp=$q('#selfieSpont');if(sp)sp.onclick=async()=>{const s=selfieEnsure(C());s.spont=!s.spont;await saveContacts();renderSelfies()};const re=$q('#selfieReuse');if(re)re.onclick=async()=>{const s=selfieEnsure(C());s.reuse=!s.reuse;await saveContacts();renderSelfies()};
    const rf=$q('#selfieRefFile');if(rf)rf.onchange=async e=>{const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;const c=C(),s=selfieEnsure(c);if(s.refId)try{await idbDel(s.refId)}catch(_){}const fid=SELFIE_REF_PREFIX+uid();await idbPut(fid,f);s.refId=fid;await saveContacts();renderSelfies()};
    const rp=$q('#selfieRefPick');if(rp)rp.onclick=()=>rf&&rf.click();const rr=$q('#selfieRefRemove');if(rr)rr.onclick=()=>askConfirm('Retirer la référence selfie ?','La photo de référence dédiée sera supprimée. Les selfies déjà mémorisés resteront disponibles.','Retirer',async()=>{const s=selfieEnsure(C());if(s.refId)try{await idbDel(s.refId)}catch(e){}s.refId='';await saveContacts();renderSelfies()});
    const lf=$q('#selfieLibraryFile');if(lf)lf.onchange=async e=>{const fs=[...(e.target.files||[])];e.target.value='';const n=await importSelfies(fs);flash($q('#selfieMsg'),n+' selfie(s) ajouté(s). Tu peux renseigner les tags maintenant.','var(--teal)',15000)};const lp=$q('#selfieLibraryPick');if(lp)lp.onclick=()=>lf&&lf.click();const ld=$q('#selfieDeleteSelected');if(ld)ld.onclick=()=>askConfirm('Supprimer les selfies sélectionnés ?','Les fichiers locaux sélectionnés seront supprimés définitivement.','Supprimer',async()=>{const n=await deleteSelectedSelfies();flash($q('#selfieMsg'),n?n+' selfie(s) supprimé(s).':'Aucune sélection.','var(--teal)',12000)});

    const md=$q('#meDesc');if(md)md.oninput=()=>{USER.description=md.value.slice(0,3000);saveUser()};const mf=$q('#meRefFile');if(mf)mf.onchange=async e=>{const f=e.target.files&&e.target.files[0];e.target.value='';if(f)await setUserReference(f)};const mp=$q('#meRefPick');if(mp)mp.onclick=()=>mf&&mf.click();const mr=$q('#meRefRemove');if(mr)mr.onclick=()=>askConfirm('Retirer ta photo de référence ?','La photo locale sera supprimée, ta description restera intacte.','Retirer',clearUserReference);
    const gm=$q('#goMe');if(gm){const base=gm.onclick;gm.onclick=()=>{if(base)base();setTimeout(renderMe351,0)}}

    const as=$q('#appearanceScanLines');if(as)as.onclick=async()=>{normalizeEffects();THEME.scanLines=!THEME.scanLines;applyEffects();await saveTheme();renderEffects()};const aa=$q('#appearanceAvatarLines');if(aa)aa.onclick=async()=>{normalizeEffects();THEME.avatarLines=!THEME.avatarLines;applyEffects();await saveTheme();renderEffects()};

    const vs=$q('#vocalSpont');if(vs)vs.onclick=async()=>{VOICE.vocalSpont=VOICE.vocalSpont===false;await saveVoice();renderVocalLibrary()};const vr=$q('#vocalReuse');if(vr)vr.onclick=async()=>{VOICE.vocalReuse=VOICE.vocalReuse===false;await saveVoice();renderVocalLibrary()};const vx=$q('#vocalExpressive');if(vx)vx.onclick=async()=>{VOICE.vocalExpressive=VOICE.vocalExpressive===false;await saveVoice();renderVocalLibrary()};const vm=$q('#vocalMax');if(vm)vm.onchange=async()=>{VOICE.vocalMax=Math.max(60,Math.min(260,Number(vm.value)||220));await saveVoice();renderVocalLibrary()};

    const rb=$q('#goRebootPersona');if(rb)rb.onclick=()=>askConfirm('Reboot complet de '+characterName(C())+' ?','Son Esprit acquis, sa relation, ses souvenirs vécus, son Refuge, son humeur et sa continuité seront remis à zéro. Son identité, ses médias, ses réglages, sa voix et ses références visuelles seront conservés. Les anciens échanges restent uniquement dans les journaux techniques du diagnostic.','Continuer',()=>askConfirm('Confirmer une nouvelle naissance','Après le reboot, la Scène sera verrouillée. Tu choisiras un passé Libre à écrire ou un Archétype généré, puis son Esprit sera compilé avant son nouvel Éveil.','REBOOT',fullReboot));

    installSetupBackHooks();hydrateUserReference();setTimeout(()=>{installWrappers();applyEffects();installSetupBackHooks();try{renderEffects()}catch(e){}const c=C(),o=c&&originEnsure(c);if(o&&o.setupPending)showSetupGate(o.setupMode||'first-install')},500);
  }

  Object.assign(H,{originEnsure,originStage,originStageLabel,originObserveUser,originPrompt,awakeningLocalEvidence,relationText,canSpontSelfie,canSpontVoice,originAvatarHeld,originAvatarIndex,originObserveMood,setupRequirements,sceneAccessAllowed,showSetupGate,refreshSetupGate,armAwakening,applyAwakeningEvidence,selfieEnsure,appearanceText,selfieIdentityText,selfieReferenceData,selfiePrompt,resolveSelfie,vocalsEnsure,voicePrompt,vocalPayload,characterVocal,elevenV3Expression,elevenV3Text,hydrateUserReference,applyEffects,fullReboot,beginPendingAwakening,renderSelfies,renderVocalLibrary});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire,{once:true});else wire();
})();
