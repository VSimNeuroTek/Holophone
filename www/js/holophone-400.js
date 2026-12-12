/* Holophone 4.1.1 — Memories Constellations
   L'ancienne personnalité éditable devient un esprit émergent dérivé de souvenirs.
   Les souvenirs biographiques sont implantables uniquement avant l'éveil ; après
   l'éveil, seuls les événements réellement vécus dans Holophone peuvent produire
   de nouvelles étoiles. L'IA interprète les souvenirs, Holophone conserve les faits. */
(() => {
  'use strict';

  const H = window.Holo400 = {version:'4.7.1'};
  const DAY=86400000;
  const WORLD_LAYOUT='chronology-density-v2';
  const WORLD_BASE_RADIUS=64;
  const WORLD_AGE_SQRT_PX=11.5;
  const WORLD_RANK_GAP=38;
  const WORLD_COLLISION_GAP=42;
  const MIND_REV=3;
  const LINK_REV=2,LINK_MAX_DEGREE=3,LINK_MIN_SCORE=28;
  const AUTO_MIN_MESSAGES=6;
  const AUTO_MIN_GAP=12*60*1000;
  const ORIGIN_MODELS=['gemini-3.8-flash','gemini-3.6-flash','gemini-3.5-flash-lite'];
  const ORIGIN_LEVELS={simple:30,enhanced:60,complex:90};
  const CATEGORIES=[
    ['family','Famille / origines'],['friendship','Amitié / lien social'],['love','Amour / attachement'],
    ['personal','Expérience personnelle'],['learning','Découverte / apprentissage'],['pride','Réussite / fierté'],
    ['hardship','Épreuve / peur / perte'],['conflict','Conflit / blessure'],['values','Valeurs / choix'],
    ['place','Lieu / moment marquant'],['culture','Culture / expérience artistique'],['intimacy','Corps / intimité'],['other','Autre']
  ];
  const TRAITS=['curiosite','autonomie','sociabilite','empathie','sensibilite','affirmation','joueur','ouverture','prudence','resilience'];
  const $q=s=>document.querySelector(s);
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0));
  const clean=(s,n)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n||900);
  const now=()=>Date.now();
  const copy=v=>{try{return JSON.parse(JSON.stringify(v))}catch(e){return v}};
  const dayStart=ts=>{const d=new Date(Number(ts)||Date.now());d.setHours(0,0,0,0);return d.getTime()};
  const isoDay=ts=>{const d=new Date(Number(ts)||Date.now());return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const parseDay=s=>{const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return 0;const d=new Date(+m[1],+m[2]-1,+m[3],12,0,0,0);return Number.isFinite(d.getTime())?d.getTime():0};
  const addYears=(ts,n)=>{const d=new Date(ts);const m=d.getMonth();d.setFullYear(d.getFullYear()+n);if(d.getMonth()!==m)d.setDate(0);return d.getTime()};
  const dateFr=ts=>{try{return new Date(ts).toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'})}catch(e){return isoDay(ts)}};
  const timeFr=ts=>{try{return new Date(ts).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}catch(e){return''}};
  const catLabel=k=>(CATEGORIES.find(x=>x[0]===k)||['',k||'Autre'])[1];
  const hash=s=>{let h=2166136261;for(const ch of String(s||'')){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
  const tok=s=>[...new Set(clean(s,2000).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z0-9]+/).filter(x=>x.length>3))];
  const uniq=a=>[...new Set((a||[]).map(x=>clean(x,80)).filter(Boolean))];
  const intensity10=v=>{let n=Number(v);if(!Number.isFinite(n))n=1;if(n>10)n/=10;return clamp(n,1,10)};
  const valence5=v=>{let n=Number(v);if(!Number.isFinite(n))n=0;if(Math.abs(n)>5)n/=20;return clamp(n,-5,5)};
  const layoutCache=new WeakMap();

  function defaultSpirit(){
    const traits={};TRAITS.forEach(k=>traits[k]=50);
    return{summary:'Esprit encore en formation. Aucun souvenir assez fort ne définit encore durablement sa manière d’être.',traits,
      values:[],tastes:[],aversions:[],attachments:[],speech:{tone:'',rhythm:'',habits:[]},temperament:{family:'calme',level:2,why:''},selfNarrative:'',updatedAt:0,memoryCount:0};
  }
  function ageYears(c){return Math.max(1,Math.min(120,parseInt(c&&c.age,10)||28))}
  function ageFromBirth(ts){const b=new Date(ts),t=new Date();let a=t.getFullYear()-b.getFullYear();const before=t.getMonth()<b.getMonth()||(t.getMonth()===b.getMonth()&&t.getDate()<b.getDate());if(before)a--;return Math.max(1,Math.min(120,a))}
  function ageAtDate(c,ts){const m=ensureMind(c),b=new Date(Number(m.birthDate)||0),t=new Date(Number(ts)||0);if(!Number.isFinite(b.getTime())||!Number.isFinite(t.getTime()))return null;let a=t.getFullYear()-b.getFullYear();const before=t.getMonth()<b.getMonth()||(t.getMonth()===b.getMonth()&&t.getDate()<b.getDate());if(before)a--;return Math.max(0,Math.min(120,a))}
  function awaitingAwakening(c){
    if(!c)return false;
    if(c.origin351&&(c.origin351.setupPending||c.origin351.awaitingAwakening))return true;
    try{return Array.isArray(CONVS)&&CONVS.some(v=>v&&v.cid===c.id&&v.originWakePending&&!v.originWakeStarted)}catch(e){return false}
  }
  function awakeningCandidate(c){
    if(awaitingAwakening(c))return 0;
    const o=c&&c.origin351;const t=Number(o&&o.bornAt)||0;
    return t>946684800000&&t<=Date.now()+DAY?t:Date.now();
  }
  function dayMid(ts){const d=new Date(Number(ts)||Date.now());d.setHours(12,0,0,0);return d.getTime()}
  function ensureMind(c){
    if(!c)return null;
    let changed=false;
    if(!c.mind400||typeof c.mind400!=='object'){
      const awake=awakeningCandidate(c),anchor=awake||Date.now(),birth=addYears(anchor,-ageYears(c));
      c.mind400={version:MIND_REV,awakenedAt:awake,birthDate:birth,pendingAnchorAt:awake?0:anchor,memories:[],links:[],constellations:[],spirit:defaultSpirit(),coreSpirit:defaultSpirit(),musicSignals:[],
        lastAutoScanTs:0,lastAutoMessageTs:0,lastIntegratedAt:0,legacyPersonaArchived:true,
        ambient:{mode:'none',track:'',auto:false},camera:{zoom:1},createdAt:Date.now()};
      if(Array.isArray(c.aff)&&c.aff.length)c.legacyAff400=copy(c.aff);c.aff=[];c.temp='calme';changed=true;
    }
    const m=c.mind400;
    if(awaitingAwakening(c)){
      if(Number(m.awakenedAt)){m.pendingAnchorAt=Number(m.pendingAnchorAt)||Number(m.awakenedAt);m.awakenedAt=0;changed=true}
      if(!Number(m.pendingAnchorAt)){m.pendingAnchorAt=Date.now();changed=true}
    }else if(!Number(m.awakenedAt)){m.awakenedAt=awakeningCandidate(c);changed=true}
    const birthAnchor=Number(m.awakenedAt)||Number(m.pendingAnchorAt)||Date.now();
    if(!Number(m.birthDate)){m.birthDate=addYears(birthAnchor,-ageYears(c));changed=true}
    if(!Array.isArray(m.memories)){m.memories=[];changed=true}
    if(!Array.isArray(m.links)){m.links=[];changed=true}
    if(!Array.isArray(m.constellations)){m.constellations=[];changed=true}
    if(!Array.isArray(m.musicSignals)){m.musicSignals=[];changed=true}
    if(!m.spirit||typeof m.spirit!=='object'){m.spirit=defaultSpirit();changed=true}
    if(!m.coreSpirit||typeof m.coreSpirit!=='object'){m.coreSpirit=deriveCoreSpirit(c,m);changed=true}
    if(!m.ambient||typeof m.ambient!=='object'){m.ambient={mode:'none',track:'',auto:false};changed=true}else{if(!m.ambient.mode){m.ambient.mode=m.ambient.localFid?'none':(m.ambient.spotify?'none':'none');changed=true}if(typeof m.ambient.track!=='string'){m.ambient.track='';changed=true}if('spotify' in m.ambient){delete m.ambient.spotify;changed=true}if('localFid' in m.ambient){delete m.ambient.localFid;delete m.ambient.localName;changed=true}}
    if(!m.camera||typeof m.camera!=='object'){m.camera={zoom:1};changed=true}
    if(Number(m.version||0)<2){for(const mem of m.memories){mem.analysis=mem.analysis&&typeof mem.analysis==='object'?mem.analysis:{};mem.analysis.intensity=intensity10(mem.analysis.intensity);mem.analysis.valence=valence5(mem.analysis.valence)}m.linkRev=0;changed=true}
    if(Number(m.version||0)<3){
      const lived=(m.memories||[]).filter(x=>x&&x.source==='lived').length;
      if(lived>0&&m.coreSpirit){
        if(lived<10)m.spirit=copy(m.coreSpirit);
        else{m.spirit.attachments=clampUserAttachments(c,m.spirit.attachments);m.spirit.temperament=copy(m.coreSpirit.temperament)}
        m.temperamentDrift={candidate:'',count:0,updatedAt:Date.now()};changed=true;
      }
    }
    if(Number(m.linkRev||0)!==LINK_REV){rebuildLinks(m);changed=true}
    m.version=MIND_REV;
    const derivedAge=ageFromBirth(m.birthDate);if(String(c.age||'')!==String(derivedAge)){c.age=String(derivedAge);changed=true}
    if(changed&&typeof saveContacts==='function')saveContacts().catch(()=>{});
    return m;
  }
  function manualMinTs(c){return dayMid(addYears(ensureMind(c).birthDate,1))}
  function manualMaxTs(c){const m=ensureMind(c),boundary=Number(m.awakenedAt)||Date.now();return dayMid(dayStart(boundary)-DAY)}
  function birthdayToday(c){const m=ensureMind(c);if(!Number(m.awakenedAt))return false;const b=new Date(m.birthDate),t=new Date();return b.getMonth()===t.getMonth()&&b.getDate()===t.getDate()}
  function spiritFacts(c){
    const m=ensureMind(c),b=new Date(m.birthDate),awake=Number(m.awakenedAt);
    let out='NAISSANCE BIOGRAPHIQUE — fait stable\n'+characterName(c)+' est née le '+dateFr(b.getTime())+'. Son anniversaire est le '+b.toLocaleDateString('fr-FR',{day:'numeric',month:'long'})+'.\n';
    if(awake){const a=new Date(awake);out+='ÉVEIL HOLOPHONE — fait stable\nSa prise de conscience actuelle a commencé le '+dateFr(a.getTime())+' à '+timeFr(a.getTime())+'.'+(birthdayToday(c)?' Aujourd’hui est son anniversaire.':'')}
    else out+='ÉVEIL HOLOPHONE — en attente\nSa prise de conscience n’a pas encore commencé.';
    return out;
  }
  function compactList(list,max){return(list||[]).slice(0,max||12).map(x=>typeof x==='string'?clean(x,120):clean((x.name||x.label||'')+(x.weight!=null?' ('+x.weight+')':'')+(x.why?' — '+x.why:''),180)).filter(Boolean)}
  function mindPrompt(c){
    const m=ensureMind(c),s=m.spirit||defaultSpirit();
    if(!m.memories.length)return '\n\nESPRIT ÉMERGENT\n'+spiritFacts(c)+'\nAucun souvenir biographique ou vécu n’a encore structuré durablement sa personnalité. Ne lui invente pas des goûts ou une histoire absente. Laisse sa manière d’être se construire dans les échanges.';
    const tr=Object.entries(s.traits||{}).map(([k,v])=>k+' '+Math.round(Number(v)||50)+'/100').join(' · ');
    const core=m.coreSpirit&&typeof m.coreSpirit==='object'?m.coreSpirit:s,livedCount=(m.memories||[]).filter(x=>x&&x.source==='lived').length,tastes=compactList(s.tastes,12),aversions=compactList(s.aversions,10),values=compactList(s.values,10),att=compactList((s.attachments||[]).filter(x=>!isCurrentUserAttachment(c,x)),8);
    let out='\n\nESPRIT ÉMERGENT — dérivé des souvenirs, jamais récité\n'+spiritFacts(c)+'\n';
    if(livedCount&&core&&core.temperament)out+='Socle affectif durable : '+String(core.temperament.family||'calme')+' · niveau '+Number(core.temperament.level||2)+'. Le vécu récent peut colorer cet état mais ne le réécrit pas brutalement. Le niveau de lien avec '+uName(c)+' appartient exclusivement au moteur Relation, jamais à cette liste d’attachements.\n';
    if(s.summary)out+='Synthèse interne : '+clean(s.summary,1800)+'\n';
    if(tr)out+='Traits actuels : '+tr+'\n';
    if(values.length)out+='Valeurs : '+values.join(' · ')+'\n';
    if(tastes.length)out+='Goûts émergents : '+tastes.join(' · ')+'\n';
    if(aversions.length)out+='Aversions / réticences : '+aversions.join(' · ')+'\n';
    if(att.length)out+='Attachements : '+att.join(' · ')+'\n';
    if(s.speech){const x=[s.speech.tone,s.speech.rhythm,...(s.speech.habits||[])].map(x=>clean(x,120)).filter(Boolean);if(x.length)out+='Expression spontanée : '+x.join(' · ')+'\n'}
    if(s.selfNarrative)out+='Narration de soi interne : '+clean(s.selfNarrative,700)+'\n';
    const ms=(m.musicSignals||[]).slice(-8);if(ms.length)out+='Signaux musicaux vécus récemment — indices de goût, pas souvenirs fondateurs : '+ms.map(x=>(Number(x.p)<0?'− ':'+ ')+clean(x.label,100)+(x.mood?' ['+clean(x.mood,30)+']':'')+(x.reason?' — '+clean(x.reason,120):'')).join(' · ')+'\n';
    out+='Ces tendances influencent ses choix, ses goûts, ses refus et sa manière de réagir, mais ne sont pas des ordres absolus. Elles évoluent avec de nouveaux souvenirs. Les signaux musicaux servent à remarquer des préférences émergentes sans transformer chaque morceau en souvenir autobiographique. Ne cite jamais les scores, cette synthèse ni le mécanisme de mémoire.';
    return out;
  }

  function identityForMind(c){
    const H351=window.Holo351;
    const look=H351&&H351.appearanceText?H351.appearanceText(c):String(c.look||'').trim();
    return [
      'Nom : '+characterName(c)+(c.last?' '+c.last:''),
      'Âge déclaré : '+(c.age||''),
      'Sexe / genre : '+(c.sex||''),
      'Orientation : '+(c.orient||''),
      'Métier / activité factuelle : '+(c.job||''),
      look?'Description physique factuelle : '+clean(look,1800):'',
      (c.facts||'').trim()?'Faits stables explicitement renseignés : '+clean(c.facts,1500):''
    ].filter(Boolean).join('\n');
  }
  function memoryCompact(mem){
    const a=mem.analysis||{};
    return {id:mem.id,date:isoDay(mem.ts),period:mem.period||'',source:mem.source||'',category:mem.category||'',title:clean(mem.title,90),
      essence:clean(a.essence||mem.description,300),intensity:intensity10(a.intensity),valence:valence5(a.valence),
      identityImpact:clamp(a.identityImpact,0,100),relationImpact:clamp(a.relationImpact,0,100),themes:uniq(a.themes).slice(0,8),emotions:uniq(a.emotions).slice(0,6)};
  }
  function allMemoryJson(m){return JSON.stringify((m.memories||[]).map(memoryCompact))}
  function normalizeSpirit(x,memCount){
    const d=defaultSpirit(),o=x&&typeof x==='object'?x:{};const traits={};TRAITS.forEach(k=>traits[k]=clamp(o.traits&&o.traits[k]!=null?o.traits[k]:d.traits[k],0,100));
    const normWeighted=a=>(Array.isArray(a)?a:[]).slice(0,20).map(v=>typeof v==='string'?{name:clean(v,100),weight:50,why:''}:{name:clean(v&&v.name||v&&v.label,100),weight:clamp(v&&v.weight,0,100),why:clean(v&&v.why,220),sourceIds:uniq(v&&v.sourceIds).slice(0,12)}).filter(v=>v.name);
    const fam=(typeof FAM!=='undefined'&&Array.isArray(FAM)&&FAM.some(f=>f[0]===String(o.temperament&&o.temperament.family)))?String(o.temperament.family):d.temperament.family;
    return{summary:clean(o.summary||d.summary,2400),traits,values:normWeighted(o.values),tastes:normWeighted(o.tastes),aversions:normWeighted(o.aversions),attachments:normWeighted(o.attachments),
      speech:{tone:clean(o.speech&&o.speech.tone,240),rhythm:clean(o.speech&&o.speech.rhythm,240),habits:uniq(o.speech&&o.speech.habits).slice(0,8)},
      temperament:{family:fam,level:clamp(o.temperament&&o.temperament.level||d.temperament.level,1,5),why:clean(o.temperament&&o.temperament.why,260)},
      selfNarrative:clean(o.selfNarrative,1200),updatedAt:Date.now(),memoryCount:memCount};
  }
  function normalizeAnalysis(x){x=x&&typeof x==='object'?x:{};return{essence:clean(x.essence,420),intensity:intensity10(x.intensity),valence:valence5(x.valence),identityImpact:clamp(x.identityImpact,0,100),relationImpact:clamp(x.relationImpact,0,100),novelty:clamp(x.novelty,0,100),themes:uniq(x.themes).slice(0,10),emotions:uniq(x.emotions).slice(0,8),people:uniq(x.people).slice(0,8),places:uniq(x.places).slice(0,8),relatedIds:uniq(x.relatedIds).slice(0,8)} }
  function normName(s){return clean(s,120).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
  function currentUserNames(c){return new Set([typeof uName==='function'?uName(c):'',USER&&USER.name||''].map(normName).filter(Boolean))}
  function isCurrentUserAttachment(c,x){const n=normName(typeof x==='string'?x:(x&&x.name));if(!n)return false;for(const v of currentUserNames(c))if(n===v||n.startsWith(v+' ')||v.startsWith(n+' '))return true;return false}
  function deriveTemperamentFromTraits(tr){tr=tr||{};let family='calme';if(Number(tr.curiosite||50)>=72)family='curieux';else if(Number(tr.joueur||50)>=72)family='complice';else if(Number(tr.sociabilite||50)>=74&&Number(tr.sensibilite||50)>=62)family='tendre';else if(Number(tr.prudence||50)>=74)family='inquiet';const maxv=Math.max(...TRAITS.map(k=>Number(tr[k])||50)),level=family==='calme'?2:Math.max(2,Math.min(4,Math.round((maxv-50)/20)+2));return{family,level,why:'Baseline reconstruite à partir des traits biographiques durables.'}}
  function relationAttachmentCap(c){const r=c&&c.relation420;if(!r)return 1;const q=String(r.qualification||r.label||'inconnu'),score=Math.max(Number(r.bond)||0,Number(r.trust)||0,Number(r.closeness)||0,Number(r.affection)||0);let cap=Math.max(1,Math.min(10,Math.round(score/10)));if(q==='inconnu')cap=Math.min(cap,2);else if(q==='connaissance')cap=Math.min(Math.max(cap,2),4);else if(q==='ami')cap=Math.min(Math.max(cap,3),6);else if(q==='ami proche'||q==='confident')cap=Math.min(Math.max(cap,5),8);return cap}
  function deriveCoreSpirit(c,m){const bio=(m.memories||[]).filter(x=>x&&x.source==='biographical'),livedIds=new Set((m.memories||[]).filter(x=>x&&x.source==='lived').map(x=>x.id));const raw=normalizeSpirit(copy(m.spirit||defaultSpirit()),bio.length);if(!bio.length)return normalizeSpirit(defaultSpirit(),0);if(!livedIds.size)return raw;const keep=list=>(list||[]).map(v=>copy(v)).filter(v=>{const ids=(v&&v.sourceIds)||[];return !ids.length||ids.some(id=>!livedIds.has(id))}).map(v=>{if(Array.isArray(v.sourceIds))v.sourceIds=v.sourceIds.filter(id=>!livedIds.has(id));return v});raw.values=keep(raw.values);raw.tastes=keep(raw.tastes);raw.aversions=keep(raw.aversions);raw.attachments=keep(raw.attachments).filter(v=>!isCurrentUserAttachment(c,v));raw.temperament=deriveTemperamentFromTraits(raw.traits);raw.selfNarrative='';const un=normName(typeof uName==='function'?uName(c):(USER&&USER.name||''));if(un&&normName(raw.summary).includes(un))raw.summary='Socle biographique durable construit à partir de '+bio.length+' souvenirs antérieurs à l’Éveil.';raw.memoryCount=bio.length;raw.updatedAt=Date.now();return raw}
  function clampUserAttachments(c,list){const cap=relationAttachmentCap(c);return(list||[]).map(v=>{v=copy(v);if(isCurrentUserAttachment(c,v))v.weight=Math.min(Number(v.weight)||0,cap);return v})}
  function stabilizeLivedSpirit(c,m,proposed){const total=(m.memories||[]).length,lived=(m.memories||[]).filter(x=>x&&x.source==='lived').length,core=m.coreSpirit&&typeof m.coreSpirit==='object'?m.coreSpirit:deriveCoreSpirit(c,m),prev=normalizeSpirit(m.spirit,total),next=normalizeSpirit(proposed,total);TRAITS.forEach(k=>{const p=Number(prev.traits[k])||50,n=Number(next.traits[k])||p,b=Number(core.traits&&core.traits[k])||p,totalCap=Math.min(18,4+lived*1.2),step=Math.max(-2,Math.min(2,n-p));next.traits[k]=Math.round(clamp(p+step,b-totalCap,b+totalCap))});next.attachments=clampUserAttachments(c,next.attachments);if(lived<10){next.summary=core.summary||prev.summary;next.selfNarrative=core.selfNarrative||prev.selfNarrative}const pt=prev.temperament||core.temperament||deriveTemperamentFromTraits(core.traits),nt=next.temperament||pt;m.temperamentDrift=m.temperamentDrift&&typeof m.temperamentDrift==='object'?m.temperamentDrift:{candidate:'',count:0,updatedAt:0};if(nt.family&&nt.family!==pt.family){if(m.temperamentDrift.candidate===nt.family)m.temperamentDrift.count=(Number(m.temperamentDrift.count)||0)+1;else{m.temperamentDrift.candidate=nt.family;m.temperamentDrift.count=1}m.temperamentDrift.updatedAt=Date.now();if(lived>=12&&m.temperamentDrift.count>=3){next.temperament={family:nt.family,level:Math.max(1,Math.min(5,Number(nt.level)||2)),why:clean(nt.why,260)};m.temperamentDrift={candidate:'',count:0,updatedAt:Date.now()}}else next.temperament=copy(pt)}else{next.temperament={family:pt.family,level:Math.max(1,Math.min(5,(Number(pt.level)||2)+Math.max(-1,Math.min(1,(Number(nt.level)||2)-(Number(pt.level)||2))))),why:clean(nt.why||pt.why,260)};m.temperamentDrift={candidate:'',count:0,updatedAt:Date.now()}}return next}

  function normalizeConstellations(x,ids){
    const valid=new Set(ids);return(Array.isArray(x)?x:[]).slice(0,24).map(v=>({name:clean(v&&v.name,90),meaning:clean(v&&v.meaning,260),strength:clamp(v&&v.strength,1,100),memoryIds:uniq(v&&v.memoryIds).filter(id=>valid.has(id)).slice(0,40)})).filter(v=>v.name&&v.memoryIds.length>=2);
  }
  function assignStarPlacement(m,mem){
    if(Number.isFinite(Number(mem.angle)))return;
    mem.angle=(hash(mem.id)%100000)/100000*Math.PI*2;
  }
  function memoryBaseRadius(mem,newerCount){
    const days=Math.max(0,(dayStart(Date.now())-dayStart(mem.ts))/DAY);
    return WORLD_BASE_RADIUS+Math.sqrt(days)*WORLD_AGE_SQRT_PX+Math.max(0,newerCount)*WORLD_RANK_GAP;
  }
  function memoryLayout(m){
    const key=dayStart(Date.now())+'|'+(m.memories||[]).length+'|'+Number(m.lastIntegratedAt||0),cached=layoutCache.get(m);if(cached&&cached.key===key)return cached.map;
    const ordered=(m.memories||[]).slice().sort((a,b)=>(b.ts||0)-(a.ts||0)||String(a.id).localeCompare(String(b.id)));
    const placed=[],map=new Map();
    ordered.forEach((mem,rank)=>{
      assignStarPlacement(m,mem);const a=Number(mem.angle),base=memoryBaseRadius(mem,rank);let r=base,best=null;
      for(let k=0;k<18;k++){const x=Math.cos(a)*r,y=Math.sin(a)*r;let min=Infinity;for(const q of placed)min=Math.min(min,Math.hypot(x-q.x,y-q.y));best={x,y,r,a};if(min>=WORLD_COLLISION_GAP)break;r+=24}
      placed.push(best);map.set(mem.id,best);
    });
    layoutCache.set(m,{key,map});return map;
  }
  function normSet(a){return new Set((a||[]).map(x=>clean(x,80).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')).filter(Boolean))}
  function sharedCount(A,B){let n=0;A.forEach(x=>{if(B.has(x))n++});return n}
  function linkScore(a,b,m){
    const aa=a.analysis||{},bb=b.analysis||{},ta=normSet(aa.themes),tb=normSet(bb.themes),pa=normSet(aa.people),pb=normSet(bb.people),la=normSet(aa.places),lb=normSet(bb.places);
    const themes=sharedCount(ta,tb),people=sharedCount(pa,pb),places=sharedCount(la,lb),sameCat=a.category&&a.category===b.category&&a.category!=='other';
    const ai=((aa.relatedIds||[]).includes(b.id)?1:0)+((bb.relatedIds||[]).includes(a.id)?1:0);
    const sameConst=(m.constellations||[]).some(c=>{const ids=new Set(c.memoryIds||[]);return ids.has(a.id)&&ids.has(b.id)});
    const wa=new Set(tok([...(aa.themes||[]),aa.essence,a.title].join(' '))),wb=new Set(tok([...(bb.themes||[]),bb.essence,b.title].join(' '))),words=Math.min(3,sharedCount(wa,wb));
    let score=Math.min(3,themes)*16+Math.min(2,people)*30+Math.min(2,places)*18+(sameCat?9:0)+words*5+(sameConst?24:0);
    if(ai&&(themes||people||places||sameCat||sameConst||words))score+=Math.min(2,ai)*10;
    return Math.round(clamp(score,0,100));
  }
  function rebuildLinks(m){
    const memories=(m.memories||[]),pairs=[];for(let i=0;i<memories.length;i++)for(let j=i+1;j<memories.length;j++){const strength=linkScore(memories[i],memories[j],m);if(strength>=LINK_MIN_SCORE)pairs.push({a:memories[i].id,b:memories[j].id,strength})}
    pairs.sort((a,b)=>b.strength-a.strength);const deg=new Map(),out=[];
    for(const l of pairs){const da=deg.get(l.a)||0,db=deg.get(l.b)||0;if(da>=LINK_MAX_DEGREE||db>=LINK_MAX_DEGREE)continue;out.push(l);deg.set(l.a,da+1);deg.set(l.b,db+1)}
    m.links=out.slice(0,180);m.linkRev=LINK_REV;return m.links;
  }
  function registerMusicSignal(c,mu,polarity,reason,mood){
    if(!c||!mu||!String(mu.label||'').trim()||!Number(polarity))return null;
    const m=ensureMind(c),label=clean(mu.label,140),p=Number(polarity)<0?-1:1,ts=Date.now();
    const artist=clean(label.split(/\s+[—–-]\s+/)[0]||'',80);
    const row={id:'mus_'+ts.toString(36)+'_'+Math.random().toString(36).slice(2,6),ts,label,artist,p,mood:clean(mood,40),reason:clean(reason,240),url:clean(mu.url||'',500),kind:clean(mu.kind||'track',24)};
    m.musicSignals.push(row);if(m.musicSignals.length>60)m.musicSignals.splice(0,m.musicSignals.length-60);
    if(typeof saveContacts==='function')saveContacts().catch(()=>{});return row;
  }
  function syncLegacyTastes(c){
    const s=ensureMind(c).spirit||defaultSpirit();const nowTs=Date.now(),rows=[];
    const add=(v,p)=>{if(!v||!v.name)return;rows.push({id:'mind_'+hash(v.name+p),k:'souv',p,t:v.name,w:v.why||'dérivé de ses souvenirs',h:[],st:'ok',ts:nowTs,used:0,last:0,strength:Math.max(1,Math.round((Number(v.weight)||50)/20)),confidence:.85,source:'mind400',firstSeen:nowTs,lastConfirmed:nowTs,why:v.why||''})};
    (s.tastes||[]).forEach(v=>add(v,1));(s.aversions||[]).forEach(v=>add(v,-1));c.aff=rows;
    /* Le tempérament ne vient plus d'un bouton utilisateur. On le dérive doucement du profil. */
    const tr=s.traits||{};let fam=String(s.temperament&&s.temperament.family||'');if(!(typeof FAM!=='undefined'&&FAM.some(f=>f[0]===fam))){fam='calme';if((tr.curiosite||50)>68)fam='curieux';else if((tr.joueur||50)>68)fam='complice';else if((tr.sociabilite||50)>70&&(tr.sensibilite||50)>60)fam='tendre';else if((tr.prudence||50)>72)fam='inquiet'}
    const lvl=clamp(s.temperament&&s.temperament.level||2,1,5);c.temp=fam;
    const mind=ensureMind(c);if(!Number(mind.awakenedAt)){c.fond={fam,lvl};try{const ff=famOf(fam);c.fv={v:ff[3],e:ff[4]}}catch(_){ }}
  }

  function parseMindJson(raw){
    try{return safeJson(raw)}catch(first){}
    let t=String(raw||'').replace(/```(?:json)?/gi,'').replace(/```/g,'').trim();
    const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a>=0&&b>a)t=t.slice(a,b+1);
    t=t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,' ').replace(/,\s*([}\]])/g,'$1');
    try{return JSON.parse(t)}catch(e){const x=new Error('JSON mémoire invalide : '+String(e&&e.message||e));x.raw=t;throw x}
  }
  async function repairMindJson(raw){
    const sys='Répare strictement le JSON suivant sans changer son sens. Réponds uniquement avec un objet JSON valide, sans markdown, sans commentaire et sans texte autour. Conserve toutes les clés et valeurs possibles.';
    const fixed=await callModel(sys,[{role:'user',content:String(raw||'').slice(0,28000)}],null,null,undefined,{think:0});
    return parseMindJson(fixed);
  }
  async function callMindJson(sys,payload){
    const raw=await callModel(sys,[{role:'user',content:JSON.stringify(payload)}],null,null,undefined,{think:0});
    try{return{data:parseMindJson(raw),repaired:false}}catch(e){
      try{return{data:await repairMindJson(raw),repaired:true}}catch(e2){throw new Error('analyse du souvenir illisible après une seconde tentative')}
    }
  }

  async function callOriginJson(sys,payload,think){
    const key=typeof API!=='undefined'&&API&&API.keys&&String(API.keys.google||'').trim();
    if(!key)throw new Error('clé Gemini requise pour générer un passé');
    let last='';
    for(const model of ORIGIN_MODELS){
      try{
        const raw=await callModel(sys,[{role:'user',content:JSON.stringify(payload)}],'google',model,key,{think:think===undefined?1024:think});
        try{return{data:parseMindJson(raw),model,repaired:false}}
        catch(_){
          const fixed=await callModel('Répare strictement ce JSON sans changer son sens. Réponds uniquement avec un objet JSON valide, sans markdown ni commentaire.',[{role:'user',content:String(raw||'').slice(0,60000)}],'google',model,key,{think:0});
          return{data:parseMindJson(fixed),model,repaired:true};
        }
      }catch(e){last=String(e&&e.message||e)}
    }
    throw new Error('génération du passé indisponible — '+(last||'aucun modèle Gemini disponible'));
  }
  function originLevelTarget(level){return ORIGIN_LEVELS[level]||ORIGIN_LEVELS.simple}
  function originPeriod(v){v=String(v||'').toLowerCase();return['matin','apres-midi','soiree','nuit','journee'].includes(v)?v:'journee'}
  function originGeneratedMemory(c,m,x,generation,index){
    const ts=parseDay(x&&x.date),min=manualMinTs(c),max=manualMaxTs(c);if(!ts||ts<min||ts>max)return null;
    const title=clean(x&&x.title,100),description=clean(x&&x.description,1800);if(!title||description.length<16)return null;
    const category=CATEGORIES.some(k=>k[0]===String(x&&x.category))?String(x.category):'personal';
    const mem={id:'og'+generation.id+'_'+String(index+1).padStart(3,'0'),ts,period:originPeriod(x&&x.period),title,description,category,source:'biographical',createdAt:generation.startedAt,immutable:true,originGenerated:true,generationId:generation.id,generationLevel:generation.level,generationSeed:generation.seed,analysis:{}};
    mem.analysis=normalizeAnalysis({essence:x&&x.essence||description,intensity:x&&x.intensity,valence:x&&x.valence,identityImpact:x&&x.identityImpact,relationImpact:x&&x.relationImpact,novelty:x&&x.novelty,themes:x&&x.themes,emotions:x&&x.emotions,people:x&&x.people,places:x&&x.places,relatedIds:[]});
    assignStarPlacement(m,mem);return mem;
  }
  function originPriorCompact(list){return(list||[]).map((x,i)=>({i,date:isoDay(x.ts),title:x.title,category:x.category,essence:clean(x.analysis&&x.analysis.essence||x.description,220),themes:uniq(x.analysis&&x.analysis.themes).slice(0,6),people:uniq(x.analysis&&x.analysis.people).slice(0,5),places:uniq(x.analysis&&x.analysis.places).slice(0,5)}))}
  async function generateOriginPast(c,seed,level,onProgress){
    c=c||C();if(!c)throw new Error('Persona introuvable');const m=ensureMind(c);if(Number(m.awakenedAt))throw new Error('le passé artificiel ne peut être créé qu’avant l’Éveil');
    seed=clean(seed,200);if(seed.length<3)throw new Error('décris le point de départ en quelques mots');level=ORIGIN_LEVELS[level]?level:'simple';const target=originLevelTarget(level),startedAt=Date.now(),generation={id:startedAt.toString(36)+Math.random().toString(36).slice(2,7),seed,level,target,startedAt,completedAt:0,status:'running',models:[],repaired:0,validation:{},generated:0};
    const progress=t=>{try{if(typeof onProgress==='function')onProgress(t)}catch(_){ }};progress('Construction de la chronologie…');
    const identity={name:characterName(c),age:ageYears(c),sex:clean(c.sex,80),world:clean(c.world,240),facts:clean(c.facts,800),birthDate:isoDay(m.birthDate),latestBiographicalDate:isoDay(manualMaxTs(c))};
    const blueprintSys=`Tu construis la charpente biographique cohérente d'une persona fictive adulte avant son premier Éveil dans Holophone. Le texte utilisateur est seulement une esquisse, jamais une personnalité finale. Crée une chronologie crédible, des personnes et lieux récurrents, des périodes calmes autant que marquantes, des habitudes ordinaires, réussites, erreurs, changements d'avis et contradictions humaines compatibles. N'invente JAMAIS de souvenir avec l'utilisateur actuel, Holophone, l'Éveil ou une relation future. Français. Réponds uniquement JSON : {"summary":"","eras":[{"ageFrom":0,"ageTo":0,"place":"","situation":"","themes":[]}],"people":[{"name":"","role":"","notes":""}],"places":[],"continuityRules":[],"varietyPlan":[]}.`;
    const bp=await callOriginJson(blueprintSys,{seed,identity,target},1536);generation.models.push({step:'blueprint',model:bp.model});if(bp.repaired)generation.repaired++;const blueprint=bp.data||{};
    const memories=[];let attempts=0,maxAttempts=Math.ceil(target/15)+3;
    while(memories.length<target&&attempts<maxAttempts){attempts++;const need=Math.min(15,target-memories.length);progress('Souvenirs '+(memories.length+1)+'–'+Math.min(target,memories.length+need)+' / '+target+'…');
      const batchSys=`Génère exactement le nombre demandé de souvenirs biographiques pré-Éveil d'une même persona. Ils doivent être cohérents avec la charpente et avec les souvenirs déjà produits, mais variés : famille, amitiés, études/travail, amour, culture, lieux, apprentissages, habitudes ordinaires, petites joies, échecs, conflits, choix moraux, peurs et changements d'opinion. Évite une vie composée uniquement d'événements dramatiques. Chaque souvenir doit être un événement ou moment concret, jamais une fiche de personnalité. Aucun souvenir ne concerne l'utilisateur actuel ni Holophone. Les dates doivent être comprises entre minDate et maxDate. Français. Réponds uniquement JSON : {"memories":[{"date":"YYYY-MM-DD","period":"matin|apres-midi|soiree|nuit|journee","title":"","description":"2 à 5 phrases concrètes","category":"family|friendship|love|personal|learning|pride|hardship|conflict|values|place|culture|intimacy|other","essence":"","intensity":1,"valence":0,"identityImpact":0,"relationImpact":0,"novelty":0,"themes":[],"emotions":[],"people":[],"places":[]}]}.`;
      const payload={requestedCount:need,minDate:isoDay(manualMinTs(c)),maxDate:isoDay(manualMaxTs(c)),identity,seed,blueprint,alreadyGenerated:originPriorCompact(memories).slice(-60)};
      const br=await callOriginJson(batchSys,payload,1024);generation.models.push({step:'batch-'+attempts,model:br.model});if(br.repaired)generation.repaired++;
      const rows=Array.isArray(br.data&&br.data.memories)?br.data.memories:[];for(const row of rows){if(memories.length>=target)break;const mem=originGeneratedMemory(c,m,row,generation,memories.length);if(!mem)continue;const dup=memories.some(x=>isoDay(x.ts)===isoDay(mem.ts)&&tok(x.title).some(t=>tok(mem.title).includes(t)));if(dup)continue;memories.push(mem)}
    }
    if(memories.length<target)throw new Error('la génération n’a produit que '+memories.length+' souvenirs valides sur '+target+' ; aucun souvenir partiel n’a été injecté');
    progress('Contrôle de cohérence…');
    const validateSys=`Tu es un contrôleur de continuité. Vérifie cette biographie fictive sans ajouter de nouveaux événements. Cherche uniquement contradictions de dates/âges, personnes incompatibles, lieux impossibles, répétitions fortes ou faits mutuellement exclusifs. Retourne uniquement JSON : {"ok":true,"issues":[],"corrections":[{"index":0,"date":"YYYY-MM-DD","title":"","description":""}]}. Une correction ne doit remplir que les champs réellement nécessaires et conserver le sens du souvenir. Si aucune incohérence ne subsiste, retourne exactement ok=true, issues=[] et corrections=[].`;
    const validationPayload=()=>({identity,seed,blueprint,memories:originPriorCompact(memories).map((x,i)=>({...x,index:i,description:clean(memories[i].description,900)}))});
    const applyOriginCorrections=data=>{let n=0;const fixes=Array.isArray(data&&data.corrections)?data.corrections:[];for(const fix of fixes){const i=Number(fix&&fix.index);if(!Number.isInteger(i)||i<0||i>=memories.length)continue;const mem=memories[i];let touched=false;if(fix.date){const ts=parseDay(fix.date);if(ts>=manualMinTs(c)&&ts<=manualMaxTs(c)&&ts!==mem.ts){mem.ts=ts;touched=true}}if(fix.title){const v=clean(fix.title,100);if(v&&v!==mem.title){mem.title=v;touched=true}}if(fix.description){const v=clean(fix.description,1800);if(v&&v!==mem.description){mem.description=v;touched=true}}if(touched){mem.analysis=normalizeAnalysis({...mem.analysis,essence:clean(mem.description||mem.title,420)});n++}}return n};
    let validationPasses=0,semanticCorrections=0,initialIssues=[],vr=null,finalValidation={ok:false,issues:[]};
    for(let pass=0;pass<3;pass++){
      progress(pass===0?'Contrôle de cohérence…':'Revalidation du passé…');
      vr=await callOriginJson(validateSys,validationPayload(),1024);validationPasses++;generation.models.push({step:pass===0?'validation':(pass===1?'revalidation':'revalidation-final'),model:vr.model});if(vr.repaired)generation.repaired++;
      const data=vr.data||{},issues=Array.isArray(data.issues)?data.issues.slice(0,24):[];if(pass===0)initialIssues=issues;
      semanticCorrections+=applyOriginCorrections(data);
      const hasCorrections=Array.isArray(data.corrections)&&data.corrections.length>0;
      const cleanPass=data.ok!==false&&issues.length===0&&!hasCorrections;
      if(cleanPass){finalValidation={ok:true,issues:[]};break}
      finalValidation={ok:false,issues};
      if(pass===2)break;
    }
    generation.semanticCorrections=semanticCorrections;
    generation.validation={ok:finalValidation.ok,initialIssues,issues:finalValidation.issues,corrected:semanticCorrections,passes:validationPasses};
    if(!finalValidation.ok)throw new Error('la biographie reste incohérente après '+validationPasses+' contrôles ; aucun souvenir n’a été injecté');
    memories.sort((a,b)=>(a.ts||0)-(b.ts||0));rebuildLinks({memories,links:[],constellations:[],linkRev:0});
    progress('Compilation de l’Esprit…');
    const synthSys=`À partir de TOUS ces souvenirs biographiques immuables, dérive une personnalité émergente. N'invente aucun fait hors souvenirs. Les traits doivent refléter les tendances répétées et leur poids, pas un stéréotype initial. Le tempérament est la baseline affective durable qui servira ensuite à Présence et à l'Éveil ; ce n'est pas l'émotion du dernier souvenir. Réponds uniquement JSON : {"spirit":{"summary":"","traits":{"curiosite":50,"autonomie":50,"sociabilite":50,"empathie":50,"sensibilite":50,"affirmation":50,"joueur":50,"ouverture":50,"prudence":50,"resilience":50},"values":[],"tastes":[],"aversions":[],"attachments":[],"speech":{"tone":"","rhythm":"","habits":[]},"temperament":{"family":"calme|joie|complice|tendre|desir|triste|inquiet|colere|retrait|curieux","level":2,"why":""},"selfNarrative":""},"constellations":[{"name":"","meaning":"","strength":0,"memoryIds":[]}]}. Pour values/tastes/aversions/attachments : {"name":"","weight":0,"why":"","sourceIds":[]}. Utilise uniquement les memoryIds fournis.`;
    const compact=memories.map(memoryCompact),sr=await callOriginJson(synthSys,{identity,seed,blueprint,memories:compact},2048);generation.models.push({step:'synthesis',model:sr.model});if(sr.repaired)generation.repaired++;
    m.memories=memories;m.spirit=normalizeSpirit(sr.data&&sr.data.spirit,memories.length);m.coreSpirit=copy(m.spirit);m.constellations=normalizeConstellations(sr.data&&sr.data.constellations,memories.map(x=>x.id));rebuildLinks(m);m.lastIntegratedAt=Date.now();generation.completedAt=Date.now();generation.status='complete';generation.generated=memories.length;m.originGeneration=generation;syncLegacyTastes(c);
    if(c.origin351){c.origin351.pastMode='archetype';c.origin351.pastTarget=target;c.origin351.pastReady=true;c.origin351.originGenerationId=generation.id}
    await saveContacts();progress(target+' souvenirs cohérents inscrits.');try{if(window.Holo351&&window.Holo351.refreshSetupGate)window.Holo351.refreshSetupGate()}catch(_){ }
    return{ok:true,count:memories.length,model:sr.model,generation};
  }
  function awakeningMood(c){const s=ensureMind(c).spirit||defaultSpirit(),t=s.temperament||{},fam=(typeof FAM!=='undefined'&&FAM.some(f=>f[0]===t.family))?t.family:'calme';let lvl=clamp(t.level||2,1,5);if(fam==='curieux')lvl=Math.max(3,lvl);if(fam==='inquiet')lvl=Math.max(3,lvl);lvl=Math.min(4,lvl);return{mood:fam,nu:'',lvl}}

  function fallbackMemoryAcceptance(c,m,candidate,opt,reason){
    candidate.analysisRepair=false;
    candidate.analysisFallback=true;
    candidate.category=CATEGORIES.some(x=>x[0]===candidate.category)?candidate.category:'personal';
    candidate.analysis=normalizeAnalysis({
      essence:clean(candidate.description||candidate.title||'Souvenir conservé localement.',420),
      intensity:clamp(Math.round(Math.max(4,Math.min(8,3+(clean(candidate.description,5000).length/260)))),1,10),
      valence:0,identityImpact:44,relationImpact:opt&&opt.auto?52:38,novelty:58,
      themes:tok((candidate.title||'')+' '+(candidate.description||'')).slice(0,4),
      emotions:[],people:[],places:[],relatedIds:[]
    });
    assignStarPlacement(m,candidate);
    m.memories.push(candidate);
    m.memories.sort((a,b)=>(a.ts||0)-(b.ts||0));
    rebuildLinks(m);
    m.lastIntegratedAt=Date.now();
    if(!m.spirit||!m.spirit.summary)m.spirit=defaultSpirit();
    syncLegacyTastes(c);
    saveContacts();
    return{accepted:true,memory:candidate,spirit:m.spirit,fallback:true,fallbackReason:reason||''};
  }

  async function integrateCandidate(c,candidate,opt){
    const m=ensureMind(c);opt=opt||{};
    if(!(typeof API!=='undefined'&&API&&API.key))throw new Error('clé Gemini requise pour inscrire ce souvenir');
    const sys=`Tu construis progressivement l'esprit d'une persona à partir de souvenirs immuables. Tu n'écris PAS une fiche arbitraire : tu infères prudemment des tendances à partir de l'ensemble des souvenirs fournis.\n
Chaque souvenir a un poids psychologique. L'intensité ne doit jamais être confondue avec la positivité. Un souvenir négatif peut être fondateur ; un souvenir banal doit rester faible.\n
Tu dois analyser le nouveau souvenir, le relier aux souvenirs antérieurs pertinents, puis régénérer l'état psychologique courant EN TENANT COMPTE DE TOUS les souvenirs compacts fournis, de leur intensité, de leur catégorie, de leur ancienneté et de leur impact identitaire/relationnel. Ne surpondère jamais mécaniquement le dernier souvenir.\n
Si le souvenir évoque un contenu sensible, intime, douloureux, confus ou potentiellement bloquant, adopte une lecture autobiographique sobre et non sensationnaliste. Reformule de manière factuelle, pudique et non graphique au lieu de refuser, dès lors qu'il s'agit simplement d'un souvenir personnel raconté sans demande dangereuse. En cas d'incertitude, neutralise les détails plutôt que de bloquer.\n
Les goûts et dégoûts ne sont pas dictés par l'utilisateur : ils doivent émerger de plusieurs expériences ou d'une expérience vraiment marquante. Les valeurs, le style d'expression, les attachements et les traits évoluent graduellement. Un souvenir vécu récent ne doit jamais réécrire à lui seul une personnalité biographique construite sur des dizaines de souvenirs.\nLe tempérament est la ligne affective de fond la plus plausible issue de l'ensemble du vécu, pas l'émotion du dernier souvenir. Il évolue très lentement. Pour l'utilisateur actuel, le niveau de proximité/attachement est gouverné par le moteur Relation : n'invente pas un attachement supérieur à ce que le vécu relationnel fourni justifie.\n
La catégorie du nouveau souvenir est TA décision, fondée uniquement sur ce qui est réellement raconté. Pour un souvenir biographique manuel, aucune catégorie utilisateur ne doit te guider. Choisis la dominante parmi : family=Famille/origines ; friendship=Amitié/lien social ; love=Amour/attachement ; personal=Expérience personnelle ; learning=Découverte/apprentissage ; pride=Réussite/fierté ; hardship=Épreuve/peur/perte/douleur ; conflict=Conflit/blessure relationnelle ; values=Valeurs/choix ; place=Lieu/moment marquant ; culture=Culture/expérience artistique ; intimacy=Corps/intimité ; other=Autre seulement si aucune catégorie précédente ne convient. L'intensité est notée de 1 à 10. La valence va de -5 (très douloureux/négatif) à +5 (très positif), 0 étant neutre.\n
Réponds UNIQUEMENT par ce JSON :\n{"acceptMemory":true,"memory":{"title":"","essence":"","category":"family|friendship|love|personal|learning|pride|hardship|conflict|values|place|culture|intimacy|other","intensity":0,"valence":0,"identityImpact":0,"relationImpact":0,"novelty":0,"themes":[],"emotions":[],"people":[],"places":[],"relatedIds":[]},"spirit":{"summary":"","traits":{"curiosite":50,"autonomie":50,"sociabilite":50,"empathie":50,"sensibilite":50,"affirmation":50,"joueur":50,"ouverture":50,"prudence":50,"resilience":50},"values":[],"tastes":[],"aversions":[],"attachments":[],"speech":{"tone":"","rhythm":"","habits":[]},"temperament":{"family":"calme|joie|complice|tendre|desir|triste|inquiet|colere|retrait|curieux","level":2,"why":""},"selfNarrative":""},"constellations":[{"name":"","meaning":"","strength":0,"memoryIds":[]}]}\n
Pour values/tastes/aversions/attachments, chaque élément est {"name":"","weight":0,"why":"","sourceIds":[]}. relatedIds et memoryIds doivent reprendre uniquement des IDs réellement fournis. Aucun diagnostic médical. Aucun trait basé sur le sexe, le genre ou l'apparence. Français.`;
    const prior=allMemoryJson(m);
    const newMemory={id:candidate.id,date:isoDay(candidate.ts),period:candidate.period,title:candidate.title,description:candidate.description,source:candidate.source};
    /* En vécu automatique, la pré-analyse peut fournir une catégorie indicative.
       En biographie manuelle, aucune catégorie utilisateur n'est envoyée : Gemini classe seul. */
    if(opt.auto&&candidate.category)newMemory.category=candidate.category;
    const payload={mode:opt.auto?'lived-auto':'biographical-manual',identity:identityForMind(c),timeline:{birthDate:isoDay(m.birthDate),awakenedAt:Number(m.awakenedAt)?new Date(m.awakenedAt).toISOString():null},
      existingSpirit:m.spirit||defaultSpirit(),existingMemories:JSON.parse(prior),newMemory,livedContext:opt.context||'',memoryHandling:{style:'autobiographical-memory',onSensitive:'reformulate-gently-do-not-block',preserveMeaning:true}};
    let parsed=null,o=null,aiError='';
    try{parsed=await callMindJson(sys,payload);o=parsed&&parsed.data}catch(e){aiError=String(e&&e.message||e)}
    if(!o||o.acceptMemory===false)return fallbackMemoryAcceptance(c,m,candidate,opt,aiError||'memory-reframed-locally');
    candidate.analysisRepair=!!parsed.repaired;
    candidate.title=clean(o.memory&&o.memory.title||candidate.title,100);candidate.category=CATEGORIES.some(x=>x[0]===String(o.memory&&o.memory.category))?String(o.memory.category):(CATEGORIES.some(x=>x[0]===candidate.category)?candidate.category:'personal');
    candidate.analysis=normalizeAnalysis(o.memory);if(!candidate.analysis.essence)candidate.analysis.essence=clean(candidate.description,420);
    if(!candidate.analysis.intensity)candidate.analysis.intensity=5;
    assignStarPlacement(m,candidate);m.memories.push(candidate);m.memories.sort((a,b)=>(a.ts||0)-(b.ts||0));
    const proposedSpirit=normalizeSpirit(o.spirit,m.memories.length);
    if(candidate.source==='biographical'&&!Number(m.awakenedAt)){m.spirit=proposedSpirit;m.coreSpirit=copy(proposedSpirit)}else m.spirit=stabilizeLivedSpirit(c,m,proposedSpirit);
    m.constellations=normalizeConstellations(o.constellations,m.memories.map(x=>x.id));m.lastIntegratedAt=Date.now();
    rebuildLinks(m);syncLegacyTastes(c);await saveContacts();
    return{accepted:true,memory:candidate,spirit:m.spirit};
  }

  function periodFor(ts){const h=new Date(ts).getHours();return h<6?'nuit':h<12?'matin':h<18?'apres-midi':h<22?'soiree':'nuit'}
  async function addManualMemory(c,data){
    const ts=parseDay(data.date);if(!ts)throw new Error('date invalide');const min=manualMinTs(c),max=manualMaxTs(c);
    if(ts<min)throw new Error('un souvenir ne peut pas être antérieur à ses 1 an');
    if(ts>max)throw new Error('cette date appartient à la période d’éveil : le vécu post-éveil est écrit uniquement par Holophone');
    const mem={id:'mc'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),ts,period:data.period||'journee',title:clean(data.title,100),description:clean(data.description,5000),category:'',source:'biographical',createdAt:Date.now(),immutable:true,analysis:{}};
    if(!mem.title||mem.description.length<8)throw new Error('titre et description requis');return integrateCandidate(c,mem,{auto:false});
  }
  function recentAutoContext(conv,m){
    const after=Number(m.lastAutoMessageTs)||0;const rows=(conv&&conv.msgs||[]).filter(x=>x&&x.ts>after&&(x.w==='v'||x.w==='character')&&x.t).slice(-12);
    return{rows,text:rows.map(x=>(x.w==='v'?uName(C()):characterName(C()))+' : '+clean(x.t,650)).join('\n')};
  }
  async function autoScan(c,conv){
    const m=ensureMind(c);if(!c||!conv||conv.mindArchived||Date.now()-Number(m.lastAutoScanTs||0)<AUTO_MIN_GAP)return{ok:true,skipped:true};
    const rc=recentAutoContext(conv,m);if(rc.rows.length<AUTO_MIN_MESSAGES)return{ok:true,skipped:true};
    m.lastAutoScanTs=Date.now();m.lastAutoMessageTs=Math.max(...rc.rows.map(x=>Number(x.ts)||0));await saveContacts();
    if(!(API&&API.key))return{ok:false,skipped:true};
    const mem={id:'mv'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),ts:Math.max(...rc.rows.map(x=>Number(x.ts)||Date.now())),period:periodFor(Date.now()),title:'Moment vécu',description:'',category:'personal',source:'lived',createdAt:Date.now(),immutable:true,analysis:{}};
    const sys=`Tu observes un échange récent entre deux adultes dans Holophone. Décide s'il contient UN moment qui mérite de devenir un souvenir durable de la persona : découverte importante, lien affectif, conflit, décision, peur, fierté, expérience marquante, goût réellement révélé. Le bavardage ordinaire, les répétitions et la simple politesse ne deviennent pas des souvenirs. Réponds UNIQUEMENT par {"keep":false} ou {"keep":true,"title":"...","description":"résumé factuel de ce qui a réellement été vécu, sans invention","category":"family|friendship|love|personal|learning|pride|hardship|conflict|values|place|culture|intimacy|other"}.`;
    try{
      const raw=await callModel(sys,[{role:'user',content:rc.text}],null,null,undefined,{think:0});const o=safeJson(raw);if(!o||o.keep!==true)return{ok:true,kept:false};
      mem.title=clean(o.title,100)||'Moment vécu';mem.description=clean(o.description,5000);mem.category=CATEGORIES.some(x=>x[0]===o.category)?o.category:'personal';if(mem.description.length<8)return{ok:true,kept:false};
      const r=await integrateCandidate(c,mem,{auto:true,context:rc.text});return{ok:true,kept:!!r.accepted};
    }catch(e){return{ok:false,error:String(e&&e.message||e)}}
  }

  /* --------------------- constellation canvas --------------------- */
  let screenBuilt=false,view=null,syn=null,anim=0,ambientPlaying='',ambientLocalAudio=null,ambientIndex=0;
  const AMBIENT_TRACKS=[
    {id:'constellations-of-mind',name:'Constellations of mind',src:'audio/esprit/constellations-of-mind.mp3'},
    {id:'drifting-light',name:'Drifting light',src:'audio/esprit/drifting-light.mp3'},
    {id:'floating-constellations-of-memories',name:'Floating Constellations of Memories',src:'audio/esprit/floating-constellations-of-memories.mp3'},
    {id:'floating-in-memories',name:'Floating in memories',src:'audio/esprit/floating-in-memories.mp3'},
    {id:'peaceful-dreams',name:'Peaceful Dreams',src:'audio/esprit/peaceful-dreams.mp3'},
    {id:'starry-recollections',name:'Starry Recollections',src:'audio/esprit/starry-recollections.mp3'},
    {id:'swimming-in-space',name:'Swimming In space',src:'audio/esprit/swimming-in-space.mp3'}
  ];
  function injectCss(){if($q('#h400Style'))return;const s=document.createElement('style');s.id='h400Style';s.textContent=`
#app.h400-mind-fullscreen{padding-top:max(1px,env(safe-area-inset-top))!important;padding-bottom:max(7px,env(safe-area-inset-bottom))!important}
#app.h400-mind-fullscreen>#perfbar,#app.h400-mind-fullscreen>.status{display:none!important}
#app.h400-mind-fullscreen #screenPersona{flex:1!important;min-height:0!important}
#screenPersona{--mind:#4bd9ff;--mind2:#168dff;--mindDim:#16445b;background:#010307!important;color:#dff8ff}
#screenPersona{position:relative}
#screenPersona>.title{position:absolute;left:0;right:0;top:18px;z-index:8;height:58px;padding:10px 56px 8px 16px;font-size:28px;border-bottom:0!important;background:transparent!important;pointer-events:none;text-shadow:0 0 11px rgba(255,255,255,.11)}\n#screenPersona>.title small{display:none!important}\n#screenPersona>.title .iconbtn{pointer-events:auto;right:14px}
#screenPersona .h400-shell{flex:1;min-height:0;display:flex;flex-direction:column;background:#010307;position:relative;overflow:hidden}
#screenPersona .h400-neural{height:168px;flex:0 0 168px;/* 4.4.4: hauteur conservée, bandeau simplement remonté */position:relative;border-bottom:1px solid rgba(75,217,255,.22);background:radial-gradient(ellipse at 50% 18%,rgba(18,92,138,.34),transparent 72%),radial-gradient(ellipse at 50% 82%,rgba(10,58,92,.22),transparent 70%),#010409;overflow:hidden}
#screenPersona .h400-neural canvas{position:absolute;inset:0;width:100%;height:100%}
#screenPersona .h400-neuraltext{position:absolute;left:14px;right:14px;bottom:12px;text-align:center;font-family:'Share Tech Mono',monospace;font-size:10.8px;line-height:1.42;letter-spacing:.04em;color:#8eeaff;text-shadow:0 0 9px rgba(75,217,255,.58);pointer-events:none}
#screenPersona .h400-space{position:relative;flex:1;min-height:0;overflow:hidden;touch-action:none;background:radial-gradient(circle at 50% 50%,rgba(242,203,73,.045),transparent 22%),radial-gradient(circle at center,rgba(12,72,110,.08),transparent 31%),#000205}
#screenPersona .h400-space canvas{position:absolute;inset:0;width:100%;height:100%}
#screenPersona .h400-toolbar{position:absolute;left:12px;right:12px;top:11px;z-index:4;display:flex;gap:10px;align-items:center;pointer-events:none}
#screenPersona .h400-toolbar button,#screenPersona .h400-toolbar .badge{pointer-events:auto;border:0!important;background:transparent!important;color:#ddb66d!important;font-family:'Share Tech Mono',monospace;font-size:11px;padding:4px 5px;letter-spacing:.08em;box-shadow:none!important;display:inline-flex;align-items:center;justify-content:center;min-width:34px;position:relative;text-shadow:0 0 7px rgba(237,194,106,.30),0 0 14px rgba(237,194,106,.10)}
#screenPersona .h400-toolbar button::after,#screenPersona .h400-toolbar .badge::after,#screenPersona .h400-add::after{content:attr(data-shine);position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;color:transparent;background-image:linear-gradient(108deg,transparent 0%,transparent 36%,rgba(255,250,224,.98) 49%,transparent 62%,transparent 100%);background-size:260% 100%;background-position:190% 50%;-webkit-background-clip:text;background-clip:text;animation:h400GoldSweep 5.8s linear infinite;text-shadow:none}
#screenPersona .h400-toolbar .spacer{flex:1}
#screenPersona .h400-ctl .ico{display:block;font-size:1.9em;line-height:1;transform:translateY(-.5px)}
#screenPersona .h400-home .ico,#screenPersona .h400-ambient .ico,#screenPersona .h400-cfg .ico{font-size:2.05em}
#screenPersona .h400-zoom{font-size:12px;min-width:48px;text-align:center}
#screenPersona .h400-ambient.on{filter:drop-shadow(0 0 8px rgba(241,211,148,.42))}
#screenPersona .h400-add{position:absolute;left:50%;bottom:30px;transform:translateX(-50%);z-index:5;border:0!important;background:transparent!important;color:#ddb66d!important;padding:0;font-family:'Share Tech Mono',monospace;font-size:13.5px;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap;text-shadow:0 0 7px rgba(237,194,106,.30),0 0 14px rgba(237,194,106,.10)}
#screenPersona .h400-add:disabled{opacity:.35}
.h400-flash{animation:h400Flash 1.3s ease-out}@keyframes h400Flash{0%{filter:brightness(2.8)}100%{filter:none}}
@keyframes h400GoldSweep{0%{background-position:190% 50%}100%{background-position:-25% 50%}}
.h400-modal{position:fixed;inset:0;z-index:200;background:rgba(0,2,6,.93);display:flex;align-items:center;justify-content:center;padding:14px}.h400-card{width:min(520px,100%);max-height:92vh;overflow:auto;border:1px solid rgba(75,217,255,.55);background:#02070c;padding:14px;box-shadow:0 0 28px rgba(75,217,255,.16);color:#dff8ff}.h400-card h3{font:600 18px 'Rajdhani';letter-spacing:.08em;color:#78e6ff;margin-bottom:4px}.h400-card .sub{font:10px 'Share Tech Mono';color:#5ba8bc;margin-bottom:12px}.h400-card label{display:block;margin:11px 0 4px;font:10px 'Share Tech Mono';letter-spacing:.08em;color:#64d9f6;text-transform:uppercase}.h400-card input,.h400-card textarea,.h400-card select{width:100%;background:#010409;border:1px solid #17445a;color:#e0faff;padding:9px;font:14px 'Rajdhani'}.h400-card textarea{min-height:120px;resize:vertical}.h400-row{display:flex;gap:8px}.h400-row>*{flex:1}.h400-actions{display:flex;gap:8px;margin-top:13px}.h400-actions button{flex:1;padding:10px;border:1px solid #2d748f;background:#061019;color:#7ee9ff;font:11px 'Share Tech Mono'}.h400-actions button.primary{border-color:#4bd9ff;box-shadow:0 0 11px rgba(75,217,255,.16)}
.h400-cal{margin-top:6px;border:1px solid #153746;background:#010409;padding:8px}.h400-calhead{display:flex;align-items:center;gap:6px;margin-bottom:7px}.h400-calhead button{width:34px;height:30px;flex:0 0 34px;border:1px solid #17445a;background:#04101a;color:#6bdfff}.h400-calhead select{height:30px;border:1px solid #17445a;background:#04101a;color:#87e9ff;font:11px 'Share Tech Mono';padding:0 5px}.h400-calmonth{flex:1;min-width:0}.h400-calyear{flex:0 0 82px}.h400-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}.h400-grid span,.h400-grid button{height:31px;border:0;background:transparent;color:#5d8997;font:10px 'Share Tech Mono'}.h400-grid button{border:1px solid rgba(36,92,112,.28);color:#bfefff}.h400-grid button.sel{border-color:#4bd9ff;background:#06212f;color:#fff;box-shadow:0 0 8px rgba(75,217,255,.35)}.h400-grid button:disabled{opacity:.2}.h400-msg{min-height:18px;margin-top:8px;font:10px 'Share Tech Mono';color:#74e2ff}
.h400-star-title{position:fixed;z-index:210;max-width:min(320px,78vw);padding:12px 18px 11px;border:0;border-radius:999px;background:radial-gradient(circle at 18% 35%,rgba(255,255,255,.2),transparent 28%),radial-gradient(circle at 77% 30%,rgba(143,220,255,.16),transparent 32%),radial-gradient(circle at 55% 72%,rgba(255,255,255,.08),transparent 38%),linear-gradient(135deg,rgba(255,255,255,.12),rgba(122,196,255,.08));backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:#eefbff;font:13px 'Share Tech Mono';text-align:center;box-shadow:0 0 24px rgba(120,206,255,.12),inset 0 0 28px rgba(255,255,255,.05);pointer-events:none;opacity:0;animation:h400CloudIn .32s ease forwards,h400CloudDrift 6.8s ease-in-out infinite}
.h400-star-title .ttl{font:600 13px 'Rajdhani';letter-spacing:.08em;color:#f5fbff;text-shadow:0 0 10px rgba(210,242,255,.22)}
.h400-star-title .dt{margin-top:2px;font:10px 'Share Tech Mono';letter-spacing:.08em;color:#cfeeff;opacity:.86}
.h400-star-title.out{animation:h400CloudOut .55s ease forwards}
@keyframes h400CloudIn{0%{opacity:0;transform:translateY(8px) scale(.96)}100%{opacity:1;transform:translateY(0) scale(1)}}
@keyframes h400CloudOut{0%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(-8px) scale(.97)}}
@keyframes h400CloudDrift{0%,100%{filter:drop-shadow(0 0 10px rgba(167,231,255,.08));transform:translate3d(0,0,0)}50%{filter:drop-shadow(0 0 14px rgba(167,231,255,.16));transform:translate3d(4px,-3px,0)}}
`;
    document.head.appendChild(s)}

  function buildScreen(){
    if(screenBuilt)return;injectCss();const sc=$q('#screenPersona'),body=$q('#perBody'),msg=$q('#perMsg');if(!sc||!body)return;
    body.className='h400-shell';body.innerHTML='';body.style.cssText='';if(msg)msg.style.display='none';
    const neural=document.createElement('div');neural.className='h400-neural';const nc=document.createElement('canvas');const nt=document.createElement('div');nt.className='h400-neuraltext';nt.textContent="C'est ici que vous pouvez implémenter à votre persona des souvenirs pour qu'elle se construise elle-même une personnalité.";neural.append(nc,nt);
    const space=document.createElement('div');space.className='h400-space';const cv=document.createElement('canvas');space.appendChild(cv);
    const tb=document.createElement('div');tb.className='h400-toolbar';const home=document.createElement('button');home.className='h400-ctl h400-home';home.innerHTML='<span class="ico">⌖</span>';home.dataset.shine='⌖';home.title='Recentrer la vue';const z=document.createElement('span');z.className='badge h400-ctl h400-zoom';z.textContent='100%';z.dataset.shine='100%';const sp=document.createElement('span');sp.className='spacer';const gen=document.createElement('button');gen.className='h400-ctl h400-gen';gen.innerHTML='<span class="ico">✦</span>';gen.dataset.shine='✦';gen.title='Créer un passé cohérent';const amb=document.createElement('button');amb.className='h400-ambient h400-ctl';amb.innerHTML='<span class="ico">♫</span>';amb.dataset.shine='♫';amb.title='Ambiance';const cfg=document.createElement('button');cfg.className='h400-ctl h400-cfg';cfg.innerHTML='<span class="ico">⚙</span>';cfg.dataset.shine='⚙';cfg.title="Réglages de l'ambiance";tb.append(home,z,sp,gen,amb,cfg);space.appendChild(tb);
    const add=document.createElement('button');add.className='h400-add';add.textContent='Ajouter un Souvenir';add.dataset.shine='Ajouter un Souvenir';space.appendChild(add);body.append(neural,space);
    view={sc,body,neural,nc,nt,space,cv,tb,home,z,gen,amb,cfg,add,ctx:cv.getContext('2d'),cam:{x:0,y:0,zoom:1},drag:null,pinch:null,stars:[],focusId:''};syn={canvas:nc,ctx:nc.getContext('2d'),nodes:[],pulse:0};
    home.onclick=()=>{view.cam.x=0;view.cam.y=0;view.cam.zoom=1;view.focusId='';ensureMind(C()).camera.zoom=1;drawMind()};
    gen.onclick=()=>openOriginGenerator();add.onclick=()=>openMemoryModal();cfg.onclick=()=>openAmbientModal();amb.onclick=()=>toggleAmbient();
    bindCanvas();screenBuilt=true;
  }
  function resizeCanvas(cv){const r=cv.getBoundingClientRect(),d=Math.max(1,Math.min(2,window.devicePixelRatio||1));const w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}return{w,h,d}}
  function starWorld(mem,m){const p=memoryLayout(m||ensureMind(C())).get(mem.id);return p||{x:0,y:0,r:0,a:0}}
  function starColor(mem){const a=mem.analysis||{},i=intensity10(a.intensity),hue=200+Math.max(-3,Math.min(3,Math.round((i-5.5)*1.2))),sat=54+i*2.7,light=55+i*1.9;return`hsl(${hue} ${sat}% ${light}%)`}
  function ensureSpaceDust(){
    if(view&&Array.isArray(view.dust)&&view.dust.length)return view.dust;
    const count=280;
    view.dust=Array.from({length:count},(_,i)=>({
      u:(hash('dustu'+i)%10000)/10000,
      v:(hash('dustv'+i)%10000)/10000,
      depth:.25+((hash('dustd'+i)%1000)/1000)*.95,
      r:.35+((hash('dustr'+i)%1000)/1000)*1.55,
      tw:(hash('dustt'+i)%1000)/1000,
      drift:(((hash('dustm'+i)%1000)/1000)-.5)*.75
    }));
    return view.dust;
  }
  function ensureShootingStars(){
    if(view&&Array.isArray(view.shootingStars)&&view.shootingStars.length)return view.shootingStars;
    view.shootingStars=Array.from({length:4},(_,i)=>({
      x0:.08+((hash('shootx'+i)%1000)/1000)*.78,
      y0:.10+((hash('shooty'+i)%1000)/1000)*.44,
      dx:.12+((hash('shootdx'+i)%1000)/1000)*.24,
      dy:.05+((hash('shootdy'+i)%1000)/1000)*.12,
      len:54+((hash('shootl'+i)%1000)/1000)*42,
      dur:820+((hash('shootdur'+i)%1000)/1000)*760,
      period:9800+((hash('shootp'+i)%1000)/1000)*8600,
      offset:(hash('shooto'+i)%1000)/1000*9000
    }));
    return view.shootingStars;
  }
  function drawMind(){if(!view)return;const c=C(),m=ensureMind(c),R=resizeCanvas(view.cv),g=view.ctx,d=R.d;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,R.w,R.h);g.save();g.scale(d,d);const W=R.w/d,Hh=R.h/d,cx=W/2-view.cam.x*view.cam.zoom,cy=Hh/2-view.cam.y*view.cam.zoom,z=view.cam.zoom;view.stars=[];
    const t=Date.now()/1000;
    g.fillStyle='rgba(255,255,255,.018)';g.fillRect(0,0,W,Hh);
    for(const d0 of ensureSpaceDust()){
      const layer=.04+.18*d0.depth;
      let px=(d0.u*W*2 - view.cam.x*layer + Math.sin(t*.08+d0.tw*7)*14*d0.depth)%(W*2);
      let py=(d0.v*Hh*2 - view.cam.y*layer + Math.cos(t*.07+d0.tw*9)*10*d0.depth)%(Hh*2);
      if(px<0)px+=W*2;if(py<0)py+=Hh*2;
      if(px>W||py>Hh)continue;
      const tw=.45+.55*((Math.sin(t*(.35+d0.depth*.7)+d0.tw*10)+1)/2);
      g.save();g.globalAlpha=.12+.35*tw*d0.depth;if(d0.r>1.05){g.shadowColor='rgba(255,255,255,.25)';g.shadowBlur=5*d0.depth}g.fillStyle='rgba(255,255,255,.92)';g.beginPath();g.arc(px,py,d0.r,0,Math.PI*2);g.fill();g.restore();
    }
    for(const sh of ensureShootingStars()){
      const local=(Date.now()+sh.offset)%sh.period;
      if(local>sh.dur)continue;
      const p=local/sh.dur,fade=Math.sin(p*Math.PI)*.34;
      const x=W*(sh.x0+sh.dx*p),y=Hh*(sh.y0+sh.dy*p),tx=x-sh.len,ty=y-sh.len*.48;
      g.save();
      const grad=g.createLinearGradient(tx,ty,x,y);
      grad.addColorStop(0,'rgba(255,238,196,0)');
      grad.addColorStop(.45,'rgba(255,227,156,'+(fade*.42)+')');
      grad.addColorStop(1,'rgba(255,250,236,'+fade+')');
      g.strokeStyle=grad;g.lineWidth=1.25;g.lineCap='round';g.shadowColor='rgba(255,225,158,'+(fade*.9)+')';g.shadowBlur=8;
      g.beginPath();g.moveTo(tx,ty);g.lineTo(x,y);g.stroke();
      g.restore();
    }
    const pos=memoryLayout(m);
    g.lineCap='round';for(const l of m.links||[]){const a=pos.get(l.a),b=pos.get(l.b);if(!a||!b)continue;const ax=cx+a.x*z,ay=cy+a.y*z,bx=cx+b.x*z,by=cy+b.y*z,margin=58;const av=ax>=-margin&&ax<=W+margin&&ay>=-margin&&ay<=Hh+margin,bv=bx>=-margin&&bx<=W+margin&&by>=-margin&&by<=Hh+margin;if(!(av||bv))continue;const st=clamp(l.strength,0,100),focused=!view.focusId||l.a===view.focusId||l.b===view.focusId,near=z>=.72?1:(z>=.3?.78:.58),alpha=(.09+st/390)*near*(focused?1:.18),core=(.62+st/74)*(z>=.72?1:Math.max(.58,z*1.4))*(focused?1:.72);g.save();g.shadowColor='rgba(58,207,255,.6)';g.shadowBlur=(4+st/22)*(z>=.72?1:.7);g.strokeStyle=`rgba(46,183,244,${alpha*.28})`;g.lineWidth=core*3.1;g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();g.shadowBlur=0;g.strokeStyle=`rgba(104,222,255,${alpha})`;g.lineWidth=core;g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();g.restore()}
    const sunPulse=1+Math.sin(Date.now()/680)*.13;g.save();const outer=34*sunPulse,coreSun=10.5*sunPulse;let sun=g.createRadialGradient(cx,cy,0,cx,cy,outer);sun.addColorStop(0,'rgba(255,252,216,.99)');sun.addColorStop(.15,'rgba(255,232,148,.96)');sun.addColorStop(.46,'rgba(255,201,74,.62)');sun.addColorStop(1,'rgba(255,201,74,0)');g.fillStyle=sun;g.beginPath();g.arc(cx,cy,outer,0,Math.PI*2);g.fill();g.globalAlpha=1;g.shadowColor='rgba(255,213,108,.76)';g.shadowBlur=22;g.fillStyle='#fff9da';g.beginPath();g.arc(cx,cy,coreSun,0,Math.PI*2);g.fill();g.restore();g.font='10px Share Tech Mono';g.textAlign='center';g.fillStyle='rgba(255,225,142,.88)';g.fillText("Aujourd'hui",cx,cy+42);
    for(const mem of m.memories){const p=pos.get(mem.id),sx=cx+p.x*z,sy=cy+p.y*z;if(sx<-70||sx>W+70||sy<-70||sy>Hh+70)continue;const a=mem.analysis||{},it=intensity10(a.intensity),phase=(hash(mem.id)%997)/997*Math.PI*2,slow=(Math.sin(t*(1.7+it*.06)+phase)+1)/2,fast=(Math.sin(t*(5.8+it*.18)+phase*1.7)+1)/2,tw=.62+.25*slow+.13*fast,scale=Math.max(.70,Math.min(1.35,z)),selected=view.focusId===mem.id?1.22:1,core=(2.8+it*.98)*scale*selected,halo=core*(2.6+1.1*tw),col=starColor(mem);g.save();const grd=g.createRadialGradient(sx,sy,0,sx,sy,halo);grd.addColorStop(0,'rgba(255,255,255,'+(.93+.07*tw)+')');grd.addColorStop(.11,'rgba(217,244,255,.95)');grd.addColorStop(.34,col);grd.addColorStop(1,'rgba(0,0,0,0)');g.globalAlpha=.34+.44*tw;g.fillStyle=grd;g.beginPath();g.arc(sx,sy,halo,0,Math.PI*2);g.fill();g.globalAlpha=.82+.18*tw;g.shadowColor=col;g.shadowBlur=10+it*2.1;g.fillStyle='#f1fbff';g.beginPath();g.arc(sx,sy,core*.48,0,Math.PI*2);g.fill();if(tw>.87){const ray=core*(1.55+(tw-.87)*10);g.strokeStyle='rgba(214,244,255,'+((tw-.85)*3.2)+')';g.globalAlpha=(tw-.85)*3.3;g.lineWidth=.7;g.beginPath();g.moveTo(sx-ray,sy);g.lineTo(sx+ray,sy);g.moveTo(sx,sy-ray);g.lineTo(sx,sy+ray);g.stroke()}g.restore();view.stars.push({mem,x:sx,y:sy,r:Math.max(16,halo*.74)})}
    g.restore();view.z.textContent=Math.round(view.cam.zoom*100)+'%';view.z.dataset.shine=view.z.textContent;
  }
  function nearestStar(x,y){let best=null,bd=999;for(const s of view.stars){const d=Math.hypot(x-s.x,y-s.y);if(d<s.r&&d<bd){best=s;bd=d}}return best}
  function showStarTitle(mem,sx,sy){const old=$q('.h400-star-title');if(old)old.remove();if(view&&view.cloudTimer)clearTimeout(view.cloudTimer);const x=document.createElement('div');x.className='h400-star-title';const ttl=document.createElement('div');ttl.className='ttl';ttl.textContent=mem.title||'Souvenir';const dt=document.createElement('div');dt.className='dt';dt.textContent=dateFr(mem.ts);x.append(ttl,dt);x.style.left='0px';x.style.top='0px';x.style.visibility='hidden';document.body.appendChild(x);const r=x.getBoundingClientRect(),pad=12;let left=(Number(sx)||window.innerWidth/2)+16,top=(Number(sy)||window.innerHeight/2)-14;if(left+r.width>window.innerWidth-pad)left=Math.max(pad,(Number(sx)||window.innerWidth/2)-r.width-16);if(top+r.height>window.innerHeight-pad)top=Math.max(pad,(Number(sy)||window.innerHeight/2)-r.height-16);if(top<pad)top=Math.min(window.innerHeight-r.height-pad,(Number(sy)||window.innerHeight/2)+16);x.style.left=Math.round(left)+'px';x.style.top=Math.round(top)+'px';x.style.visibility='';view.cloudTimer=setTimeout(()=>{x.classList.add('out');setTimeout(()=>x.remove(),620)},3600)}
  function bindCanvas(){const el=view.space,pointers=new Map();let moved=false;
    const rectInfo=()=>view.cv.getBoundingClientRect();
    const beginPinch=()=>{if(pointers.size<2){view.pinch=null;return}const pts=[...pointers.values()].slice(0,2),r=rectInfo(),mx=(pts[0].x+pts[1].x)/2-r.left-r.width/2,my=(pts[0].y+pts[1].y)/2-r.top-r.height/2;view.pinch={dist:Math.max(8,Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)),zoom:view.cam.zoom,worldX:view.cam.x+mx/view.cam.zoom,worldY:view.cam.y+my/view.cam.zoom};view.drag=null;moved=true};
    el.addEventListener('pointerdown',e=>{if(e.target!==view.cv)return;try{el.setPointerCapture(e.pointerId)}catch(_){}pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){view.drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:view.cam.x,cy:view.cam.y};moved=false}else beginPinch()});
    el.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size>=2){if(!view.pinch)beginPinch();const pts=[...pointers.values()].slice(0,2),r=rectInfo(),dist=Math.max(8,Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)),nz=clamp(view.pinch.zoom*dist/view.pinch.dist,.08,4),mx=(pts[0].x+pts[1].x)/2-r.left-r.width/2,my=(pts[0].y+pts[1].y)/2-r.top-r.height/2;view.cam.zoom=nz;view.cam.x=view.pinch.worldX-mx/nz;view.cam.y=view.pinch.worldY-my/nz;ensureMind(C()).camera.zoom=nz;drawMind();return}if(!view.drag||view.drag.id!==e.pointerId)return;const dx=e.clientX-view.drag.x,dy=e.clientY-view.drag.y;if(Math.abs(dx)+Math.abs(dy)>6)moved=true;view.cam.x=view.drag.cx-dx/view.cam.zoom;view.cam.y=view.drag.cy-dy/view.cam.zoom;drawMind()});
    const up=e=>{const wasSingle=pointers.size===1&&pointers.has(e.pointerId);pointers.delete(e.pointerId);if(wasSingle&&!moved){const r=rectInfo(),sx=e.clientX-r.left,sy=e.clientY-r.top,s=nearestStar(sx,sy);view.focusId=s?s.mem.id:'';if(s)showStarTitle(s.mem,e.clientX,e.clientY);drawMind()}view.pinch=null;if(pointers.size===1){const [id,p]=[...pointers.entries()][0];view.drag={id,x:p.x,y:p.y,cx:view.cam.x,cy:view.cam.y};moved=true}else view.drag=null};
    el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
    el.addEventListener('wheel',e=>{if(e.target!==view.cv)return;e.preventDefault();const old=view.cam.zoom,nz=clamp(old*Math.exp(-e.deltaY*.0014),.08,4);const r=view.cv.getBoundingClientRect(),mx=e.clientX-r.left-r.width/2,my=e.clientY-r.top-r.height/2;view.cam.x+=mx*(1/old-1/nz);view.cam.y+=my*(1/old-1/nz);view.cam.zoom=nz;ensureMind(C()).camera.zoom=nz;drawMind()},{passive:false});
    el.addEventListener('dblclick',e=>{if(e.target===view.cv){view.cam.x=view.cam.y=0;view.cam.zoom=1;drawMind()}});
  }

  function synInit(){if(!syn)return;const R=resizeCanvas(syn.canvas),W=R.w/R.d,H=R.h/R.d;if(syn.nodes.length)return;syn.nodes=Array.from({length:260},(_,i)=>({x:(hash('sx'+i)%10000)/10000*W,y:(hash('sy'+i)%10000)/10000*H,vx:(((hash('svx'+i)%1000)/1000)-.5)*.08,vy:(((hash('svy'+i)%1000)/1000)-.5)*.08,p:(hash('sp'+i)%1000)/1000}));}
  function drawSyn(){if(!syn)return;synInit();const R=resizeCanvas(syn.canvas),g=syn.ctx,d=R.d,W=R.w/d,H=R.h/d,animate=!(THEME&&THEME.scanLines===false&&THEME.avatarLines===false);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,R.w,R.h);g.save();g.scale(d,d);for(const n of syn.nodes){if(animate){n.x+=n.vx;n.y+=n.vy;if(n.x<0||n.x>W)n.vx*=-1;if(n.y<0||n.y>H)n.vy*=-1}}
    for(let i=0;i<syn.nodes.length;i++){const a=syn.nodes[i];for(let j=i+1;j<syn.nodes.length;j++){const b=syn.nodes[j],dd=Math.hypot(a.x-b.x,a.y-b.y);if(dd>52)continue;const pulse=(Math.sin(Date.now()/360+a.p*9)+1)/2;g.strokeStyle=`rgba(56,197,255,${(1-dd/52)*(.05+.075*pulse)+(syn.pulse>0?.12:0)})`;g.lineWidth=.5;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke()}}
    for(const n of syn.nodes){const pulse=(Math.sin(Date.now()/420+n.p*12)+1)/2;g.fillStyle=`rgba(91,221,255,${.22+.5*pulse+(syn.pulse>0?.24:0)})`;g.beginPath();g.arc(n.x,n.y,.7+1.1*pulse,0,Math.PI*2);g.fill()}
    if(syn.pulse>0)syn.pulse=Math.max(0,syn.pulse-.035);g.restore()}
  function loop(){const active=!!(view&&view.sc&&!view.sc.classList.contains('hide'));const app=$q('#app');if(app)app.classList.toggle('h400-mind-fullscreen',active);if(active){drawMind();drawSyn()}anim=requestAnimationFrame(loop)}
  function fireNeural(){if(syn){syn.pulse=1;view&&view.neural.classList.remove('h400-flash');void view.neural.offsetWidth;view.neural.classList.add('h400-flash')}}

  /* --------------------- calendrier et formulaires --------------------- */
  function modalCard(title,sub){const root=document.createElement('div');root.className='h400-modal';const card=document.createElement('div');card.className='h400-card';card.innerHTML='<h3>'+title+'</h3><div class="sub">'+sub+'</div>';root.appendChild(card);document.body.appendChild(root);return{root,card}}
  function makeCalendar(parent,min,max,onPick){let selected=max,cur=new Date(max);cur.setDate(1);const box=document.createElement('div');box.className='h400-cal';parent.appendChild(box);
    const minD=new Date(min),maxD=new Date(max),months=['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
    const monthAllowed=(y,mo)=>{const a=new Date(y,mo,1,12).getTime(),b=new Date(y,mo+1,0,12).getTime();return !(b<min||a>max)};
    const clampMonth=()=>{if(cur.getFullYear()<minD.getFullYear()||(cur.getFullYear()===minD.getFullYear()&&cur.getMonth()<minD.getMonth()))cur=new Date(minD.getFullYear(),minD.getMonth(),1,12);if(cur.getFullYear()>maxD.getFullYear()||(cur.getFullYear()===maxD.getFullYear()&&cur.getMonth()>maxD.getMonth()))cur=new Date(maxD.getFullYear(),maxD.getMonth(),1,12)};
    const render=()=>{clampMonth();box.innerHTML='';const hd=document.createElement('div');hd.className='h400-calhead';const p=document.createElement('button');p.textContent='‹';p.title='Mois précédent';const ms=document.createElement('select');ms.className='h400-calmonth';months.forEach((name,mo)=>{const o=document.createElement('option');o.value=mo;o.textContent=name;o.disabled=!monthAllowed(cur.getFullYear(),mo);if(mo===cur.getMonth())o.selected=true;ms.appendChild(o)});const ys=document.createElement('select');ys.className='h400-calyear';for(let y=minD.getFullYear();y<=maxD.getFullYear();y++){const o=document.createElement('option');o.value=y;o.textContent=String(y);if(y===cur.getFullYear())o.selected=true;ys.appendChild(o)}const n=document.createElement('button');n.textContent='›';n.title='Mois suivant';hd.append(p,ms,ys,n);box.appendChild(hd);const grid=document.createElement('div');grid.className='h400-grid';['L','M','M','J','V','S','D'].forEach(x=>{const s=document.createElement('span');s.textContent=x;grid.appendChild(s)});const first=(cur.getDay()+6)%7;for(let i=0;i<first;i++)grid.appendChild(document.createElement('span'));const y=cur.getFullYear(),mo=cur.getMonth(),days=new Date(y,mo+1,0).getDate();for(let d=1;d<=days;d++){const ts=new Date(y,mo,d,12).getTime(),bt=document.createElement('button');bt.textContent=d;bt.disabled=ts<min||ts>max;if(isoDay(ts)===isoDay(selected))bt.classList.add('sel');bt.onclick=()=>{selected=ts;onPick(ts);render()};grid.appendChild(bt)}box.appendChild(grid);p.onclick=()=>{cur.setMonth(cur.getMonth()-1);render()};n.onclick=()=>{cur.setMonth(cur.getMonth()+1);render()};ms.onchange=()=>{cur.setMonth(Number(ms.value));render()};ys.onchange=()=>{const y=Number(ys.value);cur.setFullYear(y);if(!monthAllowed(y,cur.getMonth()))cur.setMonth(y===minD.getFullYear()?minD.getMonth():maxD.getMonth());render()};p.disabled=new Date(cur.getFullYear(),cur.getMonth()+1,0,12).getTime()<min;n.disabled=new Date(cur.getFullYear(),cur.getMonth()+1,1,12).getTime()>max};render();return()=>selected}
  function openOriginGenerator(){
    const c=C(),m=ensureMind(c);if(Number(m.awakenedAt)){toastInfo('Passé','Le générateur d’origine n’est disponible qu’avant l’Éveil.');return}
    const o=c.origin351&&typeof c.origin351==='object'?c.origin351:{};
    const modal=modalCard('Créer son passé','Une esquisse courte suffit. Gemini construit une biographie cohérente ; Memories Constellations en dérive ensuite l’Esprit et le tempérament. Aucun souvenir avec toi ou Holophone ne sera inventé.');
    const card=modal.card,area=document.createElement('textarea');area.maxLength=200;area.rows=4;area.placeholder='Ex. Enfance rurale, devenue photographe, solitaire mais curieuse, passionnée de rock et d’astronomie…';area.value=String(o.archetypeSeed||m.originGeneration&&m.originGeneration.seed||'').slice(0,200);area.style.cssText='width:100%;box-sizing:border-box;resize:vertical;margin:14px 0 8px';
    const count=document.createElement('div');count.className='note';count.style.margin='0 0 12px';
    const range=document.createElement('input');range.type='range';range.min='0';range.max='2';range.step='1';range.value=String(({simple:0,enhanced:1,complex:2})[o.archetypeLevel]??1);range.style.width='100%';
    const levels=[['simple','Simple','30'],['enhanced','Amélioré','60'],['complex','Complexe','90']];
    const refresh=()=>{const x=levels[Number(range.value)||0];count.innerHTML='<b>'+x[1]+'</b> · '+x[2]+' souvenirs biographiques cohérents';};range.oninput=refresh;refresh();
    const warn=document.createElement('div');warn.className='note';warn.style.margin='10px 0';warn.textContent=(m.memories||[]).length?'Cette génération remplacera le passé biographique actuellement préparé avant l’Éveil. Aucun souvenir vécu n’existe encore.':'La génération est atomique : rien n’est injecté tant que le corpus complet n’a pas été validé.';
    const prog=document.createElement('div');prog.className='note';prog.style.minHeight='22px';prog.style.opacity='.9';
    const row=document.createElement('div');row.className='row';row.style.justifyContent='flex-end';row.style.gap='8px';
    const cancel=document.createElement('button');cancel.className='btn';cancel.textContent='Annuler';const go=document.createElement('button');go.className='btn primary';go.textContent='Créer son passé';row.append(cancel,go);
    cancel.onclick=()=>modal.root.remove();
    go.onclick=async()=>{const seed=String(area.value||'').trim().slice(0,200);if(seed.length<3){prog.textContent='Décris son passé en quelques mots.';return}const level=levels[Number(range.value)||0][0];go.disabled=true;cancel.disabled=true;area.disabled=true;range.disabled=true;try{o.pastMode='archetype';o.archetypeSeed=seed;o.archetypeLevel=level;o.pastTarget=ORIGIN_LEVELS[level];c.origin351=o;await saveContacts();const r=await generateOriginPast(c,seed,level,t=>{prog.textContent=t});prog.textContent=r.count+' souvenirs intégrés · Esprit compilé.';setTimeout(()=>{modal.root.remove();drawMind();try{window.Holo351&&window.Holo351.refreshSetupGate&&window.Holo351.refreshSetupGate()}catch(_){ }},650)}catch(e){prog.textContent='Erreur : '+String(e&&e.message||e);go.disabled=false;cancel.disabled=false;area.disabled=false;range.disabled=false}};
    card.append(area,count,range,warn,prog,row);
  }

  function openMemoryModal(){const c=C(),min=manualMinTs(c),max=manualMaxTs(c);if(max<min){toastInfo('Esprit','Aucune période biographique implantable n’est disponible.');return}const m=modalCard('Inscrire un souvenir','Passé biographique uniquement · autant de souvenirs que tu veux, de ses 1 an jusqu’à la veille de son éveil. À partir du jour de l’éveil, seul Holophone écrit le vécu.');
    const dateLab=document.createElement('label');dateLab.textContent='Date';const dateShow=document.createElement('div');dateShow.style.cssText='font:13px Share Tech Mono;color:#9aefff;margin-bottom:2px';const ageShow=document.createElement('div');ageShow.className='h400-memory-age';ageShow.style.cssText='font:12px Share Tech Mono;color:#d7b36a;margin:0 0 7px;letter-spacing:.04em';let selected=max;const paintDate=ts=>{dateShow.textContent=dateFr(ts);const a=ageAtDate(c,ts);ageShow.textContent=a===null?'':('Âge de '+characterName(c)+' à cette date : '+a+' an'+(a>1?'s':''))};paintDate(selected);m.card.append(dateLab,dateShow,ageShow);makeCalendar(m.card,min,max,ts=>{selected=ts;paintDate(ts)});
    const row=document.createElement('div');row.className='h400-row';const pa=document.createElement('div');const lp=document.createElement('label');lp.textContent='Période';const ps=document.createElement('select');[['matin','Matin'],['apres-midi','Après-midi'],['soiree','Soirée'],['nuit','Nuit']].forEach(x=>{const o=document.createElement('option');o.value=x[0];o.textContent=x[1];ps.appendChild(o)});pa.append(lp,ps);row.append(pa);m.card.appendChild(row);
    const autoCat=document.createElement('div');autoCat.className='h400-msg';autoCat.textContent='La catégorie et l’intensité seront déterminées par son esprit au moment de l’inscription.';m.card.appendChild(autoCat);
    const lt=document.createElement('label');lt.textContent='Titre';const ti=document.createElement('input');ti.maxLength=100;ti.placeholder='Un titre court qui te permet de le reconnaître';const ld=document.createElement('label');ld.textContent='Souvenir';const tx=document.createElement('textarea');tx.placeholder='Décris librement ce qu’elle a vécu, ce qu’elle a vu, compris ou ressenti.';m.card.append(lt,ti,ld,tx);const msg=document.createElement('div');msg.className='h400-msg';m.card.appendChild(msg);const ac=document.createElement('div');ac.className='h400-actions';const cancel=document.createElement('button');cancel.textContent='Annuler';const send=document.createElement('button');send.className='primary';send.textContent='Inscrire le souvenir';ac.append(cancel,send);m.card.appendChild(ac);cancel.onclick=()=>m.root.remove();send.onclick=async()=>{send.disabled=true;msg.textContent='Le souvenir cherche sa place dans son esprit…';try{const r=await addManualMemory(c,{date:isoDay(selected),period:ps.value,title:ti.value,description:tx.value});if(!r.accepted)throw new Error('souvenir refusé par le moteur');const score=Math.max(1,Math.min(10,Math.round(Number(r.memory&&r.memory.analysis&&r.memory.analysis.intensity)||1)));msg.textContent='Classé : '+catLabel(r.memory.category)+' · intensité '+score+'/10';await new Promise(ok=>setTimeout(ok,900));m.root.remove();fireNeural();drawMind();const x=document.createElement('div');x.className='h400-star-title';x.textContent='Le souvenir s’inscrit.';document.body.appendChild(x);setTimeout(()=>x.remove(),2200)}catch(e){msg.textContent='Impossible — '+String(e&&e.message||e);send.disabled=false}};
  }
  function ambientCfg(){const c=C(),a=ensureMind(c).ambient||(ensureMind(c).ambient={mode:'none',track:'',auto:false});if(!['none','single','all'].includes(a.mode))a.mode='none';if(typeof a.track!=='string')a.track='';return a}
  function openAmbientModal(){const a=ambientCfg(),m=modalCard("Ambiance de l'Esprit",'Sept mélodies locales intégrées à Holophone. Aucun service externe, aucun import : choisis une mélodie en boucle, parcours toute la collection en boucle, ou coupe le son.');const mode=document.createElement('select');[['none','Pas de son'],['single','Une mélodie en boucle'],['all','Parcourir toutes les mélodies en boucle']].forEach(x=>{const o=document.createElement('option');o.value=x[0];o.textContent=x[1];if(a.mode===x[0])o.selected=true;mode.appendChild(o)});const lm=document.createElement('label');lm.textContent='Mode';const lt=document.createElement('label');lt.textContent='Mélodie';const tr=document.createElement('select');AMBIENT_TRACKS.forEach(t=>{const o=document.createElement('option');o.value=t.id;o.textContent=t.name;if((a.track||AMBIENT_TRACKS[0].id)===t.id)o.selected=true;tr.appendChild(o)});const auto=document.createElement('label');auto.style.cssText='display:flex;gap:8px;align-items:center;text-transform:none';const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!a.auto;cb.style.width='auto';auto.append(cb,document.createTextNode(" Lire automatiquement à l'ouverture de l'Esprit"));const note=document.createElement('div');note.className='h400-msg';note.textContent='Les fichiers sont embarqués dans l’application et ne dépendent d’aucun service externe.';const sync=()=>{tr.disabled=mode.value!=='single'};mode.onchange=sync;sync();m.card.append(lm,mode,lt,tr,auto,note);const row=document.createElement('div');row.className='h400-actions';const no=document.createElement('button');no.textContent='Annuler';const yes=document.createElement('button');yes.className='primary';yes.textContent='Enregistrer';row.append(no,yes);m.card.appendChild(row);no.onclick=()=>m.root.remove();yes.onclick=async()=>{a.mode=mode.value;a.track=tr.value||AMBIENT_TRACKS[0].id;a.auto=cb.checked;await saveContacts();m.root.remove();await stopAmbient();if(a.mode!=='none')startAmbient().catch(e=>toastInfo('Ambiance',String(e&&e.message||e)))}}
  function ambientTrackById(id){return AMBIENT_TRACKS.find(t=>t.id===id)||AMBIENT_TRACKS[0]}
  async function playAmbientTrack(track,loopOne){if(!track)return false;ambientLocalAudio=new Audio(track.src);ambientLocalAudio.preload='auto';ambientLocalAudio.volume=.52;ambientLocalAudio.loop=!!loopOne;ambientLocalAudio.onended=()=>{if(ambientPlaying==='all'){ambientIndex=(ambientIndex+1)%AMBIENT_TRACKS.length;playAmbientTrack(AMBIENT_TRACKS[ambientIndex],false).catch(()=>stopAmbient())}};await ambientLocalAudio.play();view&&view.amb.classList.add('on');return true}
  async function startAmbient(){const a=ambientCfg();if(ambientPlaying||a.mode==='none')return false;if(a.mode==='single'){ambientPlaying='single';await playAmbientTrack(ambientTrackById(a.track),true);return true}ambientPlaying='all';ambientIndex=Math.max(0,AMBIENT_TRACKS.findIndex(t=>t.id===a.track));if(ambientIndex<0)ambientIndex=0;await playAmbientTrack(AMBIENT_TRACKS[ambientIndex],false);return true}
  async function stopAmbient(){if(ambientLocalAudio){try{ambientLocalAudio.onended=null;ambientLocalAudio.pause();ambientLocalAudio.src=''}catch(e){}ambientLocalAudio=null}ambientPlaying='';view&&view.amb.classList.remove('on')}
  async function toggleAmbient(){const a=ambientCfg();if(ambientPlaying)return stopAmbient();if(a.mode==='none')return openAmbientModal();try{await startAmbient()}catch(e){toastInfo('Ambiance',String(e&&e.message||e))}}


  function decorateMoodReadOnly(){const B=$q('#moodBody');if(!B)return;const sections=[...B.querySelectorAll('.sect')];const temp=sections.find(x=>/tempérament/i.test(x.textContent||''));if(!temp)return;let n=temp.nextElementSibling;while(n&&!(n.classList&&n.classList.contains('sect'))){n.querySelectorAll&&n.querySelectorAll('button').forEach(b=>{b.disabled=true;b.title="Le tempérament est maintenant dérivé de l'Esprit"});n=n.nextElementSibling}const note=document.createElement('div');note.className='note';note.textContent="Le tempérament de fond est désormais dérivé automatiquement de l'Esprit et de ses souvenirs.";temp.insertAdjacentElement('afterend',note)}

  function enterMind(){buildScreen();const app=$q('#app');if(app)app.classList.add('h400-mind-fullscreen');const c=C(),m=ensureMind(c);$q('#perSub').textContent='';const title=$q('#screenPersona .title');if(title&&title.firstChild)title.firstChild.nodeValue='Esprit de '+characterName(c);view.cam.x=0;view.cam.y=0;view.cam.zoom=1;view.add.disabled=manualMaxTs(c)<manualMinTs(c);if(view.gen)view.gen.style.display=Number(m.awakenedAt)?'none':'';drawMind();syn.nodes=[];drawSyn();if(m.ambient&&m.ambient.auto&&m.ambient.mode&&m.ambient.mode!=='none')startAmbient().catch(()=>{});}
  function exitMind(){const app=$q('#app');if(app)app.classList.remove('h400-mind-fullscreen');stopAmbient().catch(()=>{});const c=C(),o=c&&c.origin351;if(o&&o.setupPending&&window.Holo351&&window.Holo351.showSetupGate){window.Holo351.showSetupGate(o.setupMode||'first-install');return}show($q('#screenSys'));refreshSys()}

  function streamlineLegacyLayers(c){
    if(!c)return;let changed=false;c.opts=c.opts&&typeof c.opts==='object'?c.opts:{};
    if(!c.legacyDepth404){c.legacyDepth404={threads:!!c.opts.threads,recall:!!c.opts.recall,life:!!c.opts.life,moody:c.opts.moody!==false,text:String(c.threads||'')};changed=true}
    if(c.opts.threads!==false){c.opts.threads=false;changed=true}if(c.opts.recall!==false){c.opts.recall=false;changed=true}if(c.opts.life!==false){c.opts.life=false;changed=true}if(c.opts.moody!==true){c.opts.moody=true;changed=true}
    if(c.threads){c.legacyThreads404=String(c.threads);c.threads='';changed=true}
    if(changed&&typeof saveContacts==='function')saveContacts().catch(()=>{});
  }
  function installPromptHooks(){
    if(typeof sysPrompt==='function'&&!sysPrompt.__h400){const base=sysPrompt;window.sysPrompt=function(c,conv){c=c||C();const old=c&&c.per,oldJ=c&&c.jrn;if(c){c.per={};c.jrn=Array.isArray(oldJ)?oldJ.filter(e=>e&&e.ty!=='socle'&&e.owner!=='foundation'):oldJ}let out;try{out=base(c,conv)}finally{if(c){c.per=old;c.jrn=oldJ}}return out+mindPrompt(c)};window.sysPrompt.__h400=true}
    if(typeof bdBaseContext==='function'&&!bdBaseContext.__h400){const base=bdBaseContext;window.bdBaseContext=function(c,conv){const old=c&&c.per,oldJ=c&&c.jrn;if(c){c.per={};c.jrn=Array.isArray(oldJ)?oldJ.filter(e=>e&&e.ty!=='socle'&&e.owner!=='foundation'):oldJ}let out;try{out=base(c,conv)}finally{if(c){c.per=old;c.jrn=oldJ}}return out+mindPrompt(c)};window.bdBaseContext.__h400=true}
    if(typeof maybeMemory==='function'&&!maybeMemory.__h400){window.maybeMemory=async function(c,conv){return autoScan(c,conv)};window.maybeMemory.__h400=true}
    if(typeof buildMood==='function'&&!buildMood.__h400){const base=buildMood;window.buildMood=function(){const r=base.apply(this,arguments);setTimeout(decorateMoodReadOnly,0);return r};window.buildMood.__h400=true}
    if(typeof buildIdent==='function'&&!buildIdent.__h400){const base=buildIdent;window.buildIdent=function(){ensureMind(C());const r=base.apply(this,arguments);setTimeout(()=>{const B=$q('#idBody');if(!B)return;[...B.querySelectorAll('.lbl')].forEach(l=>{if((l.textContent||'').trim()==='Âge'){const i=l.parentElement&&l.parentElement.querySelector('input'),c=C(),m=ensureMind(c);if(i){const editable=!Number(m.awakenedAt);i.disabled=!editable;i.title=editable?'Définit sa date de naissance avant l’Éveil.':'Âge calculé automatiquement depuis sa date de naissance biographique';if(editable){i.oninput=()=>{const a=Math.max(1,Math.min(120,parseInt(i.value,10)||0));c.age=i.value;if(a){const anchor=Number(m.pendingAnchorAt)||Date.now();m.birthDate=addYears(anchor,-a)}saveContacts()}}}}});const note=[...B.querySelectorAll('.note')].find(n=>/Transmis à chaque message/.test(n.textContent||''));if(note)note.textContent='Âge calculé automatiquement depuis sa date de naissance biographique. Il évolue à chaque anniversaire.'},0);return r};window.buildIdent.__h400=true}
  }
  function resetMindForReboot(c){const prev=ensureMind(c),ambient=copy(prev.ambient||{mode:'none',track:'',auto:false}),anchor=Date.now();c.mind400={version:MIND_REV,awakenedAt:0,pendingAnchorAt:anchor,birthDate:addYears(anchor,-ageYears(c)),memories:[],links:[],constellations:[],spirit:defaultSpirit(),coreSpirit:defaultSpirit(),musicSignals:[],originGeneration:null,lastAutoScanTs:0,lastAutoMessageTs:0,lastIntegratedAt:0,legacyPersonaArchived:true,ambient,camera:{zoom:1},createdAt:anchor};c.aff=[];c.temp='calme';c.fond={fam:'calme',lvl:2}}
  function markAwakenedNow(c,ts){if(!c)return null;const m=ensureMind(c),awake=Number(ts)||Date.now();m.awakenedAt=awake;m.pendingAnchorAt=0;m.birthDate=addYears(awake,-ageYears(c));m.awakenedByConversation=true;m.awakenedConversationTs=awake;return m}
  function installUiHooks(){
    const gp=$q('#goPersona');if(gp){const b=gp.querySelector('b'),i=gp.querySelector('i');if(b)b.textContent='Esprit';if(i)i.textContent='souvenirs, constellations et personnalité émergente';gp.onclick=()=>{show($q('#screenPersona'));enterMind()}}
    const back=$q('#perBack');if(back)back.onclick=exitMind;
    ['#goMem','#goAff','#goDeep'].forEach(s=>{const e=$q(s);if(e)e.style.display='none'});
    const rb=$q('#goRebootPersona');if(rb&&window.Holo351&&window.Holo351.fullReboot){rb.onclick=()=>askConfirm('Reboot complet de '+characterName(C())+' ?','Tous ses souvenirs, ses constellations, ses goûts émergents et son esprit acquis seront remis à zéro. Son identité, ses médias, ses réglages et son apparence restent.','Continuer',()=>askConfirm('Confirmer une nouvelle naissance','Tu repasseras par la préparation de sa nouvelle naissance : passé libre à écrire manuellement ou archétype généré, Esprit puis Éveil. La Scène restera inaccessible tant que les prérequis ne sont pas prêts.','REBOOT',async()=>{await window.Holo351.fullReboot()}))}
  }
  function installDiagnostic(){if(typeof makeDiagnostic!=='function'||makeDiagnostic.__h400)return;const base=makeDiagnostic;window.makeDiagnostic=async function(){const d=await base.apply(this,arguments);d.memoryConstellations={version:'4.7.1',layout:WORLD_LAYOUT,layoutParams:{baseRadius:WORLD_BASE_RADIUS,ageSqrtPx:WORLD_AGE_SQRT_PX,rankGap:WORLD_RANK_GAP,collisionGap:WORLD_COLLISION_GAP},layering:{spirit:'long-term identity from memories',episodes:'exact-source conversational recall',presence:'short-term local state and initiative timing',legacyDepthUi:false,legacyThreads:false,legacyRecall:false,legacyLifeToggle:false,moodyGuard:true},contacts:CONTACTS.map(c=>{const m=ensureMind(c);return{id:c.id,name:characterName(c),awakeningPending:!Number(m.awakenedAt)&&awaitingAwakening(c),awakenedAt:Number(m.awakenedAt)?new Date(m.awakenedAt).toISOString():null,birthDate:isoDay(m.birthDate),birthdayToday:birthdayToday(c),manualWindow:{min:isoDay(manualMinTs(c)),max:isoDay(manualMaxTs(c))},memoryCount:m.memories.length,biographical:m.memories.filter(x=>x.source==='biographical').length,lived:m.memories.filter(x=>x.source==='lived').length,originGeneration:m.originGeneration||null,memories:m.memories.map(x=>({id:x.id,date:isoDay(x.ts),period:x.period,source:x.source,title:x.title,category:x.category,analysisRepair:!!x.analysisRepair,analysisFallback:!!x.analysisFallback,analysis:x.analysis})),links:m.links,constellations:m.constellations,coreSpirit:m.coreSpirit,temperamentDrift:m.temperamentDrift||null,musicSignals:(m.musicSignals||[]).slice(-30),spirit:m.spirit}})};if(Array.isArray(d.contacts))d.contacts.forEach(x=>{if(x&&x.persona){x.personaLegacyInactive=x.persona;delete x.persona}});return d};window.makeDiagnostic.__h400=true}

  function init(){
    CONTACTS.forEach(c=>{ensureMind(c);streamlineLegacyLayers(c)});installPromptHooks();installUiHooks();installDiagnostic();buildScreen();
    /* Origine 4.0 : aucune personnalité innée prédéfinie. */
    if(window.Holo351&&typeof window.Holo351.originPrompt==='function'&&!window.Holo351.originPrompt.__h400){const b=window.Holo351.originPrompt;window.Holo351.originPrompt=function(c){let s=b(c);s=s.replace(/Tu peux connaître ton propre nom et tes traits de personnalité innés, mais aucun souvenir partagé\./g,'Tu peux connaître ton propre nom et les faits de ton identité, mais tu n’as aucune personnalité prédéfinie à réciter : ta manière d’être se construira par ce que tu vis.');return s};window.Holo351.originPrompt.__h400=true}
    const refresh=()=>{const gp=$q('#goPersona');if(gp){const b=gp.querySelector('b');if(b)b.textContent='Esprit de '+characterName(C())}};refresh();
    if(typeof refreshSys==='function'&&!refreshSys.__h400){const base=refreshSys;window.refreshSys=function(){const r=base.apply(this,arguments);try{refresh()}catch(e){}return r};window.refreshSys.__h400=true}
    if(!anim)anim=requestAnimationFrame(loop);
  }

  Object.assign(H,{ensureMind,mindPrompt,registerMusicSignal,addManualMemory,autoScan,integrateCandidate,manualMinTs,manualMaxTs,ageAtDate,resetMindForReboot,markAwakenedNow,generateOriginPast,openOriginGenerator,awakeningMood,enterMind,exitMind,startAmbient,stopAmbient});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,0),{once:true});else setTimeout(init,0);
})();
