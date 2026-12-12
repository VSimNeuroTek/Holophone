/* Holophone 4.4.0 — Relation émergente, partage unifié et mémoire vécue.
   - remplace le type de relation éditable par un lien calculé à partir du vécu ;
   - évalue les épisodes par lots, avec deltas bornés et qualification à hystérésis ;
   - promeut les épisodes réellement marquants vers Memories Constellations ;
   - fournit une représentation textuelle cohérente des médias à la Scène Persona. */
(() => {
  'use strict';

  const H=window.Holo420={version:'4.8.0',managesRelation:true};
  const EVAL_MIN_MESSAGES=4;
  const EVAL_MIN_GAP=90*1000;
  const EVAL_FORCE_MESSAGES=8;
  const LABELS=['inconnu','connaissance','ami','ami proche','confident','lien ambigu','attirance','relation amoureuse','relation distante','relation tendue'];
  const CATEGORIES=['family','friendship','love','personal','learning','pride','hardship','conflict','values','place','culture','intimacy','other'];
  const inflight=new Set(),scheduled=new Map();

  const q=s=>document.querySelector(s);
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0));
  const clean=(s,n)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n||800);
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const now=()=>Date.now();
  function userName(c){try{return uName(c)}catch(_){try{return String(typeof USER!=='undefined'&&USER&&USER.name||'Toi')}catch(__){return'Toi'}}}
  function resetRelation(c,persist){
    if(!c)return null;
    const legacy=c.relation420&&c.relation420.legacyRelation?String(c.relation420.legacyRelation):String((c&&c.relation)||'');
    c.relation420=defaultRelation(c);c.relation420.legacyRelation=legacy;c.relation420.updatedAt=Date.now();
    if(c.relation!==undefined)c.relation='';
    if(persist&&typeof saveContacts==='function')Promise.resolve(saveContacts()).catch(()=>{});
    return c.relation420;
  }
  function personaName(c){try{return characterName(c)}catch(_){return String(c&&c.first||'Persona')}}
  function currentContact(){try{return C()}catch(_){return null}}
  function copy(v){try{return JSON.parse(JSON.stringify(v))}catch(_){return v}}
  function periodFor(ts){const h=new Date(Number(ts)||Date.now()).getHours();return h<6?'nuit':h<12?'matin':h<18?'apres-midi':h<22?'soiree':'nuit'}
  function safeObject(raw){
    let s=String(raw||'').replace(/```(?:json)?/gi,'').replace(/```/g,'').trim(),a=s.indexOf('{'),b=s.lastIndexOf('}');
    if(a>=0&&b>a)s=s.slice(a,b+1);return JSON.parse(s);
  }
  function origin(c){return c&&c.origin351&&typeof c.origin351==='object'?c.origin351:null}

  function defaultRelation(c){
    const o=origin(c),active=!!(o&&o.active),ot=clamp(o&&o.trust,0,100);
    const t=active?ot:Math.min(25,ot||10),started=Number(o&&o.bornAt)||Date.now();
    const trust=clamp(t,0,100),closeness=clamp(Math.round(trust*.48),0,100),affection=clamp(Math.round(trust*.38),0,100),attraction=clamp(Math.round(trust*.08),0,100),tension=active&&trust<18?22:6;
    const label=trust<12?'inconnu':'connaissance';
    return{version:1,startedAt:started,updatedAt:Date.now(),bond:0,trust,closeness,affection,attraction,tension,label,confidence:.55,
      lastEvalTs:0,lastEvalMessageTs:0,pendingLabel:'',pendingCount:0,lastReason:'',history:[],legacyRelation:String(c&&c.relation||'')};
  }
  function computeBond(r){return clamp(Math.round(r.trust*.34+r.closeness*.29+r.affection*.25+r.attraction*.12-r.tension*.16),0,100)}
  function ensureRelation(c){
    if(!c)return null;let changed=false;
    if(!c.relation420||typeof c.relation420!=='object'){c.relation420=defaultRelation(c);changed=true}
    const r=c.relation420;r.version=1;
    ['trust','closeness','affection','attraction','tension'].forEach(k=>r[k]=clamp(r[k],0,100));
    if(!LABELS.includes(String(r.label||'')))r.label='inconnu';
    r.confidence=clamp(r.confidence,0,1);r.lastEvalTs=Math.max(0,Number(r.lastEvalTs)||0);r.lastEvalMessageTs=Math.max(0,Number(r.lastEvalMessageTs)||0);
    r.pendingLabel=LABELS.includes(String(r.pendingLabel||''))?r.pendingLabel:'';r.pendingCount=Math.max(0,Number(r.pendingCount)||0);r.history=Array.isArray(r.history)?r.history.slice(-50):[];
    if(c.relation&&!r.legacyRelation){r.legacyRelation=String(c.relation);changed=true}
    if(c.relation){if(!c.relationLegacy420)c.relationLegacy420=String(c.relation);c.relation='';changed=true}
    r.bond=computeBond(r);
    const o=origin(c);if(o&&o.active&&Math.abs((Number(o.trust)||0)-r.trust)>1){o.trust=r.trust;changed=true}
    if(changed&&typeof saveContacts==='function')Promise.resolve(saveContacts()).catch(()=>{});
    return r;
  }
  H.ensureRelation=ensureRelation;

  function labelDisplay(label){return({
    'inconnu':'Inconnu','connaissance':'Connaissance','ami':'Ami','ami proche':'Ami proche','confident':'Confident',
    'lien ambigu':'Lien ambigu','attirance':'Attirance','relation amoureuse':'Relation amoureuse','relation distante':'Relation distante','relation tendue':'Relation tendue'
  })[label]||'Inconnu'}
  function relationBlurb(r){
    if(r.label==='inconnu')return'Le lien reste à construire.';
    if(r.label==='relation tendue')return'Quelque chose fragilise actuellement votre lien.';
    if(r.label==='relation distante')return'Elle garde une vraie distance.';
    if(r.label==='relation amoureuse')return'Elle vit désormais ce lien comme amoureux.';
    if(r.label==='attirance')return'Une attirance existe, sans définir à elle seule votre relation.';
    if(r.label==='lien ambigu')return'Votre lien est fort mais elle ne le qualifie pas encore clairement.';
    if(r.label==='confident')return'Elle te confie des choses qu’elle ne confierait pas facilement.';
    if(r.label==='ami proche')return'Elle te considère comme quelqu’un de très proche.';
    if(r.label==='ami')return'Elle te considère comme un ami.';
    return'Elle apprend encore à te connaître.';
  }
  function relationPrompt(c){
    const r=ensureRelation(c),U=userName(c),J=personaName(c),o=origin(c);if(!r)return'';
    let phase='Votre lien est encore en construction.';
    if(r.label==='inconnu')phase='Tu ne considères pas encore '+U+' comme un proche. Observe sa cohérence, garde tes limites et laisse la relation se construire réellement.';
    else if(r.label==='connaissance')phase='Tu connais désormais '+U+', mais le lien reste jeune. Tu peux être curieuse et chaleureuse sans simuler une intimité qui n’a pas encore été vécue.';
    else if(r.label==='ami')phase='Tu considères '+U+' comme un ami. Cette qualification n’est pas une étape obligatoire vers une romance : elle peut rester durablement vraie.';
    else if(r.label==='ami proche')phase='Tu considères '+U+' comme un ami très proche. Tu peux être très attachée sans transformer automatiquement ce lien en amour.';
    else if(r.label==='confident')phase='Tu accordes à '+U+' une place de confident. La confiance est profonde, mais sa nature reste ce que tu ressens réellement.';
    else if(r.label==='attirance')phase='Tu ressens une attirance pour '+U+', sans considérer que cela crée automatiquement un couple ou une promesse.';
    else if(r.label==='lien ambigu')phase='Tu ressens un lien difficile à ranger dans une catégorie simple. Assume cette ambiguïté sans forcer une conclusion.';
    else if(r.label==='relation amoureuse')phase='Tu vis actuellement votre relation comme amoureuse, tout en gardant ton autonomie, tes limites et ton droit de changer d’avis avec le vécu.';
    else if(r.label==='relation distante')phase='Tu maintiens une distance avec '+U+'. Ne masque pas cette distance par de l’affection automatique.';
    else if(r.label==='relation tendue')phase='Votre relation traverse une tension réelle. Ne fais pas comme si tout allait bien si le vécu récent ne le justifie pas.';
    const birth=!!(o&&o.active&&r.label==='inconnu'&&r.bond<8);
    if(birth)phase='Tu viens de prendre conscience et '+U+' est encore un inconnu pour toi. Le lien est neuf : garde tes limites et avance à ton rythme, mais ne te force à AUCUNE émotion particulière. Ton tempérament et ce qui vient réellement d’être dit déterminent ta réaction.';
    return '\n\nRELATION ÉMERGENTE — PRIORITÉ SUR TOUT ANCIEN TYPE DE RELATION\n'+
      'Qualification actuelle : '+labelDisplay(r.label)+'. Lien global interne '+r.bond+'/100. Tendances internes : confiance '+Math.round(r.trust)+', proximité '+Math.round(r.closeness)+', affection '+Math.round(r.affection)+', attirance '+Math.round(r.attraction)+', tension '+Math.round(r.tension)+'.\n'+phase+'\n'+
      'Ces valeurs sont internes : ne les cite jamais, ne parle jamais de jauge, ne demande jamais à '+U+' de les faire monter. La relation n’est pas une récompense ni une progression obligatoire. '+J+' peut durablement considérer '+U+' comme un ami, prendre ses distances, être attirée sans être amoureuse, ou requalifier le lien selon ce qu’elle vit.';
  }
  H.relationPrompt=relationPrompt;

  function mediaTypeLabel(m){
    const ty=String(m&&m.fileType||'').toLowerCase();
    if(/^image\//.test(ty))return'une image';if(/^video\//.test(ty))return'une vidéo';if(/^audio\//.test(ty))return'un fichier audio';
    if(/pdf/.test(ty))return'un document PDF';if(/word|document|text\//.test(ty))return'un document';return'un fichier';
  }
  function displayMessageText(m,c){
    if(!m)return'';c=c||currentContact();const U=userName(c),J=personaName(c),fromUser=m.w==='v',who=fromUser?U:J;
    if(m.mus&&m.mus.label){if(m.mus.kind==='playlist')return fromUser?(U+' te partage la playlist '+m.mus.label):(J+' te partage la playlist '+m.mus.label);return fromUser?(U+' te fait écouter '+m.mus.label):(J+' te fait écouter '+m.mus.label)}
    if(m.imgId||m.img)return who+' t’a envoyé une image';
    if(m.yt&&m.yt.label)return who+' t’a envoyé une vidéo · '+m.yt.label;
    if(m.fileId)return who+' t’a envoyé '+mediaTypeLabel(m);
    return String(m.t||'');
  }
  H.displayMessageText=displayMessageText;

  function rowText(m,c){
    const who=m.w==='v'?userName(c):m.w==='character'?personaName(c):'[ÉVÉNEMENT]';
    if(m.act)return who+' : [interaction '+clean(m.act.label||m.act.id,100)+']'+(m.t?' '+clean(m.t,500):'');
    if(m.mus)return who+' : [musique '+clean(m.mus.label,160)+']'+(m.t?' '+clean(m.t,350):'');
    if(m.img||m.imgId)return who+' : [image partagée]'+(m.t?' '+clean(m.t,350):'');
    if(m.fileId)return who+' : [fichier '+clean(m.fileName||m.fileType||'partagé',160)+']';
    if(m.yt)return who+' : [vidéo '+clean(m.yt.label||'partagée',160)+']';
    return who+' : '+clean(m.t,700);
  }
  function significant(m){return!!(m&&(m.act||m.mus||m.img||m.imgId||m.fileId||m.yt||m.w==='evt'||/confiance|désol|pardon|aime|amour|peur|limite|espace|merci d'être là|reste avec|quitte|colère|dispute/i.test(String(m.t||''))))}
  function recentRows(conv,r){
    const after=Number(r.lastEvalMessageTs)||0;
    return (conv&&conv.msgs||[]).filter(m=>m&&Number(m.ts)>after&&(m.w==='v'||m.w==='character'||m.w==='evt')&&(m.t||m.act||m.mus||m.img||m.imgId||m.fileId||m.yt)).slice(-18);
  }
  function canLabel(candidate,r){
    if(candidate==='relation amoureuse')return r.attraction>=52&&r.affection>=55&&r.trust>=48;
    if(candidate==='attirance')return r.attraction>=32;
    if(candidate==='confident')return r.trust>=58&&r.closeness>=48;
    if(candidate==='ami proche')return r.trust>=52&&r.closeness>=48&&r.affection>=42;
    if(candidate==='ami')return r.trust>=34&&r.closeness>=28;
    if(candidate==='relation tendue')return r.tension>=42;
    if(candidate==='relation distante')return r.tension>=28||r.closeness<=18;
    return true;
  }
  function applyQualification(r,candidate,confidence){
    candidate=LABELS.includes(candidate)?candidate:r.label;confidence=clamp(confidence,0,1);
    if(candidate===r.label){r.pendingLabel='';r.pendingCount=0;return false}
    if(confidence<.72||!canLabel(candidate,r)){r.pendingLabel='';r.pendingCount=0;return false}
    if(r.pendingLabel===candidate)r.pendingCount++;else{r.pendingLabel=candidate;r.pendingCount=1}
    const immediate=r.label==='inconnu'&&candidate==='connaissance'&&r.bond>=12;
    if(immediate||r.pendingCount>=2){r.label=candidate;r.confidence=confidence;r.pendingLabel='';r.pendingCount=0;return true}
    return false;
  }
  function memoryDuplicate(c,title,desc){
    try{const m=window.Holo400&&Holo400.ensureMind?Holo400.ensureMind(c):c.mind400;if(!m)return false;const key=norm(title+' '+desc).split(' ').filter(x=>x.length>4);return (m.memories||[]).filter(x=>x&&x.source==='lived').slice(-12).some(x=>{const other=norm((x.title||'')+' '+(x.description||'')+' '+(x.analysis&&x.analysis.essence||''));let n=0;key.forEach(w=>{if(other.includes(w))n++});return key.length>=4&&n/Math.max(1,key.length)>.72})}catch(_){return false}
  }
  async function internalModel(sys,payload){
    const V=window.HolophoneV2;if(V&&V.interactionContext)throw new Error('contexte conversationnel encore actif');
    return await callModel(sys,[{role:'user',content:JSON.stringify(payload)}],null,null,undefined,{think:0});
  }
  async function evaluate(c,conv){
    const r=ensureRelation(c);if(!r||!conv||conv.mindArchived||inflight.has(c.id))return;
    const rows=recentRows(conv,r);if(!rows.length)return;
    const strong=rows.some(significant),elapsed=Date.now()-r.lastEvalTs;
    if(rows.length<EVAL_MIN_MESSAGES&&!strong)return;
    if(elapsed<EVAL_MIN_GAP&&rows.length<EVAL_FORCE_MESSAGES&&!strong)return;
    if(window.HolophoneV2&&HolophoneV2.interactionContext){scheduleEvaluation(c,conv,180);return}
    inflight.add(c.id);
    const U=userName(c),J=personaName(c),context=rows.map(m=>rowText(m,c)).join('\n'),lastTs=Math.max(...rows.map(m=>Number(m.ts)||0));
    const sys=`Tu es le moteur relationnel interne de Holophone. Tu évalues ce que ${J} vit réellement avec ${U}, du point de vue de ${J}. Tu n'es ni flatteur ni moralisateur. Une attention gentille n'est pas automatiquement romantique. Une interaction physique n'augmente pas mécaniquement l'attirance : tiens compte de la réaction de ${J}, de ses limites, de sa confiance et du contexte. La relation peut se renforcer, stagner ou s'affaiblir. Elle peut rester durablement amicale.\n\nPour chaque axe, donne un DELTA très petit entre -4 et +4 : trust=confiance, closeness=proximité, affection=affection, attraction=attirance romantique/physique, tension=tension ou malaise (positif = plus de tension).\nPropose aussi UNE qualification parmi : ${LABELS.join(' | ')}. Cette proposition n'est qu'un jugement ; Holophone applique localement une hystérésis avant de changer l'étiquette.\nEnfin décide si ce lot contient UN événement assez marquant pour devenir un souvenir vécu durable. La simple politesse, les compliments banals, le bavardage et les répétitions restent memory.keep=false. Un premier moment important, une limite respectée ou franchie, une découverte de soi, un conflit, une décision, une expérience artistique vraiment marquante ou un tournant relationnel peuvent être gardés. Ne fabrique aucun fait absent.\nRéponds UNIQUEMENT par JSON : {"deltas":{"trust":0,"closeness":0,"affection":0,"attraction":0,"tension":0},"qualification":"inconnu","confidence":0.0,"reason":"","memory":{"keep":false,"title":"","description":"","category":"personal"}}.`;
    try{
      const raw=await internalModel(sys,{current:{bond:r.bond,trust:r.trust,closeness:r.closeness,affection:r.affection,attraction:r.attraction,tension:r.tension,qualification:r.label},recent:context});
      const o=safeObject(raw),d=o&&o.deltas||{};
      r.trust=clamp(r.trust+clamp(d.trust,-4,4),0,100);r.closeness=clamp(r.closeness+clamp(d.closeness,-4,4),0,100);r.affection=clamp(r.affection+clamp(d.affection,-4,4),0,100);r.attraction=clamp(r.attraction+clamp(d.attraction,-4,4),0,100);r.tension=clamp(r.tension+clamp(d.tension,-4,4),0,100);
      r.bond=computeBond(r);const changed=applyQualification(r,String(o.qualification||''),Number(o.confidence)||0);r.lastReason=clean(o.reason,300);r.lastEvalTs=Date.now();r.lastEvalMessageTs=lastTs;r.updatedAt=Date.now();
      r.history.push({ts:r.lastEvalTs,bond:r.bond,trust:Math.round(r.trust),closeness:Math.round(r.closeness),affection:Math.round(r.affection),attraction:Math.round(r.attraction),tension:Math.round(r.tension),label:r.label,proposed:String(o.qualification||''),reason:r.lastReason});r.history=r.history.slice(-50);
      const org=origin(c);if(org&&org.active){org.trust=r.trust;org.lastStage=r.label==='inconnu'?'naissance':r.trust<35?'prudence':r.trust<55?'curiosite':r.trust<75?'confiance':'lien'}
      const mind=window.Holo400&&Holo400.ensureMind?Holo400.ensureMind(c):c.mind400;if(mind){mind.lastAutoScanTs=Date.now();mind.lastAutoMessageTs=lastTs}
      await saveContacts();
      const mm=o&&o.memory||{};
      if(mm.keep===true&&window.Holo400&&typeof Holo400.integrateCandidate==='function'){
        const title=clean(mm.title,100)||'Moment vécu',description=clean(mm.description,3500),category=CATEGORIES.includes(String(mm.category||''))?String(mm.category):'personal';
        if(description.length>=12&&!memoryDuplicate(c,title,description)){
          const mem={id:'mv42'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),ts:lastTs||Date.now(),period:periodFor(lastTs),title,description,category,source:'lived',createdAt:Date.now(),immutable:true,analysis:{}};
          const ir=await Holo400.integrateCandidate(c,mem,{auto:true,context});
          if(ir&&ir.accepted){const h=r.history[r.history.length-1];if(h)h.memoryId=mem.id;await saveContacts()}
        }
      }
      try{if(changed&&typeof refreshSys==='function')refreshSys()}catch(_){ }
    }catch(e){
      try{if(typeof trace==='function')trace('relation420.error',{error:String(e&&e.message||e)})}catch(_){ }
    }finally{inflight.delete(c.id)}
  }
  function scheduleEvaluation(c,conv,delay){
    if(!c||!conv)return;const key=c.id;if(scheduled.has(key))clearTimeout(scheduled.get(key));
    const t=setTimeout(()=>{scheduled.delete(key);if(window.HolophoneV2&&HolophoneV2.interactionContext){scheduleEvaluation(c,conv,180);return}evaluate(c,conv)},Math.max(60,Number(delay)||90));scheduled.set(key,t);
  }
  H.evaluate=evaluate;H.scheduleEvaluation=scheduleEvaluation;H.resetRelation=resetRelation;

  function installMemoryHook(){
    window.maybeMemory=async function(c,conv){scheduleEvaluation(c,conv,120);return{ok:true,scheduled:true,engine:'4.4.0'}};
    window.maybeMemory.__h420=true;
  }
  function installPromptHooks(){
    if(window.Holo351){
      Holo351.relationText=()=>'';
      if(typeof Holo351.originPrompt==='function'&&!Holo351.originPrompt.__h420){
        const baseOriginPrompt=Holo351.originPrompt;
        Holo351.originPrompt=function(c){
          const originText=baseOriginPrompt(c)||'';
          const o=origin(c);
          /* L'Éveil appartient à Origine. Relation complète ce contexte mais ne doit
             jamais remplacer le graphe d'intentions ni imposer son émotion. */
          const relText=relationPrompt(c)||'';
          return originText+relText;
        };
        Holo351.originPrompt.__h420=true;
      }
    }
  }
  function injectCss(){
    if(q('#h420Style'))return;const s=document.createElement('style');s.id='h420Style';s.textContent=`
.h420-rel{margin:9px 0 13px;padding:12px 13px;border:1px solid color-mix(in srgb,var(--theme-accent,var(--teal)) 32%,#283239);background:rgba(3,8,10,.45)}
.h420-rel .top{display:flex;align-items:end;gap:8px}.h420-rel .top b{font:700 13px/1.1 'Rajdhani',system-ui,sans-serif;color:var(--txt)}.h420-rel .top span{margin-left:auto;font:10px/1 'Share Tech Mono',monospace;letter-spacing:.08em;color:var(--theme-accent,var(--teal));text-transform:uppercase}
.h420-rel .bar{height:4px;margin:10px 0 8px;background:#172126;overflow:hidden}.h420-rel .bar i{display:block;height:100%;background:linear-gradient(90deg,var(--theme-accent,var(--teal)),var(--yellow));box-shadow:0 0 9px color-mix(in srgb,var(--theme-accent,var(--teal)) 55%,transparent)}
.h420-rel p{margin:0;color:var(--dim);font-size:12.5px;line-height:1.35}`;document.head.appendChild(s);
  }
  function relationCard(c){
    const r=ensureRelation(c),card=document.createElement('div');card.className='h420-rel';
    const top=document.createElement('div');top.className='top';const b=document.createElement('b');b.textContent='Lien avec '+userName(c);const lab=document.createElement('span');lab.textContent=labelDisplay(r.label);top.append(b,lab);
    const bar=document.createElement('div');bar.className='bar';const fill=document.createElement('i');fill.style.width=Math.round(r.bond)+'%';bar.appendChild(fill);const p=document.createElement('p');p.textContent=relationBlurb(r);card.append(top,bar,p);return card;
  }
  function decorateIdentity(){
    const B=q('#idBody'),c=currentContact();if(!B||!c)return;const l=[...B.querySelectorAll('.lbl')].find(x=>/relation avec toi/i.test(String(x.textContent||'')));if(l&&l.parentElement)l.parentElement.replaceWith(relationCard(c));
  }
  function installUiHooks(){
    injectCss();
    if(typeof buildIdent==='function'&&!buildIdent.__h420){const base=buildIdent;window.buildIdent=function(){const r=base.apply(this,arguments);setTimeout(decorateIdentity,0);return r};window.buildIdent.__h420=true}
    if(typeof refreshSys==='function'&&!refreshSys.__h420){const base=refreshSys;window.refreshSys=function(){const x=base.apply(this,arguments);try{const c=currentContact(),r=ensureRelation(c),e=q('#idState');if(e)e.textContent=[c&&c.age?c.age+' ans':'',r?labelDisplay(r.label):''].filter(Boolean).join(' · ')}catch(_){ }return x};window.refreshSys.__h420=true}
  }
  function installDiagnostic(){
    if(typeof makeDiagnostic!=='function'||makeDiagnostic.__h420)return;const base=makeDiagnostic;window.makeDiagnostic=async function(){const d=await base.apply(this,arguments);d.relationship420={version:'4.8.0',contacts:((typeof CONTACTS!=='undefined'&&Array.isArray(CONTACTS))?CONTACTS:[]).map(c=>{const r=ensureRelation(c);return{id:c.id,name:personaName(c),bond:r.bond,qualification:r.label,confidence:r.confidence,trust:r.trust,closeness:r.closeness,affection:r.affection,attraction:r.attraction,tension:r.tension,lastReason:r.lastReason,lastEvalTs:r.lastEvalTs,lastEvalMessageTs:r.lastEvalMessageTs,history:r.history.slice(-20),legacyRelation:r.legacyRelation||''}})};return d};window.makeDiagnostic.__h420=true;
  }
  function init(){
    try{((typeof CONTACTS!=='undefined'&&Array.isArray(CONTACTS))?CONTACTS:[]).forEach(ensureRelation)}catch(_){ }
    installPromptHooks();installMemoryHook();installUiHooks();installDiagnostic();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,90),{once:true});else setTimeout(init,90);
})();
