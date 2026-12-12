/* Holophone 4.4.0 — Scene Persona radicale
   Partages unifiés, relation émergente et mémoire vécue 4.2. */
(function(){
 'use strict';
 const H=window.HolophoneScene={version:'4.7.1',active:false,journal:false,ring:'closed',replay:false,liveSince:0,voiceCall:false};
 const q=s=>document.querySelector(s);
 const scene=q('#screenScene');if(!scene)return;
 const app=q('#app'),mediaRoot=q('#hsMedia'),bubblesRoot=q('#hsBubbles'),nameEl=q('#hsName');
 let cardsRoot=q('#hsSceneMediaCards');if(!cardsRoot){cardsRoot=document.createElement('div');cardsRoot.id='hsSceneMediaCards';cardsRoot.className='hs-scene-media-cards';scene.appendChild(cardsRoot)}
 const spirit=q('#hsSpiritZone'),emotionPop=q('#hsEmotionPop'),emotionText=q('#hsEmotionText'),emotionPoints=q('#hsEmotionPoints');
 const ring=q('#hsRing'),orb=q('#hsOrb'),orbLabel=q('#hsOrbLabel'),inputPanel=q('#hsInputPanel'),legacyPanel=q('#hsLegacyPanel'),voiceState=q('#hsVoiceState');
 const tut=q('#hsTutorial'),attach=q('#hsAnyFile');
 const deck=q('#deck'),toolHost=legacyPanel;
 if(deck&&toolHost&&deck.parentNode!==toolHost)toolHost.appendChild(deck);
 const timers=new Set();let mediaSlot=0,mediaIndex=-1,mediaKey='',mediaSeq=0,orbPress=null,orbLong=false,sceneCardSeq=0,activityTimer=null;
 let moodSnapshot=null,emotionTimer=null,voiceCapture=null,voiceListeners=false,voicePartial='',agentCall=null,agentPersistTimer=null,agentSpeakTimer=null,agentVadTimer=null,agentClockTimer=null;
 const bubbleStates=new Map(),bubbleDismissed=new Set();
 let spiritCanvas=null,spiritCtx=null,spiritNodes=[],spiritRaf=0,spiritPulse=0,spiritHot=new Set(),spiritColor='#f5d27e';
 let savedBackHandler=q('#back')?q('#back').onclick:null;
 const icon={
  message:'<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4V5z"/></svg>',
  share:'<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="18" cy="19" r="2"/><path d="m7 11 9-5M7 13l9 5"/></svg>',
  interact:'<svg viewBox="0 0 24 24"><path d="M7 13c-2-2-3-4-1-6 2-2 4-1 6 1 2-2 4-3 6-1 2 2 1 4-1 6l-5 5-5-5z"/><path d="M4 15c2 4 5 6 8 6s6-2 8-6"/></svg>',
  dream:'<svg viewBox="0 0 24 24"><path d="M20 15.5A8 8 0 0 1 8.5 4 8 8 0 1 0 20 15.5z"/></svg>',
  replay:'<svg viewBox="0 0 24 24"><path d="M4 9V4m0 0h5M4 4l4 4"/><path d="M5.5 15a7 7 0 1 0 2-7"/><path d="M12 9v4l3 2"/></svg>',
  write:'<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m13 7 4 4"/></svg>',
  mic:'<svg viewBox="0 0 24 24"><rect x="8" y="3" width="8" height="12" rx="4"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg>',
  spotify:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M7 9c4-1 8-.5 11 1M7.7 12c3.4-.8 6.8-.4 9.5.8M8.5 15c2.8-.5 5.3-.2 7.6.8"/></svg>',
  clip:'<svg viewBox="0 0 24 24"><path d="m9 12 6.7-6.7a3 3 0 0 1 4.3 4.2L10.8 18.7a5 5 0 0 1-7.1-7.1l9-9"/></svg>',
  event:'<svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="8"/></svg>',
  refuge:'<svg viewBox="0 0 24 24"><path d="M3 11 12 3l9 8M5 10v11h14V10M9 21v-6h6v6"/></svg>',
  back:'<svg viewBox="0 0 24 24"><path d="M15 5 8 12l7 7"/></svg>',
  hang:'<svg viewBox="0 0 24 24"><path d="M5 5l14 14"/><path d="M7.2 9.2c1.2-1.1 2.7-1.7 4.8-1.7s3.6.6 4.8 1.7c1.1 1 1.9 2.3 2.5 3.8l-3.4 1.8-1.4-2.2c-.7-.4-1.5-.7-2.5-.7s-1.8.3-2.5.7l-1.4 2.2L4.7 13c.6-1.5 1.4-2.8 2.5-3.8z"/></svg>'
 };
 clearLegacyOrbFluid();
 function later(fn,ms){const t=setTimeout(()=>{timers.delete(t);fn()},ms);timers.add(t);return t}
 function clearTimers(){timers.forEach(clearTimeout);timers.clear()}
 function haptic(kind){
  const strong=kind==='medium'||kind==='strong',ms=strong?18:9;
  try{
   const P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Haptics;
   if(P&&typeof P.impact==='function'){
    const style=strong?'MEDIUM':'LIGHT',r=P.impact({style});if(r&&r.catch)r.catch(()=>{});return true;
   }
  }catch(_){ }
  try{if(typeof window.hkHaptic==='function'){window.hkHaptic(ms);return true}}catch(_){ }
  try{if(navigator.vibrate){navigator.vibrate(ms);return true}}catch(_){ }
  return false;
 }
 window.HolophoneHaptic=haptic;
 let hapticAt=0;
 function hapticTarget(t){
  if(!t||!t.closest)return null;
  return t.closest('button,a[href],[role="button"],[onclick],input[type="button"],input[type="submit"],.opt,.row,.homeact,.hubrow,.mini,.iconbtn,.hs-bubble,.hs-speech-zone,.hs-speech-entry,.spc,.chip,.chips button,.filt button,.actbtn,.happenedbtn,.tab,.navbtn');
 }
 function globalHaptic(e){
  const t=hapticTarget(e.target);if(!t||t.disabled||t.getAttribute('aria-disabled')==='true')return;
  const now=Date.now();if(now-hapticAt<45)return;hapticAt=now;
  haptic(t===orb||t.classList.contains('hs-satellite')?'medium':'light');
 }
 document.addEventListener('pointerdown',globalHaptic,{capture:true,passive:true});
 document.addEventListener('touchstart',globalHaptic,{capture:true,passive:true});
 function clearLegacyOrbFluid(){
  if(!orb)return;orb.querySelectorAll('.hs-orb-liquids').forEach(x=>x.remove());
 }
 function cNow(){try{return C()}catch(e){return null}}
 function hname(c){try{return characterName(c)}catch(e){return (c&&c.first)||'Persona'}}
 function norm(s){try{return noAcc(String(s||'')).replace(/[^a-z0-9]+/g,' ').trim()}catch(e){return String(s||'').toLowerCase()}}
 function lastMessageTs(v){try{return lastTs(v)}catch(e){const m=[...((v&&v.msgs)||[])].reverse().find(x=>x&&x.ts);return m?Number(m.ts)||0:Number(v&&v.created)||0}}
 function latestConversation(c){return (CONVS||[]).filter(v=>v&&v.cid===c.id&&!v.mindArchived).sort((a,b)=>lastMessageTs(b)-lastMessageTs(a))[0]||null}
 async function ensureConversation(){
  const c=cNow()||ensurePartner();let v=latestConversation(c);let fresh=false;
  if(!v){fresh=true;v={id:uid(),cid:c.id,type:'free',mode:'free',av:Math.floor(Math.random()*((c.av&&c.av.length)||1)),node:null,msgs:[],pending:null,ai:[],created:nowTs(),mood:'idle',lvl:1,moodAge:0,sug:''};CONVS.unshift(v);await saveConvs()}
  return{v,fresh};
 }
 function pauseVideos(root){try{(root||document).querySelectorAll('video').forEach(v=>{try{v.pause()}catch(_){}})}catch(_){}}
 function pauseNonSceneMedia(){try{document.querySelectorAll('video').forEach(v=>{if(!scene.contains(v)){try{v.pause()}catch(_){}}})}catch(_){}}
 function pauseSceneMedia(){pauseVideos(scene)}
 function resumeSceneMedia(){
  if(!H.active)return;
  mediaRoot.querySelectorAll('.hs-media-slot.on video').forEach(v=>{
   try{v.muted=true;v.defaultMuted=true;v.playsInline=true;const p=v.play();if(p&&p.catch)p.catch(()=>{})}catch(_){ }
  });
 }
 function sceneOn(){H.active=true;H.journal=false;app.classList.add('sceneMode');q('#screenThread')&&q('#screenThread').classList.remove('hs-journal');pauseNonSceneMedia()}
 function sceneOff(){pauseSceneMedia();app.classList.remove('sceneMode');closeRing();closeInput();unmountLegacyDeck();if(cardsRoot)cardsRoot.innerHTML='';if(activityTimer){clearTimeout(activityTimer);activityTimer=null}if(H.voiceCall)void endAgentCall(true,'scene-off')}
 function activateSession(v){
  if(!v)return false;try{Store.set('v7.dernier-fil',String(v.id))}catch(e){}
  const c=CONTACTS.find(x=>x.id===v.cid);if(!c)return false;
  try{decayMood(v,c)}catch(e){}cur=v;curCt=v.cid;busy=false;v.unread=false;try{saveConvs()}catch(e){}return true;
 }
 async function awakenSceneIfNeeded(v){
  if(!v||!v.originWakePending||v.originWakeStarted)return false;
  const origin=window.Holo351;
  if(!origin||typeof origin.beginPendingAwakening!=='function')return false;
  await origin.beginPendingAwakening(v);
  return true;
 }
 async function enter(){
  clearLegacyOrbFluid();
  const gate=window.Holo351,c0=cNow()||ensurePartner();
  if(gate&&typeof gate.sceneAccessAllowed==='function'&&!gate.sceneAccessAllowed(c0)){if(typeof gate.showSetupGate==='function')gate.showSetupGate((c0.origin351&&c0.origin351.setupMode)||'first-install');return}
  if(!spiritCanvas)initSpiritNeural();
  const r=await ensureConversation();if(!activateSession(r.v)){show(q('#screenHome'));buildHome();return}
  H.liveSince=nowTs();clearLiveBubbles();
  await recoverVoice450(cNow(),cur);
  await migrateVoice451Canonical(cNow());
  sceneOn();show(scene);pauseNonSceneMedia();renderAll(true);showTutorialOnce();
  requestAnimationFrame(()=>resumeSceneMedia());later(()=>resumeSceneMedia(),90);later(()=>resumeSceneMedia(),320);
  /* 4.7.1 : la Scene remplace l'ancien openConv visible. Après un reboot,
     l'ancien wrapper d'Eveil sur openConv n'est donc jamais traversé. Le toucher
     sur la Persona doit déclencher ici la même transition canonique, avant que
     queueTurn ne puisse rejeter silencieusement les nouveaux messages. */
  try{
   if(await awakenSceneIfNeeded(r.v))renderAll(false);
  }catch(e){
   try{toastInfo('Éveil',String(e&&e.message||e))}catch(_){ }
  }
 }
 function home(){H.active=false;H.journal=false;H.liveSince=0;clearLiveBubbles();sceneOff();clearTimers();show(q('#screenHome'));buildHome()}
 H.enter=enter;H.home=home;
 function openJournal(){
  try{haptic('light')}catch(_){ }
  try{toastInfo('Journaux','Les échanges complets sont conservés dans le diagnostic du Panneau de contrôle.')}catch(_){ }
 }
 function closeJournal(){H.journal=false;if(H.active){show(scene);renderAll(false)}}
 H.openJournal=openJournal;H.closeJournal=closeJournal;
 function wireHome(){
  const acts=q('#homeActions'),call=q('#homeCall'),msg=q('#homeMsg'),ha=q('.homeavatar');if(!acts||!msg)return;
  acts.classList.add('scene-home');if(call)call.style.display='none';
  const c=cNow();msg.textContent=hname(c);msg.classList.add('scene-entry');msg.onclick=()=>enter();
  if(ha){ha.classList.add('hs-clickable');ha.onclick=()=>enter()}
 }
 const baseBuildHome=typeof buildHome==='function'?buildHome:null;
 if(baseBuildHome&&!baseBuildHome.__scene){window.buildHome=function(){const r=baseBuildHome.apply(this,arguments);try{wireHome()}catch(e){}return r};window.buildHome.__scene=true}
 function activeSceneActivity(c){
  const a=c&&c.sceneActivity;if(!a||!a.type)return null;const end=Number(a.endsAt)||0;
  if(end&&end<=Date.now()){try{delete c.sceneActivity;Promise.resolve(saveContacts()).catch(()=>{})}catch(_){ }return null}
  return a
 }
 function activityAvatarIndex(c){
  const a=activeSceneActivity(c),av=(c&&c.av)||[];if(!a)return-1;const ids=[];
  av.forEach((x,i)=>{if(x&&String(x.sceneActivity||'').toLowerCase()===String(a.type||'').toLowerCase())ids.push(i)});
  if(!ids.length)return-1;try{if(typeof avatarShufflePick==='function')return avatarShufflePick(c,'activity:'+String(a.type||''),ids)}catch(_){}
  return ids[Math.floor(Math.random()*ids.length)]
 }
 function scheduleActivityRepaint(c){
  if(activityTimer){clearTimeout(activityTimer);activityTimer=null}const a=activeSceneActivity(c),end=Number(a&&a.endsAt)||0;
  if(end>Date.now())activityTimer=setTimeout(()=>{activityTimer=null;if(H.active){mediaIndex=-1;mediaKey='';paintMedia()}},Math.max(120,end-Date.now()+80))
 }
 H.activityChanged=function(){if(!H.active)return;mediaIndex=-1;mediaKey='';paintMedia()};
 function avatarForScene(c,conv){
  const av=(c&&c.av)||[];if(!av.length)return{a:null,idx:-1};let idx=mediaIndex;
  if(idx<0||idx>=av.length){try{idx=moodIdx(c,conv)}catch(e){idx=0}}
  return{a:av[idx]||av[0],idx};
 }
 async function ensureAvatarSource(a){
  if(!a)return '';
  if(a.src)return a.src;
  if(a.fid){
   try{const u=typeof blobUrl==='function'?await blobUrl(a.fid):'';if(u){a.src=u;return u}}catch(_){ }
   try{const b=typeof idbGet==='function'?await idbGet(a.fid):null;if(b){a.src=URL.createObjectURL(b);return a.src}}catch(_){ }
  }
  return '';
 }
 function makeMedia(a){
  if(!a)return null;const video=(a.kind==='video'||/\.(mp4|webm|mov)(\?|$)/i.test(a.src||a.name||''));let m;
  if(video){
   m=document.createElement('video');m.src=a.src||'';m.autoplay=true;m.loop=true;m.muted=true;m.defaultMuted=true;m.playsInline=true;
   m.preload='auto';m.setAttribute('playsinline','');m.setAttribute('webkit-playsinline','');m.removeAttribute('controls');
  }else{m=document.createElement('img');m.src=a.src||'';m.alt=''}
  const sz=Math.max(.75,Math.min(2.4,Number(a.sceneZoom)||Number(a.zoom)||1));m.style.transform='scale('+sz+')';m.style.objectPosition=a.scenePos||a.pos||'50% 35%';
  return m;
 }
 function kickVideo(m){
  if(!m||m.tagName!=='VIDEO'||!H.active)return;
  try{m.muted=true;m.defaultMuted=true;m.playsInline=true;if(m.readyState===0&&m.load)m.load();const p=m.play();if(p&&p.catch)p.catch(()=>{})}catch(_){ }
 }
 async function paintMedia(forceIndex){
  const c=cNow();if(!c||!cur)return;const seq=++mediaSeq;let idx=Number.isInteger(forceIndex)?forceIndex:mediaIndex;
  const activityIdx=activityAvatarIndex(c);if(activityIdx>=0)idx=activityIdx;
  else if(idx<0||idx>=(c.av||[]).length||((c.av||[])[idx]&&((c.av||[])[idx].sceneActivity))){try{idx=moodIdx(c,cur)}catch(e){idx=0}}
  const a=(c.av||[])[idx]||(c.av||[])[0];if(!a){mediaRoot.querySelectorAll('.hs-media-slot').forEach(x=>x.innerHTML='');return}
  scheduleActivityRepaint(c);
  await ensureAvatarSource(a);if(seq!==mediaSeq||!H.active)return;
  const key=(a.fid||a.src||a.name||idx)+'|'+(a.scenePos||a.pos||'')+'|'+(a.sceneZoom||a.zoom||1)+'|'+String((activeSceneActivity(c)||{}).type||'');
  const current=mediaRoot.querySelector('.hs-media-slot.on > video, .hs-media-slot.on > img');
  if(key===mediaKey&&current){kickVideo(current);return}
  const slots=mediaRoot.querySelectorAll('.hs-media-slot'),oldSlot=mediaSlot,next=1-oldSlot,host=slots[next];host.classList.remove('on');host.innerHTML='';const m=makeMedia(a);if(!m||!a.src)return;
  host.appendChild(m);
  if(m.tagName==='VIDEO'){
   const retry=()=>kickVideo(m);m.addEventListener('loadedmetadata',retry,{once:true});m.addEventListener('canplay',retry,{once:true});
  }
  requestAnimationFrame(()=>{if(seq!==mediaSeq||!H.active)return;host.classList.add('on');slots[oldSlot].classList.remove('on');kickVideo(m)});
  later(()=>kickVideo(m),80);later(()=>kickVideo(m),280);
  later(()=>{if(seq!==mediaSeq)return;slots[oldSlot].innerHTML='';mediaSlot=next},420);
  mediaIndex=idx;mediaKey=key;
 }
 function repickMedia(){const c=cNow();if(!c||!cur)return;let idx=activityAvatarIndex(c);if(idx<0)try{idx=moodIdx(c,cur)}catch(e){idx=0};if(idx!==mediaIndex){mediaIndex=idx;mediaKey='';paintMedia(idx)}}
 H.repickMedia=repickMedia;
 function playEventAvatar(a){
  return new Promise(res=>{if(!a){res(false);return}const slots=mediaRoot.querySelectorAll('.hs-media-slot'),next=1-mediaSlot,host=slots[next];host.innerHTML='';const m=makeMedia(a);if(!m||m.tagName!=='VIDEO'){res(false);return}
   m.loop=false;m.currentTime=0;orb.classList.add('busy');const done=()=>{m.onended=null;repickMedia();orb.classList.remove('busy');res(true)};m.onended=done;host.appendChild(m);requestAnimationFrame(()=>{host.classList.add('on');slots[mediaSlot].classList.remove('on');mediaSlot=next;m.play().catch(done)})})
 }
 H.playEventAvatar=playEventAvatar;
 function snapshotMood(){if(!cur)return null;return{fam:String(cur.mood||''),nu:String(cur.nu||''),lvl:Number(cur.lvl)||1}}
 function moodChanged(a,b){return !!(a&&b&&(a.fam!==b.fam||a.nu!==b.nu||Math.abs(a.lvl-b.lvl)>=2))}
 function initSpiritNeural(){
  if(!spirit)return;
  spirit.innerHTML='';
  spiritCanvas=document.createElement('canvas');spiritCanvas.className='hs-spirit-canvas';spirit.appendChild(spiritCanvas);spiritCtx=spiritCanvas.getContext('2d');
  spiritNodes=[];spiritHot.clear();spiritPulse=0;
  for(let i=0;i<54;i++)spiritNodes.push({x:Math.random(),y:.14+Math.random()*.72,vx:(Math.random()-.5)*.00042,vy:(Math.random()-.5)*.00026,p:Math.random()*Math.PI*2});
  if(!spiritRaf)spiritRaf=requestAnimationFrame(drawSpiritNeural);
 }
 function drawSpiritNeural(){
  spiritRaf=0;if(!spiritCanvas||!spiritCtx||!spirit)return;
  const r=spirit.getBoundingClientRect(),d=Math.max(1,Math.min(2,window.devicePixelRatio||1)),w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));
  if(spiritCanvas.width!==w||spiritCanvas.height!==h){spiritCanvas.width=w;spiritCanvas.height=h}
  const g=spiritCtx,W=w/d,Hh=h/d;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.save();g.scale(d,d);
  const active=!!H.active,now=Date.now();
  for(const n of spiritNodes){if(active){n.x+=n.vx;n.y+=n.vy;if(n.x<.02||n.x>.98)n.vx*=-1;if(n.y<.10||n.y>.90)n.vy*=-1}}
  for(let i=0;i<spiritNodes.length;i++){const a=spiritNodes[i],ax=a.x*W,ay=a.y*Hh;for(let j=i+1;j<spiritNodes.length;j++){const b=spiritNodes[j],bx=b.x*W,by=b.y*Hh,dd=Math.hypot(ax-bx,ay-by);if(dd>34)continue;const hot=spiritHot.has(i)||spiritHot.has(j),pulse=(Math.sin(now/380+a.p)+1)/2,alpha=(1-dd/34)*(.045+.055*pulse+(spiritPulse>0?.10*spiritPulse:0));g.strokeStyle=hot&&spiritPulse>0?colorAlpha(spiritColor,alpha*2.2):`rgba(235,190,107,${alpha})`;g.lineWidth=hot?0.72:0.45;g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke()}}
  for(let i=0;i<spiritNodes.length;i++){const n=spiritNodes[i],x=n.x*W,y=n.y*Hh,p=(Math.sin(now/430+n.p)+1)/2,hot=spiritHot.has(i)&&spiritPulse>0,r0=.65+1.0*p+(hot?1.6*spiritPulse:0);g.save();g.fillStyle=hot?spiritColor:`rgba(242,202,127,${.18+.34*p})`;g.shadowColor=hot?spiritColor:'rgba(255,203,117,.65)';g.shadowBlur=hot?8+13*spiritPulse:2.5;g.globalAlpha=hot?.78+.22*spiritPulse:.72;g.beginPath();g.arc(x,y,r0,0,Math.PI*2);g.fill();g.restore()}
  if(spiritPulse>0){spiritPulse=Math.max(0,spiritPulse-.018);if(spiritPulse===0)spiritHot.clear()}
  g.restore();spiritRaf=requestAnimationFrame(drawSpiritNeural);
 }
 function colorAlpha(hex,a){
  const m=String(hex||'').match(/^#([0-9a-f]{6})$/i);if(!m)return `rgba(245,210,126,${a})`;
  const n=parseInt(m[1],16);return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${Math.max(0,Math.min(1,a))})`;
 }
 function pulseSpirit(){
  const c=cNow();spiritColor=(cur&&cur.mood&&typeof famColor==='function')?(famColor(cur.mood)||'#f5d27e'):'#f5d27e';
  if(!spiritCanvas)initSpiritNeural();
  spiritHot.clear();const count=Math.min(spiritNodes.length,7+Math.floor(Math.random()*7)),ids=[...spiritNodes.keys()].sort(()=>Math.random()-.5);
  ids.slice(0,count).forEach(i=>spiritHot.add(i));spiritPulse=1;spirit.classList.remove('pulse');void spirit.offsetWidth;spirit.classList.add('pulse');later(()=>spirit.classList.remove('pulse'),1700);repickMedia();
 }
 H.pulseSpirit=pulseSpirit;
 function emotionSentence(){
  const c=cNow();if(!c)return{t:'',lvl:1};let e=null;try{if(window.HolophoneV2&&HolophoneV2.emotion)e=HolophoneV2.emotion(c,cur)}catch(_){}
  const fam=norm((e&&e.family)||(cur&&cur.mood)||'calme'),nu=norm((e&&e.nuance)||(cur&&cur.nu)||'');
  const rawLvl=Number((e&&e.level)||(cur&&cur.lvl)||1),lvl=Math.max(1,Math.min(5,rawLvl>5?Math.ceil(rawLvl/2):rawLvl));
  const subject=hname(c),key=nu||fam;
  const exact={
   desir:'ressent du désir',tendre:'ressent de la tendresse',tendresse:'ressent de la tendresse',
   triste:'est triste',tristesse:'est triste',inquiet:'est inquiète',inquietude:'est inquiète',anxieuse:'est anxieuse',
   calme:'est calme',joie:'est joyeuse',euphorique:'est euphorique',colere:'est en colère',vexee:'est vexée',
   retrait:'est en retrait',complice:'se sent complice',moqueuse:'est taquine',perdue:'est perdue',prudente:'est prudente',
   curieuse:'est curieuse',curiosite:'ressent de la curiosité',troublee:'est troublée',passionnee:'est passionnée',aguicheuse:'est aguicheuse'
  };
  if(exact[key])return{t:subject+' '+exact[key],lvl};
  let lab='';try{lab=nu?nuLabel(nu):moodName(fam).toLowerCase()}catch(_){lab=nu||fam}
  return{t:subject+' est '+lab,lvl};
 }
 function showEmotion(){
  const x=emotionSentence();emotionText.textContent=x.t;emotionPoints.innerHTML='';for(let i=0;i<x.lvl;i++){const p=document.createElement('i');emotionPoints.appendChild(p)}
  clearTimeout(emotionTimer);emotionPop.classList.add('on');emotionTimer=setTimeout(()=>emotionPop.classList.remove('on'),3000);
 }
 spirit.onclick=e=>{e.preventDefault();showEmotion()};
 function clamp(v,min,max){return Math.max(min,Math.min(max,v))}
 const BUBBLE_ANCHORS=[
  {x:.06,y:.40},{x:.38,y:.42},{x:.10,y:.51},{x:.42,y:.53},{x:.05,y:.62},{x:.36,y:.64}
 ];
 function bubbleWidthRatio(g){const n=String(g&&g.text||'').length;if(n<34)return .54;if(n<78)return .66;return .74}
 function bubblePose(g,idx,total){
  const pool=[0,1,2,3,4,5],slot=pool[(Math.floor(Math.random()*pool.length)+idx*2)%pool.length];
  return{slot,width:bubbleWidthRatio(g),dx:((Math.random()*5)-2.5).toFixed(1)+'px',dy:((Math.random()*5)-2.5).toFixed(1)+'px',rot:((Math.random()*1.0)-.5).toFixed(2)+'deg'};
 }
 function sceneMediaKey(m){return String((m&&m.ts)||0)+':'+String((m&&m.imgId)||(m&&m.img)||'')}
 async function sceneMediaAsset(m){
  if(!m)return null;let src=String(m.img||''),type='';
  if(m.imgId){try{const b=await idbGet(m.imgId);if(b){type=String(b.type||'');src=await blobUrl(m.imgId)}}catch(_){ }}
  if(!src)return null;const video=/^video\//i.test(type)||/\.(mp4|webm|mov)(?:$|[?#])/i.test(src)||/\.(mp4|webm|mov)(?:$|[?#])/i.test(String(m.cap||''));
  return{src,type,video}
 }
 function sceneMediaCandidate(){
  if(!cur)return null;const list=(cur.msgs||[]).filter(m=>m&&m.w==='character'&&!m.bd&&(m.imgId||m.img)&&m.sceneMediaUnseen&&!Number(m.sceneSeenAt));return list.length?list[list.length-1]:null
 }
 function sceneMediaRemove(){if(!cardsRoot)return;const x=cardsRoot.querySelector('.hs-scene-media-card');if(!x)return;x.classList.add('leaving');setTimeout(()=>{if(x.isConnected)x.remove();requestAnimationFrame(layoutBubbles)},300)}
 async function markSceneMediaSeen(m){if(!m)return;m.sceneMediaUnseen=false;m.sceneSeenAt=Date.now();try{await saveConvs()}catch(_){ }}
 async function openSceneSharedMedia(m,asset){
  if(!asset)return;await markSceneMediaSeen(m);sceneMediaRemove();
  try{openZoom(asset.src,!!asset.video,(m.cap||'Média partagé')+' · toucher pour fermer');if(asset.video){const v=q('#zoomBox video');if(v){v.muted=false;v.defaultMuted=false;v.loop=false;v.controls=true;v.volume=1;const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{})}}}catch(_){ }
 }
 async function renderSceneMediaCard(){
  if(!cardsRoot||!H.active||H.journal)return;const seq=++sceneCardSeq,m=sceneMediaCandidate();
  if(!m){cardsRoot.innerHTML='';requestAnimationFrame(layoutBubbles);return}
  const key=sceneMediaKey(m),old=cardsRoot.querySelector('.hs-scene-media-card');if(old&&old.dataset.mediaKey===key)return;
  const asset=await sceneMediaAsset(m);if(seq!==sceneCardSeq||!H.active||!asset)return;
  cardsRoot.innerHTML='';const card=document.createElement('div');card.className='hs-scene-media-card';card.dataset.mediaKey=key;
  const dismiss=document.createElement('button');dismiss.type='button';dismiss.className='hs-scene-media-dismiss';dismiss.textContent='×';dismiss.setAttribute('aria-label','Fermer le média');
  let media;if(asset.video){media=document.createElement('video');media.muted=true;media.defaultMuted=true;media.playsInline=true;media.preload='metadata';media.src=asset.src;const play=document.createElement('span');play.className='hs-scene-media-play';play.textContent='▶';card.appendChild(play)}else{media=document.createElement('img');media.src=asset.src;media.alt=m.cap||'Image envoyée par la Persona'}
  media.className='hs-card-media';card.append(media,dismiss);const meta=document.createElement('div');meta.className='hs-card-meta';const b=document.createElement('b');b.textContent=(m.cap||'Image partagée').slice(0,100);const i=document.createElement('i');i.textContent=asset.video?'VIDÉO · TOUCHER POUR LIRE':'IMAGE · TOUCHER POUR OUVRIR';meta.append(b,i);card.appendChild(meta);cardsRoot.appendChild(card);
  dismiss.onclick=async e=>{e.preventDefault();e.stopPropagation();await markSceneMediaSeen(m);sceneMediaRemove()};card.onclick=()=>void openSceneSharedMedia(m,asset);requestAnimationFrame(()=>{card.classList.add('on');layoutBubbles()})
 }
 H.refresh=function(){if(H.active&&!H.journal){renderBubbles(false,false);void renderSceneMediaCard();paintMedia();setOrbState()}};
 function sceneDisplayText(m){
  if(!m)return'';if(m.w==='refuge')return String(m.t||'');
  try{if(window.Holo420&&typeof window.Holo420.displayMessageText==='function'){const x=window.Holo420.displayMessageText(m,cNow());if(x)return String(x)}}catch(_){ }
  const c=cNow(),U=(typeof uName==='function'?uName(c):'Toi'),J=hname(c),who=m.w==='v'?U:J;
  if(m.mus&&m.mus.label)return m.w==='v'?(U+' te fait écouter '+m.mus.label):(J+' te fait écouter '+m.mus.label);
  if(m.imgId||m.img){if(m.w==='character')return'';return who+' t’a envoyé une image'};
  if(m.fileId){const ty=String(m.fileType||'').toLowerCase(),obj=/^video\//.test(ty)?'une vidéo':/^audio\//.test(ty)?'un fichier audio':/^image\//.test(ty)?'une image':'un fichier';return who+(m.w==='v'?' t’a envoyé ':' t’a envoyé ')+obj}
  return String(m.t||'');
 }
 function sceneIsMedia(m){return!!(m&&(m.mus||m.imgId||m.img||m.fileId||m.yt))}
 function groupedMessages(since){
  if(!cur)return[];const cut=Number(since)||0;
  const src=(cur.msgs||[]).filter(m=>m&&!m.bd&&(
   m.w==='character'||m.w==='v'||(m.w==='refuge'&&m.proposalBy==='character'&&m.proposalId&&!m.proposalDecision)
  )&&(!cut||(Number(m.ts)||0)>=cut)).map(m=>({m,text:sceneDisplayText(m),w:m.w==='refuge'?'character':m.w,refuge:m.w==='refuge'})).filter(x=>x.text);const groups=[];
  src.forEach(x=>{const m=x.m,text=x.text,w=x.w,mts=Number(m.ts)||0,last=groups[groups.length-1],gap=last?Math.abs(mts-last.ts):Infinity,media=sceneIsMedia(m),refuge=!!x.refuge;
   if(last&&last.w===w&&gap<=5200&&!media&&!last.media&&!refuge&&!last.refuge&&!m.act&&!last.act){last.messages.push(m);last.text+='\n\n'+text;last.ts=mts||last.ts;last.m=m}
   else groups.push({key:(refuge?'refuge:':String(w||''))+String(mts||groups.length),w,text,firstTs:mts,ts:mts,messages:[m],m,act:!!m.act,media,refuge,proposalId:refuge?String(m.proposalId||''):'',proposalStatus:refuge?String(m.proposalStatus||'pending'):''})});
  return groups;
 }
 function speechWrittenUser(g){
  if(!g||g.w!=='v')return false;return (g.messages||[]).some(m=>m&&!m.voiceAgent&&!sceneIsMedia(m)&&String(m.t||'').trim())
 }
 function holoDreamSpeechGroups(){
  if(!cur)return[];const cut=Number(H.liveSince)||0,list=(cur.msgs||[]).filter(m=>m&&m.w==='character'&&m.bd&&String(m.t||'').trim()&&(!cut||(Number(m.ts)||0)>=cut));if(!list.length)return[];
  const last=list[list.length-1],run=String(last.bdRunId||'');let picked=run?list.filter(m=>String(m.bdRunId||'')===run):list.slice(-Math.max(1,Number(last.bdTotal)||6));
  return picked.map((m,i)=>({key:'bd:'+String(m.bdRunId||m.ts||i)+':'+String(m.bdIndex||i+1),runId:String(m.bdRunId||m.ts||''),w:'character',text:String(m.t||''),firstTs:Number(m.ts)||0,ts:Number(m.ts)||0,messages:[m],m,dream:true,bdIndex:Number(m.bdIndex)||i+1,bdTotal:Number(m.bdTotal)||picked.length}));
 }
 function liveSpeechGroups(forceAll){
  const a=groupedMessages(forceAll?0:(Number(H.liveSince)||Date.now())),dream=holoDreamSpeechGroups();
  if(dream.length){const lastDream=Number(dream[dream.length-1].ts)||0;let lastWritten=0;for(let i=a.length-1;i>=0;i--){if(speechWrittenUser(a[i])){lastWritten=Number(a[i].ts)||0;break}}if(lastDream>=lastWritten)return dream}
  if(!a.length)return[];let start=-1;for(let i=a.length-1;i>=0;i--){if(speechWrittenUser(a[i])){start=i;break}}
  if(start<0)return a.slice(-2);return a.slice(start);
 }
 function bubbleKey(g,replay){return(replay?'replay:':'live:')+(g.key||((g.w||'')+':'+(g.firstTs||g.ts||0)))}
 const speechStates=new Map();let speechTurnKey='',speechPlaying=true,speechManual=false,speechRevealRaf=0,speechScrollRaf=0,speechScrollTarget=0,speechGesture=null,speechReplay=false,speechDream=false;
 const SPEECH_PREF_KEY='v7.scene.speech',SPEECH_DEFAULT_WPS=6;
 function speechWps(){try{const o=JSON.parse(localStorage.getItem(SPEECH_PREF_KEY)||'{}')||{};return Math.max(2,Math.min(12,Number(o.wps)||SPEECH_DEFAULT_WPS))}catch(_){return SPEECH_DEFAULT_WPS}}
 function speechWordDelay(part){let d=1000/speechWps(),t=String(part||'').trim();if(/[.!?…]$/.test(t))d*=1.65;else if(/[,;:]$/.test(t))d*=1.25;return d}
 function reduceMotion(){try{return!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(_){return false}}
 function speechEls(){const zone=bubblesRoot&&bubblesRoot.querySelector('.hs-speech-zone');return{zone,scroll:zone&&zone.querySelector('.hs-speech-scroll'),track:zone&&zone.querySelector('.hs-speech-track'),status:zone&&zone.querySelector('.hs-speech-status')}}
 function updateSpeechStatus(){const x=speechEls();if(!x.zone)return;x.zone.classList.toggle('paused',!speechPlaying);x.zone.classList.toggle('manual',speechManual);x.zone.classList.toggle('holodream',speechDream);if(x.status){x.status.textContent=(speechReplay?'REVOIR · ':speechDream?'HOLODREAM · ':'')+(speechPlaying?'Ⅱ':'▶');x.status.setAttribute('aria-label',speechPlaying?'Mettre la lecture en pause':'Reprendre la lecture')}}
 function cancelSpeechMotion(){if(speechRevealRaf){cancelAnimationFrame(speechRevealRaf);speechRevealRaf=0}if(speechScrollRaf){cancelAnimationFrame(speechScrollRaf);speechScrollRaf=0}}
 function pauseSpeech(manual){speechPlaying=false;if(manual)speechManual=true;if(speechScrollRaf){cancelAnimationFrame(speechScrollRaf);speechScrollRaf=0}updateSpeechStatus()}
 function speechScrollToBottom(){
  const x=speechEls();if(!x.scroll||!speechPlaying||speechManual)return;speechScrollTarget=Math.max(0,x.scroll.scrollHeight-x.scroll.clientHeight);
  if(speechScrollRaf)return;
  const step=()=>{speechScrollRaf=0;if(!speechPlaying||speechManual||!x.scroll||!x.scroll.isConnected)return;const delta=speechScrollTarget-x.scroll.scrollTop;if(Math.abs(delta)<.45){x.scroll.scrollTop=speechScrollTarget;return}x.scroll.scrollTop+=delta*.17;speechScrollRaf=requestAnimationFrame(step)};
  speechScrollRaf=requestAnimationFrame(step);
 }
 function scheduleSpeechReveal(){
  if(!speechPlaying||speechRevealRaf)return;const step=(ts)=>{speechRevealRaf=0;if(!speechPlaying)return;
   const ordered=[...speechStates.values()].filter(st=>st&&st.el&&st.el.isConnected&&st.revealed<st.words.length).sort((a,b)=>a.order-b.order);const st=ordered[0];
   if(!st)return;if(!st.nextAt)st.nextAt=ts;if(ts>=st.nextAt){const batch=reduceMotion()?st.words.length:1;let last='';for(let i=0;i<batch&&st.revealed<st.words.length;i++){const w=st.words[st.revealed++];last=w.textContent||'';w.classList.add('on')}st.nextAt=ts+speechWordDelay(last);speechScrollToBottom()}
   if([...speechStates.values()].some(v=>v&&v.revealed<v.words.length))speechRevealRaf=requestAnimationFrame(step)
  };speechRevealRaf=requestAnimationFrame(step)
 }
 function setSpeechPlaying(on){speechPlaying=!!on;if(speechPlaying){speechManual=false;updateSpeechStatus();scheduleSpeechReveal();speechScrollToBottom()}else pauseSpeech(false)}
 function toggleSpeechPlayback(){setSpeechPlaying(!speechPlaying)}
 function tokenizeSpeech(text){return String(text||'').replace(/\r/g,'').match(/\s*\S+/g)||[]}
 function fillSpeechEntry(st,text,preserve){
  const old=preserve?st.revealed:0,parts=tokenizeSpeech(text);st.textEl.innerHTML='';st.words=[];
  parts.forEach((part,i)=>{const w=document.createElement('span');w.className='hs-speech-word';w.textContent=part;if(i<old||reduceMotion())w.classList.add('on');st.textEl.appendChild(w);st.words.push(w)});
  st.revealed=reduceMotion()?st.words.length:Math.min(old,st.words.length);st.nextAt=0;st.text=String(text||'');
 }
 function ensureSpeechZone(){
  let x=speechEls();if(x.zone)return x;
  bubblesRoot.innerHTML='';const zone=document.createElement('div');zone.className='hs-speech-zone';zone.setAttribute('role','region');zone.setAttribute('aria-label','Paroles de la conversation');zone.tabIndex=0;
  const scroll=document.createElement('div');scroll.className='hs-speech-scroll';const track=document.createElement('div');track.className='hs-speech-track';const status=document.createElement('span');status.className='hs-speech-status';scroll.appendChild(track);zone.append(scroll,status);bubblesRoot.appendChild(zone);
  zone.addEventListener('pointerdown',e=>{speechGesture={x:e.clientX,y:e.clientY,moved:false,longHandled:false}});
  zone.addEventListener('pointermove',e=>{if(!speechGesture)return;if(Math.hypot(e.clientX-speechGesture.x,e.clientY-speechGesture.y)>7&&!speechGesture.moved){speechGesture.moved=true;pauseSpeech(true)}});
  zone.addEventListener('pointerup',()=>{const g=speechGesture;speechGesture=null;if(g&&!g.moved&&!g.longHandled)toggleSpeechPlayback()});zone.addEventListener('pointercancel',()=>{speechGesture=null});
  zone.addEventListener('wheel',()=>pauseSpeech(true),{passive:true});zone.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();toggleSpeechPlayback()}});
  updateSpeechStatus();return{zone,scroll,track,status};
 }
 function layoutBubbles(){
  if(!H.active||!bubblesRoot)return;const x=speechEls();if(!x.zone)return;
  const sceneRect=scene.getBoundingClientRect(),orbRect=orb&&orb.getBoundingClientRect?orb.getBoundingClientRect():null,ringRect=ring&&ring.getBoundingClientRect?ring.getBoundingClientRect():null,control=H.ring==='closed'?orbRect:ringRect;
  const bottom=control?Math.max(118,Math.round(sceneRect.bottom-control.top+12)):138;bubblesRoot.style.bottom=bottom+'px';
  const ratio=speechDream ? .48 : .36,maxH=Math.max(92,Math.min(Math.round(sceneRect.height*ratio),Math.round(sceneRect.height-bottom-82)));x.zone.style.maxHeight=maxH+'px';
  const card=cardsRoot&&cardsRoot.querySelector('.hs-scene-media-card.on');if(card){const zr=x.zone.getBoundingClientRect();const lift=Math.max(146,Math.round(sceneRect.bottom-zr.top+12));card.style.bottom=lift+'px';card.style.maxHeight=Math.max(120,Math.round(zr.top-sceneRect.top-76))+'px'}
 }
 function clearSpeechEntries(keepZone){
  cancelSpeechMotion();speechStates.clear();speechTurnKey='';speechManual=false;speechPlaying=true;speechReplay=false;speechDream=false;speechGesture=null;
  if(!bubblesRoot)return;if(keepZone){const x=speechEls();if(x.track)x.track.innerHTML='';updateSpeechStatus()}else bubblesRoot.innerHTML='';
 }
 function renderSpeechRefuge(st){
  if(!st||!st.el)return;const old=st.el.querySelector('.hs-refuge-inline');if(old)old.remove();const g=st.group;if(!g||!g.refuge||!g.proposalId)return;
  const c=cNow();let p=null;try{if(typeof refugeProposalById==='function')p=refugeProposalById(c,g.proposalId)}catch(_){ }
  const status=String((p&&p.status)||g.proposalStatus||'pending');const box=document.createElement('div');box.className='hs-refuge-inline '+status;
  const lab=document.createElement('span');lab.className='hs-refuge-inline-state';lab.textContent=status==='accepted'?'✓ PROPOSITION ACCEPTÉE':status==='rejected'?'× PROPOSITION REFUSÉE':'⌂ PROPOSITION REFUGE';box.appendChild(lab);
  if(status==='pending'&&p&&p.by==='character'&&typeof refugeUserDecideProposal==='function'){
   const actions=document.createElement('div');actions.className='hs-refuge-inline-actions';
   const accept=document.createElement('button');accept.type='button';accept.className='accept';accept.textContent='Accepter';
   const refuse=document.createElement('button');refuse.type='button';refuse.className='refuse';refuse.textContent='Refuser';
   [accept,refuse].forEach(b=>b.addEventListener('pointerdown',e=>e.stopPropagation()));
   accept.onclick=async e=>{e.preventDefault();e.stopPropagation();accept.disabled=refuse.disabled=true;await refugeUserDecideProposal(c,p,'accept');renderBubbles(false,false)};
   refuse.onclick=async e=>{e.preventDefault();e.stopPropagation();accept.disabled=refuse.disabled=true;await refugeUserDecideProposal(c,p,'refuse');renderBubbles(false,false)};
   actions.append(accept,refuse);box.appendChild(actions);
  }
  st.el.appendChild(box);
 }
 function makeSpeechEntry(g,key,order,replay){
  const x=ensureSpeechZone(),el=document.createElement('div');el.className='hs-speech-entry '+(g.w==='v'?'user':'character')+(g.dream?' holodream':'')+(g.refuge?' refuge':'');el.dataset.speechKey=key;const tx=document.createElement('div');tx.className='hs-speech-text';el.appendChild(tx);x.track.appendChild(el);
  const st={key,el,textEl:tx,group:g,words:[],revealed:0,nextAt:0,text:'',order,replay:!!replay};fillSpeechEntry(st,g.text,false);renderSpeechRefuge(st);speechStates.set(key,st);return st
 }
 function updateSpeechEntry(st,g,order){
  st.order=order;st.group=g;st.el.className='hs-speech-entry '+(g.w==='v'?'user':'character')+(g.dream?' holodream':'')+(g.refuge?' refuge':'');const text=String(g.text||'');if(text!==st.text)fillSpeechEntry(st,text,true);renderSpeechRefuge(st)
 }
 function renderSpeechGroups(groups,replay){
  if(!bubblesRoot)return;if(!groups.length){clearSpeechEntries(false);return}const x=ensureSpeechZone(),dream=groups.some(g=>g&&g.dream),turn=(replay?'replay:':dream?'dream:':'live:')+String((groups[0]&&groups[0].runId)||(groups[0]&&groups[0].key)||groups[0].firstTs||0);
  if(turn!==speechTurnKey){clearSpeechEntries(true);speechTurnKey=turn;speechReplay=!!replay;speechDream=dream;speechPlaying=true;speechManual=false;updateSpeechStatus()}else{speechDream=dream;updateSpeechStatus()}
  const wanted=new Set();groups.forEach((g,i)=>{const key=bubbleKey(g,replay);wanted.add(key);const st=speechStates.get(key);if(st)updateSpeechEntry(st,g,i);else makeSpeechEntry(g,key,i,replay)});
  [...speechStates.entries()].forEach(([key,st])=>{if(wanted.has(key))return;speechStates.delete(key);if(st&&st.el)st.el.remove()});
  [...speechStates.values()].sort((a,b)=>a.order-b.order).forEach(st=>x.track.appendChild(st.el));updateSpeechStatus();requestAnimationFrame(()=>{layoutBubbles();speechScrollToBottom()});scheduleSpeechReveal()
 }
 function clearLiveBubbles(){clearSpeechEntries(false);if(bubblesRoot)bubblesRoot.style.bottom=''}
 function renderBubbles(force,replay){if(replay){renderSpeechGroups(liveSpeechGroups(!!force),true);return}speechReplay=false;renderSpeechGroups(liveSpeechGroups(!!force),false)}
 function replayLast(){
  const all=groupedMessages(),dream=holoDreamSpeechGroups(),imgs=(cur&&cur.msgs||[]).filter(m=>m&&m.w==='character'&&(m.imgId||m.img));if(!all.length&&!dream.length&&!imgs.length){try{toastInfo('Revoir','Aucun échange à rejouer.')}catch(e){}return}
  const dreamTs=dream.length?Number(dream[dream.length-1].ts)||0:0,normalTs=all.length?Number(all[all.length-1].ts)||0:0;if(dreamTs>normalTs)renderSpeechGroups(dream,true);else{let start=Math.max(0,all.length-1);for(let i=all.length-1;i>=0;i--){if(all[i].w==='v'){start=i;break}}const seq=all.slice(start);renderSpeechGroups(seq,true)};
  const lastImg=imgs[imgs.length-1];if(lastImg){void sceneMediaAsset(lastImg).then(asset=>{if(!asset||!H.active)return;openSceneSharedMediaPreview(lastImg,asset)})}
 }
 function openSceneSharedMediaPreview(m,asset){if(!cardsRoot||!asset)return;cardsRoot.innerHTML='';const card=document.createElement('div');card.className='hs-scene-media-card';const media=asset.video?document.createElement('video'):document.createElement('img');media.className='hs-card-media';media.src=asset.src;if(asset.video){media.muted=true;media.playsInline=true}else media.alt=m.cap||'Image';const meta=document.createElement('div');meta.className='hs-card-meta';const b=document.createElement('b');b.textContent=(m.cap||'Média').slice(0,100);const i=document.createElement('i');i.textContent='REVOIR';meta.append(b,i);card.append(media,meta);card.onclick=()=>{try{openZoom(asset.src,!!asset.video,(m.cap||'Média')+' · REVOIR')}catch(_){ }};cardsRoot.appendChild(card);requestAnimationFrame(()=>{card.classList.add('on');layoutBubbles()});later(()=>{if(card.isConnected)sceneMediaRemove()},6500)}
 H.replay=replayLast;
 function renderAll(force){
  const c=cNow();if(!c||!cur)return;nameEl.textContent=hname(c);moodSnapshot=snapshotMood();pauseNonSceneMedia();if(force){mediaIndex=-1;mediaKey='';mediaSeq++}paintMedia();renderBubbles(false,false);void renderSceneMediaCard();setOrbState();
 }
 function setOrbState(){
  if(H.voiceCall&&agentCall){paintAgentCallUi(agentCall);return}
  const speaking=!!(typeof busy!=='undefined'&&busy);orb.classList.toggle('speaking',speaking);orb.classList.toggle('busy',speaking&&H.ring==='closed');
  orb.classList.remove('call','user-speaking','waiting');
  if(orb.querySelector('.hs-call-hang'))orb.innerHTML='';
  if(H.ring==='sub')orbLabel.textContent='RETOUR';
  else if(H.ring==='main')orbLabel.textContent='AGIR';
  else orbLabel.textContent=speaking?'LOLA PARLE':'PARLER';
 }
 setInterval(()=>{if(H.active)setOrbState()},400);
 function closeRing(){H.ring='closed';ring.classList.remove('open');ring.querySelectorAll('.hs-satellite').forEach(x=>x.remove());orbLabel.textContent=H.voiceCall?'RACCROCHER':'PARLER';requestAnimationFrame(layoutBubbles)}
 function sat(label,ico,angle,radius,fn){
  const b=document.createElement('button');b.className='hs-satellite';b.innerHTML=(icon[ico]||'')+'<b>'+label+'</b>';
  const rad=(Number(angle)||0)*(Math.PI/180),r=Number(radius)||116;
  b.style.setProperty('--sat-x',(Math.cos(rad)*r).toFixed(1)+'px');
  b.style.setProperty('--sat-y',(Math.sin(rad)*r).toFixed(1)+'px');
  b.style.setProperty('--float-duration',(4.8+Math.random()*2.2).toFixed(2)+'s');
  b.style.setProperty('--float-delay',(-Math.random()*4.2).toFixed(2)+'s');
  b.style.setProperty('--float-x',(2.7+Math.random()*1.7).toFixed(1)+'px');
  b.style.setProperty('--float-y',(4.0+Math.random()*2.0).toFixed(1)+'px');
  b.style.setProperty('--float-x2',(1.1+Math.random()*1.1).toFixed(1)+'px');
  b.style.setProperty('--float-y2',(1.0+Math.random()*1.2).toFixed(1)+'px');
  b.onclick=e=>{e.stopPropagation();fn()};ring.appendChild(b);return b
 }
 function ringMain(){
  if(H.voiceCall)return;closeRing();H.ring='main';ring.classList.add('open');
  sat('Partager','share',160,124,()=>ringShare());
  sat('Message','message',125,124,()=>ringMessage());
  sat('Interaction','interact',90,126,()=>ringInteraction());
  sat('HoloDream','dream',55,124,()=>{closeRing();closeInput();unmountLegacyDeck();holodreamComposer()});
  sat('Revoir','replay',20,124,()=>{closeRing();replayLast()});
  orbLabel.textContent='AGIR';requestAnimationFrame(layoutBubbles);
 }
 function subRing(items){
  if(H.voiceCall)return;closeRing();H.ring='sub';ring.classList.add('open');
  const angles=items.length===2?[132,48]:[145,90,35];
  items.forEach((it,i)=>sat(it[0],it[1],angles[i]||90,items.length===2?124:122,it[2]));
  orbLabel.textContent='RETOUR';requestAnimationFrame(layoutBubbles);
 }
 function ringMessage(){subRing([['Écrit','write',()=>{closeRing();openTextInput()}],['Vocal','mic',()=>{closeRing();startVoice()}]])}
 function ringShare(){subRing([['Spotify','spotify',()=>openLegacyTool(()=>musComposer())],['Trombone','clip',()=>{closeRing();attach&&attach.click()}]])}
 function openSceneInteractions(){
  closeRing();
  actionComposer();
  /* Dans la Scene, Événements possède son entrée propre : ne pas dupliquer l'ancien \"C'est arrivé\" dans Interactions. */
  setTimeout(()=>{
    const happened=document.querySelector('#actOverlay .happenedbtn, .actionoverlay .happenedbtn, .happenedbtn');
    if(happened) happened.remove();
  },0);
 }
 function ringInteraction(){subRing([['Interactions','interact',()=>openSceneInteractions()],['Événements','event',()=>openLegacyTool(()=>eventComposer())],['Refuge','refuge',()=>{closeRing();refugeOverlay()}]])}
 orb.addEventListener('pointerdown',e=>{if(H.voiceCall){orbLong=false;return}orbLong=false;orbPress=setTimeout(()=>{orbPress=null;orbLong=true;ringInteraction()},520)});
 orb.addEventListener('pointerup',e=>{
  if(H.voiceCall){if(orbPress){clearTimeout(orbPress);orbPress=null}void endAgentCall(true,'orb');return}
  if(orbPress){clearTimeout(orbPress);orbPress=null}
  if(orbLong){orbLong=false;return}
  if(typeof busy!=='undefined'&&busy&&typeof window.interruptPersonaTurn==='function'&&window.interruptPersonaTurn()){
   closeRing();orbLabel.textContent='INTERROMPU';later(()=>setOrbState(),260);return;
  }
  if(H.ring==='closed')ringMain();else if(H.ring==='sub')ringMain();else closeRing()
 });orb.addEventListener('pointercancel',()=>{if(orbPress)clearTimeout(orbPress);orbPress=null});
 scene.addEventListener('pointerdown',e=>{if(H.ring!=='closed'&&!e.target.closest('.hs-ring-wrap'))closeRing()});
 function mountLegacyDeck(){if(!deck||!toolHost)return;toolHost.classList.add('on');if(deck.parentNode!==toolHost)toolHost.appendChild(deck);deck.classList.remove('min')}
 function unmountLegacyDeck(){if(!deck||!toolHost)return;toolHost.classList.remove('on');if(deck.parentNode!==toolHost)toolHost.appendChild(deck)}
 function openLegacyTool(fn){closeRing();closeInput();mountLegacyDeck();try{fn()}catch(e){unmountLegacyDeck();try{toastInfo('Holophone',String(e&&e.message||e))}catch(_){}}}
 H.closeTool=silent=>{unmountLegacyDeck();if(!H.active&&!silent)try{deckBar()}catch(e){}};
 function closeInput(){inputPanel.classList.remove('on');if(toolHost)toolHost.classList.remove('on')}
 const baseRestoreDeck=typeof restoreDeck==='function'?restoreDeck:null;
 if(baseRestoreDeck&&!baseRestoreDeck.__scene){window.restoreDeck=function(){if(H.active){closeInput();unmountLegacyDeck();return}return baseRestoreDeck.apply(this,arguments)};window.restoreDeck.__scene=true}
 function sceneSendText(txt,ref){
  txt=String(txt||'').trim();if(!txt||!cur)return;cur.sug='';vSays(txt,ref||undefined);renderBubbles(false,false);
  if(ref){const c=cNow(),cible=ref.w==='character'?'ton message':'son message précédent';cur.ai.push({ts:nowTs(),role:'user',content:'[RÉPONSE CIBLÉE — '+uName(c)+' répond expressément à '+cible+' : « '+ref.text+' ».]\n'+txt})}
  else cur.ai.push({ts:nowTs(),role:'user',content:txt});try{clearWait(cNow(),cur)}catch(e){}saveConvs();queueTurn();
 }
 function openTextInput(ref){
  unmountLegacyDeck();inputPanel.innerHTML='';inputPanel.classList.add('on');
  const hd=document.createElement('div');hd.className='hs-input-head';hd.innerHTML='<span>'+(ref?'RÉPONSE CIBLÉE':'MESSAGE')+'</span><button type="button">×</button>';hd.querySelector('button').onclick=()=>closeInput();inputPanel.appendChild(hd);
  if(ref){const r=document.createElement('div');r.className='hs-input-ref';r.textContent='↪ '+(ref.text||'message');inputPanel.appendChild(r)}
  const row=document.createElement('div');row.className='hs-input-row';const ta=document.createElement('textarea');ta.rows=2;ta.placeholder='Écris…';const send=document.createElement('button');send.className='hs-send';send.textContent='➤';row.append(ta,send);inputPanel.appendChild(row);
  send.onclick=()=>{const t=ta.value.trim();if(!t)return;closeInput();sceneSendText(t,ref)};ta.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send.click()}};
  try{if(THEME&&THEME.kb==='holophone'){mountLegacyDeck();inputPanel.appendChild(deck);deck.innerHTML='';deck.appendChild(row);hkBind(ta,send)}else setTimeout(()=>ta.focus(),60)}catch(e){setTimeout(()=>ta.focus(),60)}
 }
 H.openTextInput=openTextInput;
 const baseReply=typeof replyComposer==='function'?replyComposer:null;
 if(baseReply&&!baseReply.__scene){window.replyComposer=function(m){if(H.active){const ref=replyRefOf(m);openTextInput(ref);return}return baseReply.apply(this,arguments)};window.replyComposer.__scene=true}
 function voiceClean(v,max){return String(v==null?'':v).replace(/\s+/g,' ').trim().slice(0,max||1400)}
 const VOICE_AUDIO_TAG_RE=/\[(?:avec\s+empathie|avec\s+confiance|chaleureusement|avec\s+excitation|avec\s+patience|avec\s+enthousiasme|s[ée]rieusement|ricanements?|rire|rires|soupirs?|laughs?|laughing|chuckles?|chuckling|sighs?|sighing|whispers?|whispering|warmly|empathetically|excitedly|seriously)\]/giu;
 function voiceCanonicalText(v,max){
  const raw=voiceClean(v,max||7000);if(!raw)return'';
  return voiceClean(raw.replace(VOICE_AUDIO_TAG_RE,' ').replace(/\s+([,.;!?…])/g,'$1'),max||7000);
 }
 function voiceDate(ts){try{return new Date(Number(ts)||Date.now()).toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'})}catch(_){return''}}
 function voiceUserName(c){try{return uName(c)}catch(_){return 'Utilisateur'}}
 function voicePersonaName(c){return hname(c)||'Persona'}
 function voiceList(arr,max){return (arr||[]).slice(0,max||6).map(x=>typeof x==='string'?voiceClean(x,90):voiceClean((x&&x.name)||'',90)).filter(Boolean)}
 function buildVoiceContext(c,conv){
  const J=voicePersonaName(c),U=voiceUserName(c),out=[];
  out.push('CONTEXTE HOLOPHONE — CONVERSATION VOCALE');
  out.push('Tu es '+J+'. Tu es exactement la même Persona que dans la conversation écrite Holophone avec '+U+'. La voix est seulement un autre canal de cette même relation.');
  const identity=[c&&c.age?String(c.age)+' ans':'',c&&c.sex||'',c&&c.orient||''].filter(Boolean).join(' · ');
  if(identity)out.push('IDENTITÉ : '+J+' · '+identity+'.');
  if(c&&voiceClean(c.facts,1200))out.push('FAITS STABLES : '+voiceClean(c.facts,1200));
  if(c&&voiceClean(c.world,900))out.push('CADRE / MONDE : '+voiceClean(c.world,900));
  try{
   const m=window.Holo400&&Holo400.ensureMind?Holo400.ensureMind(c):c&&c.mind400,s=m&&m.spirit;
   if(s){
    if(voiceClean(s.summary,1500))out.push('ESPRIT ACTUEL : '+voiceClean(s.summary,1500));
    const vals=voiceList(s.values,7),tastes=voiceList(s.tastes,7),aversions=voiceList(s.aversions,5),attachments=voiceList(s.attachments,5);
    if(vals.length)out.push('VALEURS : '+vals.join(' · '));
    if(tastes.length)out.push('GOÛTS : '+tastes.join(' · '));
    if(aversions.length)out.push('RÉTICENCES : '+aversions.join(' · '));
    if(attachments.length)out.push('ATTACHEMENTS : '+attachments.join(' · '));
    const speech=[s.speech&&s.speech.tone,s.speech&&s.speech.rhythm,...((s.speech&&s.speech.habits)||[])].map(x=>voiceClean(x,100)).filter(Boolean);
    if(speech.length)out.push('MANIÈRE DE PARLER : '+speech.slice(0,6).join(' · '));
   }
   if(m&&Array.isArray(m.memories)&&m.memories.length){
    const chosen=m.memories.slice().sort((a,b)=>{const ia=Number(a&&a.analysis&&a.analysis.intensity)||0,ib=Number(b&&b.analysis&&b.analysis.intensity)||0;return ib-ia||(Number(b.ts)||0)-(Number(a.ts)||0)}).slice(0,7);
    const rows=chosen.map(mem=>{const a=mem.analysis||{},ess=voiceClean(a.essence||mem.description||'',260);return '• '+voiceDate(mem.ts)+' — '+voiceClean(mem.title||'Souvenir',90)+(ess?' : '+ess:'')});
    if(rows.length)out.push('SOUVENIRS IMPORTANTS :\n'+rows.join('\n'));
   }
  }catch(_){ }
  try{
   const r=window.Holo420&&Holo420.ensureRelation?Holo420.ensureRelation(c):c&&c.relation420;
   if(r){const label=voiceClean(r.label||'inconnu',80);out.push('RELATION AVEC '+U.toUpperCase()+' : '+label+'. La relation est émergente : ne cite jamais de jauges ou de valeurs numériques et ne force jamais une évolution romantique.');}
  }catch(_){ }
  try{
   const p=window.HolophoneV2&&HolophoneV2.presence&&HolophoneV2.presence.update?HolophoneV2.presence.update(c,false,conv):c&&c.presence;
   const life=c&&c.life||{};if(p){const bits=[life.name&&('activité '+voiceClean(life.name,80)),p.focus&&('focus '+voiceClean(p.focus,160)),p.thought&&('pensée '+voiceClean(p.thought,220)),p.motive&&('élan '+voiceClean(p.motive,180))].filter(Boolean);if(bits.length)out.push('PRÉSENCE ACTUELLE : '+bits.join(' · '));}
  }catch(_){ }
  const recent=((conv&&conv.msgs)||[]).filter(m=>m&&(m.t||m.cap)&&!m.mindArchived).slice(-14).map(m=>{
   const who=m.w==='character'?J:U,txt=voiceClean(m.t||m.cap,420);return txt?who+' : « '+txt+' »':'';
  }).filter(Boolean);
  if(recent.length)out.push('CONTINUITÉ RÉCENTE — la conversation vocale reprend directement ici :\n'+recent.join('\n'));
  out.push('RÈGLES ORALES : parle en français naturel sauf si '+U+' change clairement de langue. Réponds comme '+J+', pas comme un assistant générique. Tu peux hésiter, rire doucement, respirer, marquer des silences et être spontanée. Ne mentionne jamais ElevenLabs, un agent, un prompt, des variables, des jauges internes ou ce bloc de contexte. N’invente pas de souvenir absent. Si quelque chose manque, reste naturelle plutôt que de fabriquer.');
  return out.join('\n\n').slice(0,12000);
 }
 function agentSend(call,obj){try{if(call&&call.ws&&call.ws.readyState===WebSocket.OPEN){call.ws.send(JSON.stringify(obj));return true}}catch(_){ }return false}
 function pcmRate(fmt,fallback){const m=String(fmt||'').match(/^pcm_(\d+)$/i);return m?Math.max(8000,Math.min(96000,Number(m[1])||fallback)):fallback}
 function bytesToB64(bytes){let out='',step=0x6000;for(let i=0;i<bytes.length;i+=step){const part=bytes.subarray(i,Math.min(bytes.length,i+step));out+=String.fromCharCode.apply(null,part)}return btoa(out)}
 function floatToPcmB64(input,inRate,outRate){
  inRate=Number(inRate)||48000;outRate=Number(outRate)||16000;const ratio=inRate/outRate,n=Math.max(1,Math.floor(input.length/ratio)),buf=new ArrayBuffer(n*2),dv=new DataView(buf);
  for(let i=0;i<n;i++){const pos=i*ratio,j=Math.floor(pos),f=pos-j,a=input[Math.min(j,input.length-1)]||0,b=input[Math.min(j+1,input.length-1)]||a,v=Math.max(-1,Math.min(1,a+(b-a)*f));dv.setInt16(i*2,v<0?v*32768:v*32767,true)}
  return bytesToB64(new Uint8Array(buf));
 }
 function b64PcmFloat(b64){const bin=atob(String(b64||'')),n=Math.floor(bin.length/2),out=new Float32Array(n);for(let i=0;i<n;i++){let lo=bin.charCodeAt(i*2)&255,hi=bin.charCodeAt(i*2+1)&255,v=(hi<<8)|lo;if(v&0x8000)v-=0x10000;out[i]=v/32768}return out}
 function stopAgentPlayback(call){if(!call)return;(call.playSources||[]).forEach(s=>{try{s.stop()}catch(_){ }try{s.disconnect()}catch(_){ }});call.playSources=[];call.playCursor=0;if(agentSpeakTimer){clearTimeout(agentSpeakTimer);agentSpeakTimer=null}}
 function playAgentPcm(call,b64){
  if(!call||!call.audioCtx||!b64)return;const ctx=call.audioCtx,rate=call.outputRate||16000,data=b64PcmFloat(b64);if(!data.length)return;
  const buffer=ctx.createBuffer(1,data.length,rate);buffer.copyToChannel(data,0);const src=ctx.createBufferSource();src.buffer=buffer;src.connect(ctx.destination);call.playSources=call.playSources||[];call.playSources.push(src);
  const at=Math.max(ctx.currentTime+.018,Number(call.playCursor)||ctx.currentTime+.018);src.start(at);call.playCursor=at+buffer.duration;src.onended=()=>{call.playSources=(call.playSources||[]).filter(x=>x!==src);try{src.disconnect()}catch(_){ }};
  if(call.state!=='waiting')setAgentCallState(call,'agent');
  if(agentSpeakTimer)clearTimeout(agentSpeakTimer);agentSpeakTimer=setTimeout(()=>{if(agentCall===call&&!call.closing&&call.state==='agent')setAgentCallState(call,'listen')},Math.max(180,(call.playCursor-ctx.currentTime)*1000+100));
 }
 async function prepareAgentAudio(call){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('Capture micro WebView indisponible.');
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error('Web Audio indisponible.');
  call.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
  call.audioCtx=new AC();try{await call.audioCtx.resume()}catch(_){ }
 }
 function startAgentMic(call){
  if(!call||!call.audioCtx||!call.stream||call.processor)return;const ctx=call.audioCtx,src=ctx.createMediaStreamSource(call.stream),proc=ctx.createScriptProcessor(4096,1,1),mute=ctx.createGain();mute.gain.value=0;
  proc.onaudioprocess=e=>{if(agentCall!==call||call.closing||!call.ready)return;try{const d=e.inputBuffer.getChannelData(0);agentSend(call,{user_audio_chunk:floatToPcmB64(d,ctx.sampleRate,call.inputRate||16000)})}catch(_){ }};
  src.connect(proc);proc.connect(mute);mute.connect(ctx.destination);call.inputSource=src;call.processor=proc;call.muteGain=mute;
 }
 function stopAgentMic(call){if(!call)return;try{if(call.processor){call.processor.onaudioprocess=null;call.processor.disconnect()}}catch(_){ }try{call.inputSource&&call.inputSource.disconnect()}catch(_){ }try{call.muteGain&&call.muteGain.disconnect()}catch(_){ }call.processor=null;call.inputSource=null;call.muteGain=null;try{call.stream&&call.stream.getTracks().forEach(t=>t.stop())}catch(_){ }call.stream=null}
 function voiceElapsed(call){const n=Math.max(0,Math.floor((Date.now()-(call&&call.startedAt||Date.now()))/1000));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
 function agentStatusText(call){const J=voicePersonaName(cNow()),U=voiceUserName(cNow());if(!call)return'';if(call.state==='connecting')return'CONNEXION À '+J.toUpperCase();if(call.state==='waiting')return'ATTENTE · '+voiceElapsed(call);if(call.state==='user')return U.toUpperCase()+' PARLE · '+voiceElapsed(call);if(call.state==='agent')return J.toUpperCase()+' PARLE · '+voiceElapsed(call);if(call.state==='ending')return'FIN D’APPEL · '+voiceElapsed(call);return'ÉCOUTE · '+voiceElapsed(call)}
 function paintAgentCallUi(call){
  if(!call||!H.voiceCall)return;orb.classList.add('call');orb.classList.toggle('speaking',call.state==='agent');orb.classList.toggle('user-speaking',call.state==='user');orb.classList.toggle('waiting',call.state==='waiting');orb.classList.remove('busy');
  if(!orb.querySelector('.hs-call-hang'))orb.innerHTML='<span class="hs-call-hang">'+icon.hang+'</span>';orbLabel.textContent='RACCROCHER';
  voiceState.classList.add('on','call');voiceState.textContent=agentStatusText(call)+'\nTouche le cercle pour raccrocher';
 }
 function clearAgentCallUi(){H.voiceCall=false;orb.classList.remove('call','speaking','user-speaking','waiting','busy');if(orb.querySelector('.hs-call-hang'))orb.innerHTML='';voiceState.classList.remove('on','call');voiceState.textContent='';if(agentClockTimer){clearInterval(agentClockTimer);agentClockTimer=null}setOrbState()}
 function setAgentCallState(call,state){if(!call||agentCall!==call)return;call.state=state;paintAgentCallUi(call)}
 function agentSerializable(call){return{version:2,id:call.id,agentId:call.agentId,personaId:call.personaId,convId:call.convId,startedAt:call.startedAt,endedAt:call.endedAt||0,elevenConversationId:call.elevenConversationId||'',contextRevision:call.contextRevision||'',turns:(call.turns||[]).map(t=>({role:t.role,text:t.text,rawText:t.rawText||'',ts:t.ts,eventId:t.eventId||'',responseId:t.responseId||''})),committed:false}}
 function persistAgentPending(call,immediate){
  if(!call)return;if(agentPersistTimer){clearTimeout(agentPersistTimer);agentPersistTimer=null}const run=()=>{const c=(CONTACTS||[]).find(x=>x&&x.id===call.personaId);if(!c)return;c.voice450Pending=agentSerializable(call);Promise.resolve(saveContacts()).catch(()=>{})};if(immediate)run();else agentPersistTimer=setTimeout(run,180)
 }
 function addAgentTurn(call,role,text,meta){
  const raw=voiceClean(text,7000),canonical=voiceCanonicalText(raw,7000);if(!call||!canonical)return null;meta=meta||{};const eid=meta.eventId!=null?String(meta.eventId):'';
  if(eid&&call.eventIds.has(role+':'+eid))return null;if(eid)call.eventIds.add(role+':'+eid);
  const last=call.turns[call.turns.length-1];if(last&&last.role===role&&last.text===canonical&&Date.now()-last.ts<2500)return last;
  const t={role,text:canonical,rawText:raw!==canonical?raw:'',ts:Date.now(),eventId:eid,responseId:meta.responseId?String(meta.responseId):''};call.turns.push(t);persistAgentPending(call,false);return t
 }
 function correctAgentTurn(call,evt){const e=evt&&evt.agent_response_correction_event||{},raw=voiceClean(e.corrected_agent_response,7000),txt=voiceCanonicalText(raw,7000);if(!txt||!call)return;for(let i=call.turns.length-1;i>=0;i--){if(call.turns[i].role==='assistant'){call.turns[i].text=txt;call.turns[i].rawText=raw!==txt?raw:'';call.turns[i].ts=Date.now();persistAgentPending(call,false);return}}}
 async function clearPendingVoice(c,id){if(!c||!c.voice450Pending)return;if(!id||c.voice450Pending.id===id){delete c.voice450Pending;await Promise.resolve(saveContacts()).catch(()=>{})}}
 async function migrateVoice451Canonical(c){
  if(!c)return false;let changed=false;
  for(const conv of (CONVS||[]).filter(v=>v&&v.cid===c.id)){
   const byTs=new Map();for(const m of (conv.msgs||[]))if(m&&m.voiceAgent){const before=voiceClean(m.t||m.cap,7000),canon=voiceCanonicalText(before,7000);if(before&&canon&&before!==canon){if(!m.voiceRaw)m.voiceRaw=before;m.t=canon;changed=true}byTs.set(Number(m.ts)||0,m)}
   for(const a of (conv.ai||[])){
    const m=byTs.get(Number(a&&a.ts)||0);if(!m||!a)continue;
    if(!a.voiceAgent||!a.voiceSessionId){a.voiceAgent=true;a.voiceSessionId=m.voiceSessionId||'';a.elevenConversationId=m.elevenConversationId||'';changed=true}
    if(m.voiceRaw&&!a.voiceRaw){a.voiceRaw=m.voiceRaw;changed=true}
    if(a.role==='assistant'){
      try{const o=JSON.parse(String(a.content||''));if(o&&Array.isArray(o.m)){const next=o.m.map(x=>voiceCanonicalText(x,7000)).filter(Boolean);const encoded=JSON.stringify(Object.assign({},o,{m:next}));if(encoded!==a.content){a.content=encoded;changed=true}}}catch(_){ }
    }else if(a.role==='user'){
      const canon=voiceCanonicalText(a.content,7000);if(canon&&canon!==a.content){a.content=canon;changed=true}
    }
   }
   if(Array.isArray(conv.voiceSessions))for(const v of conv.voiceSessions)if(v&&v.id&&!v.geminiBridge){v.geminiBridge='pending';changed=true}
  }
  if(changed)await saveConvs();return changed
 }
 async function postVoiceBatch(c,conv){try{if(window.HolophoneV2&&typeof HolophoneV2.scheduleEpisode==='function')HolophoneV2.scheduleEpisode(c,conv)}catch(_){ }try{if(window.HolophoneV2&&HolophoneV2.presence&&typeof HolophoneV2.presence.update==='function')HolophoneV2.presence.update(c,true,conv)}catch(_){ }try{if(window.Holo420&&typeof Holo420.scheduleEvaluation==='function')Holo420.scheduleEvaluation(c,conv,180)}catch(_){ }try{await saveContacts()}catch(_){ }}
 async function commitVoice450Payload(payload){
  if(!payload||!payload.id)return false;const c=(CONTACTS||[]).find(x=>x&&x.id===payload.personaId);if(!c)return false;c.voice450History=Array.isArray(c.voice450History)?c.voice450History:[];
  if(c.voice450History.some(x=>x&&x.id===payload.id)){await clearPendingVoice(c,payload.id);return false}
  const conv=(CONVS||[]).find(v=>v&&v.id===payload.convId&&v.cid===c.id)||latestConversation(c);const turns=(payload.turns||[]).filter(t=>t&&voiceClean(t.text,7000));if(!conv||!turns.length){await clearPendingVoice(c,payload.id);return false}
  let lastTs=Math.max(0,...((conv.msgs||[]).map(m=>Number(m&&m.ts)||0))),rawTagTurns=0;for(const t of turns){const raw=voiceClean(t.rawText||t.text,7000),txt=voiceCanonicalText(t.text||raw,7000);if(!txt)continue;let ts=Math.max(lastTs+1,Number(t.ts)||Date.now());lastTs=ts;if(raw&&raw!==txt)rawTagTurns++;const common={t:txt,ts,voiceAgent:true,voiceSessionId:payload.id,elevenConversationId:payload.elevenConversationId||''};if(raw&&raw!==txt)common.voiceRaw=raw;if(t.role==='assistant'){conv.msgs.push(Object.assign({w:'character'},common));conv.ai.push({ts,role:'assistant',content:JSON.stringify({m:[txt],mood:'',lvl:2}),voiceAgent:true,voiceSessionId:payload.id,elevenConversationId:payload.elevenConversationId||'',voiceRaw:raw&&raw!==txt?raw:''})}else{conv.msgs.push(Object.assign({w:'v'},common));conv.ai.push({ts,role:'user',content:txt,voiceAgent:true,voiceSessionId:payload.id,elevenConversationId:payload.elevenConversationId||'',voiceRaw:raw&&raw!==txt?raw:''})}}
  conv.voiceSessions=Array.isArray(conv.voiceSessions)?conv.voiceSessions:[];conv.voiceSessions.push({id:payload.id,agentId:payload.agentId||'',elevenConversationId:payload.elevenConversationId||'',startedAt:Number(payload.startedAt)||0,endedAt:Number(payload.endedAt)||Date.now(),turnCount:turns.length,rawTagTurns,geminiBridge:'pending'});conv.voiceSessions=conv.voiceSessions.slice(-24);
  c.voice450History.push({id:payload.id,convId:conv.id,elevenConversationId:payload.elevenConversationId||'',startedAt:Number(payload.startedAt)||0,endedAt:Number(payload.endedAt)||Date.now(),turnCount:turns.length});c.voice450History=c.voice450History.slice(-24);if(c.voice450Pending&&c.voice450Pending.id===payload.id)delete c.voice450Pending;
  try{clearWait(c,conv)}catch(_){ }await saveConvs();await saveContacts();if(cur&&cur.id===conv.id&&H.active)renderBubbles(false,false);void postVoiceBatch(c,conv);return true
 }
 async function recoverVoice450(c,conv){
  const p=c&&c.voice450Pending;if(!p||p.committed||!Array.isArray(p.turns)||!p.turns.length)return false;if(p.convId&&conv&&p.convId!==conv.id){const old=(CONVS||[]).find(v=>v&&v.id===p.convId);if(old)return commitVoice450Payload(p)}return commitVoice450Payload(p)
 }
 function cleanupAgentResources(call){
  if(!call)return;if(call.connectTimer){clearTimeout(call.connectTimer);call.connectTimer=null}if(agentPersistTimer){clearTimeout(agentPersistTimer);agentPersistTimer=null}if(agentVadTimer){clearTimeout(agentVadTimer);agentVadTimer=null}if(agentSpeakTimer){clearTimeout(agentSpeakTimer);agentSpeakTimer=null}stopAgentMic(call);stopAgentPlayback(call);try{if(call.ws&&call.ws.readyState<2)call.ws.close(1000,'Holophone end')}catch(_){ }call.ws=null;try{call.audioCtx&&call.audioCtx.close()}catch(_){ }call.audioCtx=null
 }
 async function finalizeAgentCall(call,showError){
  if(!call||call.finalized)return;call.finalized=true;call.endedAt=Date.now();const hadTurns=!!(call.turns&&call.turns.length);cleanupAgentResources(call);if(agentCall===call)agentCall=null;clearAgentCallUi();if(hadTurns){await commitVoice450Payload(agentSerializable(call));try{toastInfo('Vocal','Conversation vocale réintégrée dans Holophone.')}catch(_){ }}else{const c=(CONTACTS||[]).find(x=>x&&x.id===call.personaId);await clearPendingVoice(c,call.id);const noTranscript=call.ready&&call.audioReceived?'Aucun transcript reçu. Active user_transcript et agent_response dans les Client events de ton ElevenAgent.':'';if(showError||noTranscript)try{toastInfo('Vocal',showError||noTranscript)}catch(_){ }}
 }
 async function failAgentCall(call,msg){if(!call||call.finalized)return;call.closing=true;try{call.ws&&call.ws.close()}catch(_){ }await finalizeAgentCall(call,msg||'Connexion ElevenAgents interrompue.')}
 function handleAgentEvent(call,data){
  if(!call||agentCall!==call||!data)return;const type=String(data.type||'');
  if(call.closing&&!['ping','user_transcript','agent_response','agent_response_correction'].includes(type))return;
  if(type==='ping'){const p=data.ping_event||{};setTimeout(()=>agentSend(call,{type:'pong',event_id:p.event_id}),Math.max(0,Number(p.ping_ms)||0));return}
  if(type==='conversation_initiation_metadata'){
   const m=data.conversation_initiation_metadata_event||{};call.elevenConversationId=String(m.conversation_id||'');const inf=String(m.user_input_audio_format||'pcm_16000'),outf=String(m.agent_output_audio_format||'pcm_16000');call.inputRate=pcmRate(inf,0);call.outputRate=pcmRate(outf,0);
   if(!call.inputRate||!call.outputRate){void failAgentCall(call,'Configure l’agent ElevenLabs en audio PCM (ex. pcm_16000) pour Holophone.');return}
   call.ready=true;if(call.connectTimer){clearTimeout(call.connectTimer);call.connectTimer=null}startAgentMic(call);persistAgentPending(call,false);setAgentCallState(call,'listen');return
  }
  if(type==='queue_status'){const st=data.queue_status_event&&data.queue_status_event.status;if(st==='waiting')setAgentCallState(call,'waiting');else if(st==='admitted')setAgentCallState(call,'listen');else if(st==='timed_out')void failAgentCall(call,'Tous les agents ElevenLabs sont occupés.');return}
  if(type==='vad_score'){const score=Number(data.vad_score_event&&data.vad_score_event.vad_score)||0;if(score>.62&&call.state!=='agent'){setAgentCallState(call,'user');if(agentVadTimer)clearTimeout(agentVadTimer);agentVadTimer=setTimeout(()=>{if(agentCall===call&&!call.closing&&call.state==='user')setAgentCallState(call,'listen')},430)}return}
  if(type==='user_transcript'){const e=data.user_transcription_event||{};addAgentTurn(call,'user',e.user_transcript,{eventId:e.event_id});return}
  if(type==='agent_response'){const e=data.agent_response_event||{};addAgentTurn(call,'assistant',e.agent_response,{eventId:e.event_id,responseId:e.response_id});return}
  if(type==='agent_response_correction'){correctAgentTurn(call,data);return}
  if(type==='audio'){const e=data.audio_event||{};call.audioReceived=true;playAgentPcm(call,e.audio_base_64);return}
  if(type==='interruption'){stopAgentPlayback(call);setAgentCallState(call,'user');return}
  if(type==='agent_response_complete'){if(!(call.playSources||[]).length)setAgentCallState(call,'listen');return}
  if(type==='client_error'){const e=data.client_error||data.client_error_event||{};void failAgentCall(call,voiceClean(e.message||e.error||'Erreur ElevenAgents.',400));return}
 }
 async function startVoice(){
  if(agentCall){await endAgentCall(true,'toggle');return}const c=cNow();if(!c||!cur)return;const agentId=voiceClean((typeof VOICE!=='undefined'&&VOICE&&VOICE.agentId)||'',220);
  if(!agentId){try{toastInfo('Vocal','Renseigne d’abord l’identifiant ElevenAgent dans Panneau de contrôle → Voix.')}catch(_){ }return}
  closeRing();closeInput();const call={id:'vc45'+Date.now().toString(36)+Math.random().toString(36).slice(2,8),agentId,personaId:c.id,convId:cur.id,startedAt:Date.now(),endedAt:0,elevenConversationId:'',contextRevision:'4.7.1-'+Date.now(),turns:[],eventIds:new Set(),state:'connecting',ready:false,closing:false,finalized:false,ws:null,stream:null,audioCtx:null,inputRate:16000,outputRate:16000,playSources:[],playCursor:0};
  agentCall=call;H.voiceCall=true;paintAgentCallUi(call);persistAgentPending(call,true);agentClockTimer=setInterval(()=>{if(agentCall===call)paintAgentCallUi(call)},1000);
  try{await prepareAgentAudio(call)}catch(e){await failAgentCall(call,'Micro indisponible : '+String(e&&e.message||e));return}
  let ws;try{ws=new WebSocket('wss://api.elevenlabs.io/v1/convai/conversation?agent_id='+encodeURIComponent(agentId));call.ws=ws}catch(e){await failAgentCall(call,'Impossible d’ouvrir ElevenAgents : '+String(e&&e.message||e));return}
  call.connectTimer=setTimeout(()=>{if(agentCall===call&&!call.ready)void failAgentCall(call,'ElevenAgents ne répond pas. Vérifie l’Agent ID et que l’agent est public.')},14000);
  ws.onopen=()=>{if(agentCall!==call||call.closing)return;const context=buildVoiceContext(c,cur);agentSend(call,{type:'conversation_initiation_client_data',dynamic_variables:{persona_name:voicePersonaName(c),user_name:voiceUserName(c),holophone_context:context}})};
  ws.onmessage=ev=>{try{handleAgentEvent(call,JSON.parse(ev.data))}catch(_){ }};
  ws.onerror=()=>{if(agentCall===call&&!call.closing)void failAgentCall(call,'Connexion ElevenAgents impossible. Vérifie que l’agent est public.')};
  ws.onclose=ev=>{if(agentCall!==call||call.finalized||call.closing)return;const why=Number(ev&&ev.code)===4300?'File d’attente ElevenAgents expirée.':Number(ev&&ev.code)===1000?'':'Connexion ElevenAgents fermée ('+String(ev&&ev.code||'')+').';void finalizeAgentCall(call,why)};
 }
 async function endAgentCall(userInitiated,reason){
  const call=agentCall;if(!call||call.finalized)return;call.closing=true;setAgentCallState(call,'ending');stopAgentMic(call);stopAgentPlayback(call);if(userInitiated)await new Promise(r=>setTimeout(r,620));try{if(call.ws&&call.ws.readyState<2)call.ws.close(1000,reason||'user hangup')}catch(_){ }await finalizeAgentCall(call,'')
 }
 async function stopVoice(){return endAgentCall(true,'stopVoice')}
 H.stopVoice=stopVoice;H.startVoice=startVoice;H.endVoiceCall=endAgentCall;H.buildVoiceContext=buildVoiceContext;
 if(attach)attach.onchange=async e=>{
  const f=e.target.files&&e.target.files[0];e.target.value='';if(!f||!cur)return;
  if(/^image\//i.test(f.type||'')){try{const data=/gif/i.test(f.type||'')?await fileData(f):await shrink(f,1200);if(/gif/i.test(f.type||'')){await sendUserGif(data,f.name||'GIF');return}let fid='';try{fid=await keepImage(data)}catch(_){};push(fid?{w:'v',imgId:fid,cap:f.name||'image',ts:nowTs()}:{w:'v',img:data,cap:f.name||'image',ts:nowTs()});cur.ai.push({ts:nowTs(),role:'user',content:'[MEDIA_IMAGE — '+uName(cNow())+' t’envoie une image « '+String(f.name||'image').slice(0,160)+' ». Regarde ce que montre l’image et réagis naturellement.]',img:data});await saveConvs();queueTurn();return}catch(err){try{toastInfo('Partage',String(err&&err.message||err))}catch(_){}}}
  try{const fid='file_'+uid();await idbPut(fid,f);push({w:'v',t:'',fileId:fid,fileName:f.name,fileType:f.type||'application/octet-stream',fileSize:f.size||0,ts:nowTs()});cur.ai.push({ts:nowTs(),role:'user',content:'[FICHIER PARTAGÉ — '+f.name+' · '+(f.type||'type inconnu')+' · '+(f.size||0)+' octets. Le fichier est conservé localement mais son contenu n\'est pas transmis au modèle dans cette version.]'});await saveConvs();queueTurn();try{toastInfo('Partage','Fichier conservé localement. Son contenu n\'est pas encore interprété par Gemini.')}catch(_){}}
  catch(err){try{toastInfo('Partage','Échec — '+String(err&&err.message||err))}catch(_){}}
 };
 function showTutorialOnce(){
  try{Store.get('v7.sceneTutorial').then(v=>{if(v)return;tut.classList.add('on')})}catch(e){}
 }
 q('#hsTutorialOk').onclick=()=>{tut.classList.remove('on');try{Store.set('v7.sceneTutorial','1')}catch(e){}};
 let swipeStart=null,touches=[];
 scene.addEventListener('touchstart',e=>{if(e.touches.length===2){touches=[...e.touches].map(t=>({x:t.clientX,y:t.clientY}));return}if(e.touches.length===1&&!e.target.closest('.hs-bubble,.hs-speech-zone,.hs-scene-media-card,.hs-ring-wrap,.hs-input-panel,.hs-legacy-panel'))swipeStart={x:e.touches[0].clientX,y:e.touches[0].clientY}}, {passive:true});
 scene.addEventListener('touchend',e=>{if(touches.length===2&&e.changedTouches.length){touches=[];return}swipeStart=null},{passive:true});
 scene.addEventListener('touchmove',e=>{if(touches.length===2&&e.touches.length===2){const d0=Math.hypot(touches[0].x-touches[1].x,touches[0].y-touches[1].y),d1=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);if(d0-d1>62){touches=[];home()}}},{passive:true});
 const basePush=typeof push==='function'?push:null;
 if(basePush&&!basePush.__scene){window.push=function(m){if(m&&m.w==='character'&&(m.imgId||m.img)&&m.sceneMediaUnseen===undefined)m.sceneMediaUnseen=true;const r=basePush.apply(this,arguments);if(m&&m.w==='character'&&(m.imgId||m.img))try{saveConvs()}catch(_){}if(H.active&&!H.journal){renderBubbles(false,false);void renderSceneMediaCard();if(m&&m.w==='character'&&m.act)trySceneEvent(m)}return r};window.push.__scene=true}
 const baseDeliver=typeof deliver==='function'?deliver:null;
 if(baseDeliver&&!baseDeliver.__sceneMedia){window.deliver=async function(conv,o,ct){const before=(conv&&conv.msgs||[]).length,r=await baseDeliver.apply(this,arguments),added=(conv&&conv.msgs||[]).slice(before);let changed=false;added.forEach(m=>{if(m&&m.w==='character'&&(m.imgId||m.img)&&m.sceneMediaUnseen===undefined){m.sceneMediaUnseen=true;changed=true}});if(changed)try{await saveConvs()}catch(_){ }if(H.active&&cur&&conv&&cur.id===conv.id){renderBubbles(false,false);void renderSceneMediaCard()}return r};window.deliver.__sceneMedia=true}
 window.addEventListener('resize',()=>{if(H.active)requestAnimationFrame(layoutBubbles)});
 const baseCharacterSays=typeof characterSays==='function'?characterSays:null;
 if(baseCharacterSays&&!baseCharacterSays.__scene){window.characterSays=async function(){if(H.active)orb.classList.add('speaking');try{return await baseCharacterSays.apply(this,arguments)}finally{if(H.active)later(()=>orb.classList.remove('speaking'),240)}};window.characterSays.__scene=true}
 const baseMood=typeof moodStep==='function'?moodStep:null;
 if(baseMood&&!baseMood.__scene){window.moodStep=function(){const before=snapshotMood(),r=baseMood.apply(this,arguments),after=snapshotMood();if(H.active&&moodChanged(before,after))pulseSpirit();return r};window.moodStep.__scene=true}
 function decorateActivityAvatars(){
  const c=cNow(),list=q('#cfgList');if(!c||!list)return;const cards=[...list.querySelectorAll('.card.h')];
  cards.forEach((card,i)=>{const a=(c.av||[])[i],ctl=card.querySelector('.ctl');if(!a||!ctl||!isVid(a)||ctl.querySelector('.hs-activity-avatar'))return;const b=document.createElement('button');b.type='button';b.className='mini hs-activity-avatar'+(a.sceneActivity==='music_listen'?' g':'');b.textContent=a.sceneActivity==='music_listen'?'✓ Écoute musique':'Avatar · écoute musique';b.onclick=async()=>{const active=a.sceneActivity==='music_listen';(c.av||[]).forEach(x=>{if(x&&x.sceneActivity==='music_listen')x.sceneActivity=''});if(!active){a.sceneActivity='music_listen';a.sceneRole='activity';a.mood='';a.nu=''}await saveContacts();decorateActivityAvatars();buildCfg()};ctl.insertBefore(b,ctl.querySelector('button.mini'))});
  const cfg=list.closest('.cfg');if(cfg&&!cfg.querySelector('.hs-activity-note')){const n=document.createElement('div');n.className='note hs-activity-note';n.style.fontSize='13px';n.innerHTML='<b>Avatar d’activité.</b> Marque une vidéo « Écoute musique ». Elle remplace temporairement l’avatar émotionnel quand une musique Spotify vient de t’être partagée, puis Lola revient automatiquement à son état courant.';cfg.insertBefore(n,list)}
 }
 if(typeof buildCfg==='function'&&!buildCfg.__hsActivity){const baseBuildCfg=buildCfg;window.buildCfg=function(){const r=baseBuildCfg.apply(this,arguments);setTimeout(decorateActivityAvatars,0);return r};window.buildCfg.__hsActivity=true}
 if(typeof moodIdx==='function'&&!moodIdx.__hsActivity){const baseMoodIdx=moodIdx;window.moodIdx=function(c,conv){const av=(c&&c.av)||[],normal=av.filter(a=>!a.sceneActivity);if(normal.length&&normal.length!==av.length){const cc=Object.assign({},c,{av:normal}),j=baseMoodIdx(cc,conv),chosen=normal[j]||normal[0],idx=av.indexOf(chosen);if(idx>=0)return idx}return baseMoodIdx(c,conv)};window.moodIdx.__hsActivity=true}
 function trySceneEvent(m){
  const c=cNow();if(!c||!m||!m.act)return;const key=norm((m.act.label||'')+' '+(m.act.id||''));if(!key)return;
  const av=(c.av||[]).find(a=>isVid(a)&&String(a.sceneType||'').toUpperCase()==='EVENT'&&norm((a.sceneEvent||'')+' '+(a.name||'')).split(' ').some(w=>w&&key.includes(w)));
  if(av)playEventAvatar(av);
 }
 function wireLegacyCloseObserver(){
  if(!deck)return;const mo=new MutationObserver(()=>{if(deck.parentNode===legacyPanel&&deck.children.length===0)unmountLegacyDeck()});mo.observe(deck,{childList:true})
 }
 wireLegacyCloseObserver();wireHome();
 document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseSceneMedia()}else if(H.active){pauseNonSceneMedia();resumeSceneMedia();later(()=>resumeSceneMedia(),180)}});
 /* ===================== 4.7.1 — IDENTITÉ VISUELLE / CONSTELLATIONS ÉMOTIONNELLES ===================== */
 const VI={
  active:false,root:null,bg:null,fg:null,earth:null,ctx:null,fctx:null,ectx:null,raf:0,lastTs:0,
  W:6500,H:3000,cam:{x:3250,y:1500,zoom:.28},vw:0,vh:0,dpr:1,starLayers:[],nebulae:[],shooting:[],
  constellations:[],actions:[],selected:null,ray:null,editing:null,dirty:false,baseAv:[],draftAv:[],tempFids:new Set(),
  pointers:new Map(),gesture:null,vx:0,vy:0,reveal:new Map(),labelTimer:null,introPlaying:false,closing:false,
  focusFam:null,focusAction:null,focusReady:false,focusAnimating:false,focusZoom:1.8,
  resize:null,previousBack:null,pendingTarget:null
 };
 const VI_SHAPES={
  calme:[[-150,18],[-82,-56],[-6,-18],[74,48],[152,-8]],
  joie:[[-154,58],[-92,-18],[-32,-76],[28,-8],[96,-58],[154,34]],
  complice:[[-150,-28],[-72,46],[-8,-50],[70,38],[150,-16]],
  tendre:[[-142,52],[-72,-36],[-4,2],[66,-46],[144,28]],
  desir:[[-138,70],[-74,10],[-2,-68],[68,-4],[142,56]],
  triste:[[-116,-78],[-72,-16],[-30,44],[16,92],[72,42],[126,-26]],
  inquiet:[[-150,4],[-72,-68],[-10,22],[62,-46],[150,42]],
  colere:[[-166,72],[-116,-10],[-62,36],[-8,-78],[48,30],[108,-28],[166,68]],
  retrait:[[-164,8],[-102,-36],[-38,-12],[24,42],[88,16],[164,-22]],
  curieux:[[-148,48],[-76,-24],[-8,-62],[66,8],[148,-38]]
 };
 const VI_CENTERS={
  calme:[520,360],joie:[1760,610],complice:[3130,300],tendre:[4680,560],desir:[6100,930],
  triste:[880,2380],inquiet:[2240,1780],colere:[3530,2520],retrait:[4860,1900],curieux:[5980,2570]
 };
 const VI_ACTIONS=[{id:'music_listen',label:'Écouter de la musique',x:3290,y:790,color:'#fff1b8'}];
 function viClamp(n,a,b){return Math.max(a,Math.min(b,n))}
 function viWrapX(x){x%=VI.W;if(x<0)x+=VI.W;return x}
 function viDx(x,c){let d=x-c;if(d>VI.W/2)d-=VI.W;else if(d<-VI.W/2)d+=VI.W;return d}
 function viHash(s){let h=2166136261;for(const ch of String(s||'')){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
 function viRand(seed){let x=(seed>>>0)||0x12345678;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return((x>>>0)%1000000)/1000000}}
 function viCopyAv(av){try{return JSON.parse(JSON.stringify(av||[]))}catch(_){return (av||[]).map(a=>Object.assign({},a))}}
 function viCfg(c){
  c.visualIdentity=c.visualIdentity&&typeof c.visualIdentity==='object'?c.visualIdentity:{};
  c.visualIdentity.discovered=c.visualIdentity.discovered&&typeof c.visualIdentity.discovered==='object'?c.visualIdentity.discovered:{};
  return c.visualIdentity;
 }
 function viFamilyColor(fam){try{const f=famOf(fam);return f&&f[2]||'#d8e8ff'}catch(_){return'#d8e8ff'}}
 function viTargetKey(t){return t.kind==='emotion'?(t.fam+':'+(t.nu||'*')):t.kind==='action'?('action:'+t.id):'unassigned'}
 function viTargetLabel(t){
  if(t.kind==='action')return t.label||t.id;
  if(t.kind==='unassigned')return'Visuels libres';
  try{return t.nu?nuLabel(t.nu):moodName(t.fam)}catch(_){return t.nu||t.fam}
 }
 function viIsNormalAvatar(a){return a&&String(a.sceneType||'').toUpperCase()!=='EVENT'}
 function viMediaIndices(t){
  const out=[];VI.draftAv.forEach((a,i)=>{if(!viIsNormalAvatar(a))return;
   if(t.kind==='action'){if(String(a.sceneActivity||'')===t.id)out.push(i);return}
   if(t.kind==='unassigned'){if(!a.sceneActivity&&!a.mood&&!a.nu)out.push(i);return}
   if(a.sceneActivity)return;
   if(String(a.mood||'')!==t.fam)return;
   if(t.nu){if(String(a.nu||'')===t.nu)out.push(i)}else if(!a.nu)out.push(i);
  });return out
 }
 function viMasterHasMedia(fam){return viMediaIndices({kind:'emotion',fam,nu:''}).length>0}
 function viBuildWorld(c){
  VI.constellations=[];
  const nuByFam={};Object.keys(NU||{}).forEach(n=>{const f=NU[n];(nuByFam[f]||(nuByFam[f]=[])).push(n)});
  (FAM||[]).forEach(f=>{
   const fam=f[0],label=f[1],center=VI_CENTERS[fam]||[VI.W/2,VI.H/2],nus=nuByFam[fam]||[],shape=VI_SHAPES[fam]||[];
   const stars=[{kind:'emotion',fam,nu:'',label,x:center[0]+(shape[0]?shape[0][0]:0),y:center[1]+(shape[0]?shape[0][1]:0),master:true}];
   nus.forEach((nu,i)=>{const p=shape[i+1]||[i*60,0];stars.push({kind:'emotion',fam,nu,label:nuLabel(nu),x:center[0]+p[0],y:center[1]+p[1],master:false})});
   VI.constellations.push({fam,label,color:f[2],cx:center[0],cy:center[1],stars});
  });
  VI.actions=VI_ACTIONS.map(a=>Object.assign({kind:'action'},a));
  if(viMediaIndices({kind:'unassigned'}).length)VI.actions.push({kind:'unassigned',id:'unassigned',label:'Visuels libres',x:2130,y:2050,color:'#b8d7ff'});
 }
 function viBuildDecor(c){
  const base=viHash((c&&c.id)||'holophone')^0x4710;
  const specs=[
   {w:1780,h:1080,count:520,par:.035,size:.72,alpha:.72,seed:0x11},
   {w:2230,h:1320,count:270,par:.075,size:.96,alpha:.82,seed:0x27},
   {w:2860,h:1660,count:118,par:.125,size:1.24,alpha:.90,seed:0x43}
  ];
  VI.starLayers=specs.map(sp=>{const rnd=viRand(base^sp.seed),pts=[];for(let i=0;i<sp.count;i++){const warm=rnd(),tone=warm>.965?'#fff1d2':warm<.07?'#dcecff':'#f4f8ff';pts.push({x:rnd()*sp.w,y:rnd()*sp.h,r:.34+rnd()*1.18,a:(.22+rnd()*.78)*sp.alpha,tw:rnd()*Math.PI*2,sp:.18+rnd()*.72,tone,bright:rnd()>.91})}return Object.assign({},sp,{pts})});
  const rnd=viRand(base^0x99);VI.nebulae=[];for(let i=0;i<7;i++)VI.nebulae.push({x:rnd(),y:.18+rnd()*.76,rx:210+rnd()*430,ry:90+rnd()*190,a:.012+rnd()*.026,h:rnd()>.62?215:245,par:.018+rnd()*.030,phase:rnd()*2000});
 }
 async function viOrientationLock(){
  try{const P=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.HolophoneOrientation;if(P&&P.lockLandscape){await P.lockLandscape();return true}}catch(_){ }
  try{if(screen.orientation&&screen.orientation.lock){await screen.orientation.lock('landscape');return true}}catch(_){ }
  return false
 }
 async function viOrientationUnlock(){
  try{const P=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.HolophoneOrientation;if(P&&P.unlock){await P.unlock();return true}}catch(_){ }
  try{if(screen.orientation&&screen.orientation.unlock){screen.orientation.unlock();return true}}catch(_){ }
  return false
 }
 function viInjectDom(){
  if(VI.root)return VI.root;
  const root=document.createElement('div');root.id='hsVisualIdentity';root.className='hs-vi-root';root.innerHTML=`
   <canvas class="hs-vi-bg" aria-hidden="true"></canvas>
   <canvas class="hs-vi-fg" aria-hidden="true"></canvas>
   <button class="hs-vi-back" type="button" aria-label="Retour">‹</button>
   <button class="hs-vi-earth" type="button" aria-label="Recentrer le ciel"><canvas></canvas></button>
   <div class="hs-vi-intro" aria-live="polite"></div>
   <div class="hs-vi-label"></div>
   <div class="hs-vi-ray"></div>
   <div class="hs-vi-editor"></div>
   <button class="hs-vi-save" type="button">Sauvegarder</button>
   <div class="hs-vi-confirm"><div><p>Des changements n'ont pas été enregistrés.</p><button data-a="save">Enregistrer et quitter</button><button data-a="discard">Quitter sans enregistrer</button><button data-a="cancel">Rester ici</button></div></div>`;
  document.body.appendChild(root);VI.root=root;VI.bg=root.querySelector('.hs-vi-bg');VI.fg=root.querySelector('.hs-vi-fg');VI.earth=root.querySelector('.hs-vi-earth canvas');VI.ctx=VI.bg.getContext('2d');VI.fctx=VI.fg.getContext('2d');VI.ectx=VI.earth.getContext('2d');
  root.querySelector('.hs-vi-back').onclick=()=>viBack();root.querySelector('.hs-vi-earth').onclick=()=>viRecenter();root.querySelector('.hs-vi-save').onclick=()=>viSave();
  root.querySelector('.hs-vi-confirm').addEventListener('click',e=>{const a=e.target&&e.target.dataset&&e.target.dataset.a;if(!a)return;if(a==='save')viSave().then(()=>viClose(true));else if(a==='discard')viClose(true);else viConfirm(false)});
  viWirePointers(root);return root
 }
 function viConfirm(on){const e=VI.root&&VI.root.querySelector('.hs-vi-confirm');if(e)e.classList.toggle('on',!!on)}
 function viResize(){
  if(!VI.active||!VI.root)return;const r=VI.root.getBoundingClientRect();VI.vw=Math.max(1,r.width);VI.vh=Math.max(1,r.height);VI.dpr=Math.min(2.25,window.devicePixelRatio||1);
  [VI.bg,VI.fg].forEach(c=>{c.width=Math.round(VI.vw*VI.dpr);c.height=Math.round(VI.vh*VI.dpr);c.style.width=VI.vw+'px';c.style.height=VI.vh+'px'});
  VI.earth.width=Math.round(300*VI.dpr);VI.earth.height=Math.round(300*VI.dpr);
 }
 function viOverviewZoom(){return viClamp(Math.min(VI.vw/(VI.W*1.025),VI.vh/(VI.H*1.035)),.12,.32)}
 function viProject(x,y,depth=1){
  const z=VI.cam.zoom*(.58+.42*depth),dx=viDx(x,VI.cam.x),dy=y-VI.cam.y;
  return{x:VI.vw/2+dx*z,y:VI.vh/2+dy*z,z}
 }
 function viConstellationCopies(con){
  const z=VI.cam.zoom,raw=con.cx-VI.cam.x,out=[];for(let k=-2;k<=2;k++){const cx=VI.vw/2+(raw+k*VI.W)*z,cy=VI.vh/2+(con.cy-VI.cam.y)*z;if(cx<-520||cx>VI.vw+520||cy<-420||cy>VI.vh+420)continue;out.push({cx,cy,z,pts:con.stars.map(st=>({x:cx+(st.x-con.cx)*z,y:cy+(st.y-con.cy)*z,z}))})}return out
 }
 function viPrimaryConstellationProjection(con){const copies=viConstellationCopies(con);if(!copies.length)return null;let best=copies[0],bd=1e12;for(const cp of copies){const d=(cp.cx-VI.vw/2)**2+(cp.cy-VI.vh/2)**2;if(d<bd){bd=d;best=cp}}return best}
 function viActionCopies(st){const z=VI.cam.zoom,raw=st.x-VI.cam.x,out=[];for(let k=-2;k<=2;k++){const x=VI.vw/2+(raw+k*VI.W)*z,y=VI.vh/2+(st.y-VI.cam.y)*z;if(x<-120||x>VI.vw+120||y<-120||y>VI.vh+120)continue;out.push({x,y,z})}return out}
 function viProjectStarVisible(st){if(st&&st.kind==='emotion'){const con=VI.constellations.find(x=>x.fam===st.fam),cp=con&&viPrimaryConstellationProjection(con);if(cp){const i=con.stars.indexOf(st);if(i>=0)return cp.pts[i]}}if(st){const ps=viActionCopies(st);if(ps.length){let b=ps[0],bd=1e12;for(const p of ps){const d=(p.x-VI.vw/2)**2+(p.y-VI.vh/2)**2;if(d<bd){bd=d;b=p}}return b}}return{x:-9999,y:-9999,z:VI.cam.zoom}}
 function viShootMaybe(ts){
  if(VI.shooting.length)return;const rnd=Math.random();if(rnd<.0022){const fromLeft=Math.random()>.5;VI.shooting.push({x:fromLeft?-80:VI.vw+80,y:30+Math.random()*VI.vh*.48,vx:(fromLeft?1:-1)*(320+Math.random()*260),vy:120+Math.random()*110,life:0,max:.65+Math.random()*.45})}
 }
 function viDrawBg(ts){
  const g=VI.ctx,d=VI.dpr;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,VI.vw,VI.vh);
  for(const n of VI.nebulae){const rx=n.rx,ry=n.ry,spanX=VI.vw+rx*2,baseX=n.x*spanX-rx-(VI.cam.x*n.par+n.phase)%spanX,baseY=n.y*VI.vh-(VI.cam.y*n.par)%Math.max(160,VI.vh*.42);for(let rep=0;rep<2;rep++){const x=baseX+rep*spanX;if(x+rx<0||x-rx>VI.vw)continue;const y=baseY;const grd=g.createRadialGradient(x,y,0,x,y,Math.max(rx,ry));grd.addColorStop(0,`hsla(${n.h},60%,62%,${n.a})`);grd.addColorStop(.48,`hsla(${n.h},48%,43%,${n.a*.48})`);grd.addColorStop(1,'rgba(0,0,0,0)');g.save();g.translate(x,y);g.scale(1,ry/rx);g.fillStyle=grd;g.beginPath();g.arc(0,0,rx,0,Math.PI*2);g.fill();g.restore()}}
  for(const L of VI.starLayers){const tw=L.w,th=L.h,ox=-(((VI.cam.x*L.par)%tw)+tw)%tw,oy=-(((VI.cam.y*L.par)%th)+th)%th,sizeScale=L.size*(.90+.08*Math.min(2.5,VI.cam.zoom));for(let tx=ox-tw;tx<VI.vw+tw;tx+=tw){for(let ty=oy-th;ty<VI.vh+th;ty+=th){for(const s of L.pts){const x=tx+s.x,y=ty+s.y;if(x<-5||x>VI.vw+5||y<-5||y>VI.vh+5)continue;const twinkle=.84+.16*Math.sin(ts*.001*s.sp+s.tw),r=Math.max(.28,s.r*sizeScale);g.globalAlpha=s.a*twinkle;g.fillStyle=s.tone;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();if(s.bright){g.globalAlpha=s.a*.16;g.strokeStyle=s.tone;g.lineWidth=.55;g.beginPath();g.moveTo(x-r*3.3,y);g.lineTo(x+r*3.3,y);g.moveTo(x,y-r*3.3);g.lineTo(x,y+r*3.3);g.stroke()}}}}}
  g.globalAlpha=1;viShootMaybe(ts);for(let i=VI.shooting.length-1;i>=0;i--){const s=VI.shooting[i],dt=Math.min(.035,(ts-(s.last||ts))/1000);s.last=ts;s.life+=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;const a=Math.sin(Math.min(1,s.life/s.max)*Math.PI);g.save();g.globalAlpha=.68*a;const ang=Math.atan2(s.vy,s.vx),len=100;const grad=g.createLinearGradient(s.x,s.y,s.x-Math.cos(ang)*len,s.y-Math.sin(ang)*len);grad.addColorStop(0,'rgba(255,255,255,.96)');grad.addColorStop(1,'rgba(176,214,255,0)');g.strokeStyle=grad;g.lineWidth=1.2;g.beginPath();g.moveTo(s.x,s.y);g.lineTo(s.x-Math.cos(ang)*len,s.y-Math.sin(ang)*len);g.stroke();g.restore();if(s.life>=s.max||s.x<-160||s.x>VI.vw+160||s.y>VI.vh+140)VI.shooting.splice(i,1)}
 }
 function viStatus(s){
  const direct=viMediaIndices(s).length>0;if(direct)return'direct';if(s.kind==='emotion'&&s.nu&&viMasterHasMedia(s.fam))return'fallback';return'empty'
 }
 function viEditorPositions(con){
  const ed=VI.root&&VI.root.querySelector('.hs-vi-editor-frame');if(!ed)return null;const r=ed.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,pad=34,stars=con.stars,shape=VI_SHAPES[con.fam]||[];
  let maxX=1,maxY=1;shape.forEach(p=>{maxX=Math.max(maxX,Math.abs(p[0]));maxY=Math.max(maxY,Math.abs(p[1]))});
  return stars.map((s,i)=>{const p=shape[i]||[0,0];let x=cx+(p[0]/maxX)*(r.width*.78),y=cy+(p[1]/maxY)*(r.height*.54);const inside=x>r.left-pad&&x<r.right+pad&&y>r.top-pad&&y<r.bottom+pad;if(inside){const dx=x-cx,dy=y-cy,ax=Math.max(1,Math.abs(dx)),ay=Math.max(1,Math.abs(dy)),sx=(r.width*.58)/ax,sy=(r.height*.58)/ay,k=Math.min(sx,sy);x=cx+dx*k;y=cy+dy*k}return{x,y,z:1}})
 }
 function viStarDraw(g,s,p,discovered,ts,focused=false){
  const status=viStatus(s),color=s.kind==='emotion'?viFamilyColor(s.fam):(s.color||'#fff1b8'),master=!!s.master,sel=VI.selected&&viTargetKey(VI.selected)===viTargetKey(s),special=s.kind==='action'||s.kind==='unassigned';
  const pulse=status==='direct'?(.90+.10*Math.sin(ts*.00135+(s.x+s.y)*.008)):1,zoomScale=viClamp(.80+.22*Math.sqrt(Math.max(.16,VI.cam.zoom)),.82,1.34);let core=(master?2.85:special?3.05:2.15)*zoomScale*pulse;if(focused)core*=1.13;if(VI.editing)core*=1.08;if(sel)core*=1.24;
  let alpha=discovered?.98:.83;if(status==='empty')alpha*=.72;if(status==='fallback')alpha*=.84;if(special)alpha=.98;
  const haloR=core*(status==='direct'?5.8:master||special?5.0:3.8);g.save();g.globalAlpha=alpha*(status==='empty'?.18:focused?.33:.24);g.fillStyle=status==='empty'?'#b9c7d5':color;g.shadowColor=status==='empty'?'rgba(190,210,228,.18)':color;g.shadowBlur=focused?17:11;g.beginPath();g.arc(p.x,p.y,haloR*.38,0,Math.PI*2);g.fill();g.shadowBlur=0;
  g.globalAlpha=alpha;g.fillStyle=master||special?'#fff8df':'#f6fbff';g.beginPath();g.arc(p.x,p.y,core,0,Math.PI*2);g.fill();
  if(status==='direct'){g.globalAlpha=alpha*.48;g.strokeStyle=color;g.lineWidth=.72;g.beginPath();g.arc(p.x,p.y,core*1.72,0,Math.PI*2);g.stroke()}
  if(master||special||sel){const ray=core*(master||special?4.6:3.8);g.globalAlpha=alpha*(focused?.42:.27);g.strokeStyle=master||special?'#fff2c9':color;g.lineWidth=.62;g.beginPath();g.moveTo(p.x-ray,p.y);g.lineTo(p.x+ray,p.y);g.moveTo(p.x,p.y-ray);g.lineTo(p.x,p.y+ray);g.stroke();if(master||special){g.globalAlpha*=.62;g.beginPath();g.moveTo(p.x-ray*.58,p.y-ray*.58);g.lineTo(p.x+ray*.58,p.y+ray*.58);g.moveTo(p.x+ray*.58,p.y-ray*.58);g.lineTo(p.x-ray*.58,p.y+ray*.58);g.stroke()}}
  g.restore()
 }
 function viDrawFg(ts){
  const g=VI.fctx,d=VI.dpr;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,VI.vw,VI.vh);const c=cNow(),cfg=c&&viCfg(c);
  for(const con of VI.constellations){const discovered=!!(cfg&&cfg.discovered&&cfg.discovered[con.fam]),focused=VI.focusFam===con.fam&&viFocusUsable(),edit=VI.editing&&VI.editing.target&&VI.editing.target.fam===con.fam;
   if(edit){const pts=viEditorPositions(con)||[];if(!pts.length)continue;const reveal=VI.reveal.has(con.fam)?VI.reveal.get(con.fam):1;g.save();g.strokeStyle=con.color;g.lineWidth=.7;g.globalAlpha=.13;g.shadowColor=con.color;g.shadowBlur=3;for(let i=0;i<pts.length-1;i++){const p=pts[i],n=pts[i+1],seg=Math.min(1,Math.max(0,reveal*(pts.length-1)-i));if(seg<=0)continue;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x+(n.x-p.x)*seg,p.y+(n.y-p.y)*seg);g.stroke()}g.restore();con.stars.forEach((s,i)=>viStarDraw(g,s,pts[i],true,ts,true));continue}
   const copies=viConstellationCopies(con),reveal=VI.reveal.has(con.fam)?VI.reveal.get(con.fam):1;for(const cp of copies){const pts=cp.pts;if(discovered){g.save();g.strokeStyle=con.color;g.lineWidth=focused?.90:.56;g.globalAlpha=focused?.30:.075;g.shadowColor=con.color;g.shadowBlur=focused?7:2;for(let i=0;i<pts.length-1;i++){const p=pts[i],n=pts[i+1],seg=Math.min(1,Math.max(0,reveal*(pts.length-1)-i));if(seg<=0)continue;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x+(n.x-p.x)*seg,p.y+(n.y-p.y)*seg);g.stroke()}g.restore()}con.stars.forEach((s,i)=>{const p=pts[i];if(p.x>-60&&p.x<VI.vw+60&&p.y>-60&&p.y<VI.vh+60)viStarDraw(g,s,p,discovered,ts,focused)})}
  }
  for(const s of VI.actions){const focused=VI.focusAction===s.id&&viFocusUsable();for(const p of viActionCopies(s)){if(p.x>-60&&p.x<VI.vw+60&&p.y>-60&&p.y<VI.vh+60)viStarDraw(g,s,p,true,ts,focused)}}
 }
 function viDrawEarth(ts){
  const g=VI.ectx,d=VI.dpr,W=300,H=300;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,H);const cx=150,cy=156,r=126,roll=((VI.cam.x/VI.W)*Math.PI*2)+(ts*.000018);
  const outer=g.createRadialGradient(cx,cy,r*.88,cx,cy,r*1.16);outer.addColorStop(0,'rgba(66,176,255,0)');outer.addColorStop(.78,'rgba(77,178,255,.045)');outer.addColorStop(.94,'rgba(86,196,255,.18)');outer.addColorStop(1,'rgba(86,196,255,0)');g.fillStyle=outer;g.beginPath();g.arc(cx,cy,r*1.16,0,Math.PI*2);g.fill();
  const ocean=g.createRadialGradient(cx-42,cy-55,12,cx+18,cy+12,r*1.08);ocean.addColorStop(0,'#174f78');ocean.addColorStop(.38,'#0c3558');ocean.addColorStop(.72,'#061f38');ocean.addColorStop(1,'#020a13');g.fillStyle=ocean;g.beginPath();g.arc(cx,cy,r,0,Math.PI*2);g.fill();g.save();g.beginPath();g.arc(cx,cy,r-.7,0,Math.PI*2);g.clip();
  function land(lon,lat,rx,ry,seed,rot){const vis=Math.cos(lon+roll);if(vis<-.12)return;const x=cx+Math.sin(lon+roll)*r*.76,y=cy+lat*r,fx=rx*r*(.35+.65*Math.max(0,vis)),fy=ry*r;let q=seed>>>0;const rnd=()=>{q=(Math.imul(q,1664525)+1013904223)>>>0;return q/4294967296};g.save();g.translate(x,y);g.rotate(rot+Math.sin(lon+roll)*.22);g.beginPath();const N=13;for(let i=0;i<N;i++){const a=i/N*Math.PI*2,j=.78+rnd()*.42,px=Math.cos(a)*fx*j,py=Math.sin(a)*fy*(.82+rnd()*.30);if(i===0)g.moveTo(px,py);else g.lineTo(px,py)}g.closePath();g.fill();g.restore()}
  g.fillStyle='rgba(88,104,78,.62)';g.shadowColor='rgba(140,167,129,.08)';g.shadowBlur=3;land(-2.55,-.30,.48,.22,11,-.12);land(-1.68,.05,.31,.36,21,.28);land(-.58,-.16,.56,.27,31,-.08);land(.42,.08,.43,.30,41,.18);land(1.28,-.26,.34,.19,51,-.20);land(2.08,.14,.45,.24,61,.10);land(2.76,-.08,.26,.20,71,.26);g.shadowBlur=0;
  g.strokeStyle='rgba(220,235,238,.12)';g.lineWidth=2.0;g.lineCap='round';for(let i=0;i<5;i++){const a=roll*.45+i*1.37,x=cx+Math.sin(a)*r*.58,y=cy-r*.35+i*r*.16;g.beginPath();g.moveTo(x-r*.24,y);g.bezierCurveTo(x-r*.08,y-r*.08,x+r*.08,y+r*.07,x+r*.25,y-r*.01);g.stroke()}
  const terminator=g.createLinearGradient(cx-r,cy,cx+r,cy);terminator.addColorStop(0,'rgba(0,0,0,.68)');terminator.addColorStop(.36,'rgba(0,0,0,.22)');terminator.addColorStop(.64,'rgba(0,0,0,.05)');terminator.addColorStop(1,'rgba(0,0,0,.48)');g.fillStyle=terminator;g.fillRect(cx-r,cy-r,r*2,r*2);const limb=g.createRadialGradient(cx,cy,r*.54,cx,cy,r);limb.addColorStop(0,'rgba(0,0,0,0)');limb.addColorStop(.78,'rgba(0,0,0,.08)');limb.addColorStop(1,'rgba(0,0,0,.55)');g.fillStyle=limb;g.fillRect(cx-r,cy-r,r*2,r*2);g.restore();
  g.strokeStyle='rgba(91,193,255,.70)';g.lineWidth=1.25;g.shadowColor='rgba(77,178,255,.28)';g.shadowBlur=5;g.beginPath();g.arc(cx,cy,r+.8,Math.PI*1.08,Math.PI*1.92);g.stroke();g.shadowBlur=0
 }
 function viLoop(ts){if(!VI.active)return;const dt=Math.min(.04,Math.max(.001,(ts-(VI.lastTs||ts))/1000));VI.lastTs=ts;if(!VI.gesture&&!VI.editing){VI.cam.x=viWrapX(VI.cam.x+VI.vx*dt);VI.cam.y=viClamp(VI.cam.y+VI.vy*dt,80,VI.H-80);VI.vx*=Math.pow(.055,dt);VI.vy*=Math.pow(.055,dt);if(Math.abs(VI.vx)<.4)VI.vx=0;if(Math.abs(VI.vy)<.4)VI.vy=0}
  for(const [fam,p] of [...VI.reveal]){const np=Math.min(1,p+dt*.95);VI.reveal.set(fam,np);if(np>=1)VI.reveal.delete(fam)}
  viDrawBg(ts);viDrawFg(ts);viDrawEarth(ts);VI.raf=requestAnimationFrame(viLoop)
 }
 function viShowLabel(text,x,y,color){const e=VI.root&&VI.root.querySelector('.hs-vi-label');if(!e)return;clearTimeout(VI.labelTimer);e.textContent=text;e.style.left=viClamp(x,80,VI.vw-80)+'px';e.style.top=viClamp(y,38,VI.vh-38)+'px';e.style.setProperty('--label-color',color||'#fff');e.classList.remove('on');void e.offsetWidth;e.classList.add('on');VI.labelTimer=setTimeout(()=>e.classList.remove('on'),2300)}
 function viFocusZoomFor(con){if(!con)return 1.9;let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;for(const st of con.stars){minX=Math.min(minX,st.x);maxX=Math.max(maxX,st.x);minY=Math.min(minY,st.y);maxY=Math.max(maxY,st.y)}const bw=Math.max(150,maxX-minX),bh=Math.max(110,maxY-minY);return viClamp(Math.min((VI.vw*.42)/bw,(VI.vh*.50)/bh),1.55,2.35)}
 function viDiscoverCon(con){const c=cNow();if(!c||!con)return false;const cfg=viCfg(c);if(cfg.discovered[con.fam])return false;cfg.discovered[con.fam]=true;VI.reveal.set(con.fam,0);saveContacts().catch(()=>{});return true}
 function viFocusUsable(){if(VI.focusAnimating||!VI.focusReady)return false;if(VI.focusFam){const con=VI.constellations.find(x=>x.fam===VI.focusFam),cp=con&&viPrimaryConstellationProjection(con);if(!cp)return false;return Math.hypot(cp.cx-VI.vw/2,cp.cy-VI.vh/2)<Math.min(VI.vw,VI.vh)*.15&&VI.cam.zoom>=VI.focusZoom*.78}if(VI.focusAction){const st=VI.actions.find(x=>x.id===VI.focusAction),p=st&&viProjectStarVisible(st);return !!p&&Math.hypot(p.x-VI.vw/2,p.y-VI.vh/2)<Math.min(VI.vw,VI.vh)*.15&&VI.cam.zoom>=VI.focusZoom*.76}return false}
 function viHitFocusTarget(x,y){let best=null,bd=1e9;for(const con of VI.constellations){for(const cp of viConstellationCopies(con)){let local=1e9;for(const p of cp.pts)local=Math.min(local,Math.hypot(p.x-x,p.y-y));const center=Math.hypot(cp.cx-x,cp.cy-y),d=Math.min(local,Math.max(0,center-34));if(d<62&&d<bd){bd=d;best={kind:'constellation',con}}}}for(const st of VI.actions){for(const p of viActionCopies(st)){const d=Math.hypot(p.x-x,p.y-y);if(d<48&&d<bd){bd=d;best={kind:'actionFocus',star:st}}}}return best}
 function viHitFocusedStar(x,y){if(!viFocusUsable())return null;let best=null,bd=1e9;if(VI.focusFam){const con=VI.constellations.find(v=>v.fam===VI.focusFam),cp=con&&viPrimaryConstellationProjection(con);if(cp)con.stars.forEach((st,i)=>{const p=cp.pts[i],d=Math.hypot(p.x-x,p.y-y),hit=st.master?35:31;if(d<hit&&d<bd){bd=d;best=st}})}else if(VI.focusAction){const st=VI.actions.find(v=>v.id===VI.focusAction),p=st&&viProjectStarVisible(st);if(p&&Math.hypot(p.x-x,p.y-y)<36)best=st}return best}
 async function viFocusConstellation(con){if(!con||VI.focusAnimating)return;viCloseRay();VI.selected=null;VI.focusFam=con.fam;VI.focusAction=null;VI.focusReady=false;VI.focusAnimating=true;VI.focusZoom=viFocusZoomFor(con);const fresh=viDiscoverCon(con);if(fresh)try{haptic('medium')}catch(_){}await viAnimateCamera(con.cx,con.cy,VI.focusZoom,250);VI.focusAnimating=false;VI.focusReady=true;viShowLabel(con.label,VI.vw/2,Math.max(46,VI.vh*.15),con.color)}
 async function viFocusActionStar(st){if(!st||VI.focusAnimating)return;viCloseRay();VI.selected=null;VI.focusFam=null;VI.focusAction=st.id;VI.focusReady=false;VI.focusAnimating=true;VI.focusZoom=viClamp(Math.min(VI.vw/560,VI.vh/390),1.55,2.15);await viAnimateCamera(st.x,st.y,VI.focusZoom,235);VI.focusAnimating=false;VI.focusReady=true;viShowLabel(st.label||viTargetLabel(st),VI.vw/2,Math.max(46,VI.vh*.15),st.color)}
 function viSelectStar(s){if(!s||!viFocusUsable())return;VI.selected={kind:s.kind,fam:s.fam||'',nu:s.nu||'',id:s.id||'',label:s.label||viTargetLabel(s),color:s.color||viFamilyColor(s.fam)};const p=viProjectStarVisible(s);viShowLabel(viTargetLabel(VI.selected),p.x,p.y-28,VI.selected.color);const ids=viMediaIndices(VI.selected);if(!ids.length&&s.kind!=='unassigned'){viOpenPicker(VI.selected);return}viOpenRay(s,ids)}
 function viCloseRay(){const r=VI.root&&VI.root.querySelector('.hs-vi-ray');if(r){r.innerHTML='';r.classList.remove('on')}VI.ray=null}
 function viRayDirection(x,y,count){const dirs=[[1,0],[-1,0],[0,-1],[0,1],[.72,-.72],[-.72,-.72],[.72,.72],[-.72,.72]],margin=72,step=70,need=(Math.min(count,6)+1)*step;let best=dirs[0],score=-1e9;for(const d of dirs){let ex=x+d[0]*need,ey=y+d[1]*need;const s=Math.min(ex-margin,VI.vw-margin-ex,ey-margin,VI.vh-margin-ey);if(s>score){score=s;best=d}}return best}
 function viPreviewEl(a){let m;if(isVid(a)){m=document.createElement('video');m.src=a.src;m.muted=true;m.defaultMuted=true;m.loop=true;m.autoplay=true;m.playsInline=true;m.setAttribute('playsinline','');setTimeout(()=>m.play&&m.play().catch(()=>{}),0)}else{m=document.createElement('img');m.src=a.src;m.alt=''}return m}
 function viOpenRay(star,ids){
  viCloseRay();const host=VI.root.querySelector('.hs-vi-ray'),p=viProjectStarVisible(star),dir=viRayDirection(p.x,p.y,ids.length),step=70;host.innerHTML='';const line=document.createElement('i');line.className='hs-vi-ray-line';const total=step*(Math.min(ids.length,6)+1);line.style.left=p.x+'px';line.style.top=p.y+'px';line.style.width=total+'px';line.style.transform=`rotate(${Math.atan2(dir[1],dir[0])}rad)`;host.appendChild(line);
  const shown=ids.slice(0,6);shown.forEach((idx,j)=>{const b=document.createElement('button');b.type='button';b.className='hs-vi-media-bubble';b.style.left=(p.x+dir[0]*step*(j+1))+'px';b.style.top=(p.y+dir[1]*step*(j+1))+'px';b.appendChild(viPreviewEl(VI.draftAv[idx]));b.onclick=e=>{e.stopPropagation();viOpenEditor(idx,VI.selected,star)};host.appendChild(b)});
  const add=document.createElement('button');add.type='button';add.className='hs-vi-media-bubble add';add.textContent=ids.length>6?'+'+(ids.length-6):'+';add.style.left=(p.x+dir[0]*step*(shown.length+1))+'px';add.style.top=(p.y+dir[1]*step*(shown.length+1))+'px';add.onclick=e=>{e.stopPropagation();viOpenPicker(VI.selected)};host.appendChild(add);host.classList.add('on');VI.ray={star,ids}
 }
 function viOpenPicker(target){const inp=q('#fileIn');if(!inp){viShowLabel('Sélecteur indisponible',VI.vw/2,VI.vh/2,'#ff9a9a');return}VI.pendingTarget=Object.assign({},target);inp.click()}
 function viApplyTarget(a,t){a.originStart=false;if(t.kind==='action'){a.sceneActivity=t.id;a.sceneRole='activity';a.mood='';a.nu=''}else if(t.kind==='emotion'){a.sceneActivity='';a.sceneRole='';a.mood=t.fam;a.nu=t.nu||''}else{a.sceneActivity='';a.sceneRole='';a.mood='';a.nu=''}return a}
 async function viFilesChosen(e){
  if(!VI.active||!VI.pendingTarget)return;const files=[...(e.target.files||[])],target=VI.pendingTarget;VI.pendingTarget=null;e.target.value='';if(!files.length)return;
  for(const f of files){try{const r=await storeBlob(f),kind=/^video\//.test(f.type)?'video':'image',a=viApplyTarget({fid:r.fid,name:f.name,src:r.src,kind,pos:'50% 32%',scenePos:'50% 32%',focalX:.5,focalY:.32,zoom:1,sceneZoom:1,lmin:1,lmax:5,tick:'·'+String(VI.draftAv.length+1).padStart(2,'0')},target);VI.draftAv.push(a);VI.tempFids.add(r.fid)}catch(err){viShowLabel('Échec · '+String(err&&err.message||err).slice(0,90),VI.vw/2,VI.vh*.28,'#ff9a9a')}}
  VI.dirty=true;viUpdateControls();viBuildWorld(cNow());const st=viFindStar(target);if(st){VI.selected=Object.assign({},target);viOpenRay(st,viMediaIndices(target))}
 }
 function viFindStar(t){if(!t)return null;if(t.kind==='emotion'){const con=VI.constellations.find(x=>x.fam===t.fam);return con&&con.stars.find(s=>(s.nu||'')===(t.nu||''))}return VI.actions.find(a=>a.kind===t.kind&&(t.kind==='unassigned'||a.id===t.id))||null}
 function viAnimateCamera(x,y,z,dur=280){const sx=VI.cam.x,sy=VI.cam.y,sz=VI.cam.zoom,dx=viDx(x,sx),dy=y-sy,start=performance.now();return new Promise(resolve=>{function step(now){const t=Math.min(1,(now-start)/dur),e=1-Math.pow(1-t,3);VI.cam.x=viWrapX(sx+dx*e);VI.cam.y=viClamp(sy+dy*e,80,VI.H-80);VI.cam.zoom=sz+(z-sz)*e;if(t<1)requestAnimationFrame(step);else resolve()}requestAnimationFrame(step)})}
 function viMediaFocal(a){let x=Number(a.focalX),y=Number(a.focalY);if(!isFinite(x)||!isFinite(y)){const p=String(a.scenePos||a.pos||'50% 32%').split(/\s+/);x=(parseFloat(p[0])||50)/100;y=(parseFloat(p[1])||32)/100}return{x:viClamp(x,0,1),y:viClamp(y,0,1),zoom:viClamp(Number(a.sceneZoom)||Number(a.zoom)||1,1,2.4)}}
 function viApplyEditorMedia(){if(!VI.editing)return;const a=VI.draftAv[VI.editing.index],m=VI.root.querySelector('.hs-vi-editor-media');if(!a||!m)return;const f=VI.editing.focal;m.style.objectPosition=(f.x*100).toFixed(1)+'% '+(f.y*100).toFixed(1)+'%';m.style.transform='scale('+f.zoom.toFixed(3)+')';const z=VI.root.querySelector('.hs-vi-editor-zoom');if(z)z.textContent=Math.round(f.zoom*100)+' %'}
 function viOpenEditor(index,target,star){
  viCloseRay();const a=VI.draftAv[index];if(!a)return;const con=target.kind==='emotion'&&VI.constellations.find(x=>x.fam===target.fam),cx=con?con.cx:star.x,cy=con?con.cy:star.y;VI.selected=Object.assign({},target);viAnimateCamera(cx,cy,Math.max(.92,VI.cam.zoom),260).then(()=>{
   const host=VI.root.querySelector('.hs-vi-editor');host.innerHTML='';const frame=document.createElement('div');frame.className='hs-vi-editor-frame';const m=viPreviewEl(a);m.classList.add('hs-vi-editor-media');frame.appendChild(m);const dream=document.createElement('div');dream.className='hs-vi-dream-edge';frame.appendChild(dream);const tutorial=document.createElement('div');tutorial.className='hs-vi-editor-tutorial';tutorial.innerHTML='<b>Déplacez pour cadrer</b><span>Pincez pour zoomer</span>';frame.appendChild(tutorial);host.appendChild(frame);
   const meta=document.createElement('div');meta.className='hs-vi-editor-meta';meta.innerHTML='<b></b><span class="hs-vi-editor-zoom"></span>';meta.querySelector('b').textContent=viTargetLabel(target);host.appendChild(meta);
   const close=document.createElement('button');close.type='button';close.className='hs-vi-editor-close';close.textContent='×';close.setAttribute('aria-label','Fermer l’aperçu');close.onclick=()=>viCloseEditor();host.appendChild(close);
   if(target.kind!=='unassigned'){const remove=document.createElement('button');remove.type='button';remove.className='hs-vi-editor-remove';remove.textContent='×';remove.setAttribute('aria-label','Retirer ce média de cette étoile');remove.onclick=()=>{viApplyTarget(a,{kind:'unassigned'});VI.dirty=true;viUpdateControls();viCloseEditor();viBuildWorld(cNow())};host.appendChild(remove)}
   const cfg=viCfg(cNow()),showTut=!cfg.editorTutorialSeen;tutorial.classList.toggle('on',showTut);VI.editing={index,target:Object.assign({},target),focal:viMediaFocal(a),pointers:new Map(),startDist:0,startZoom:1,startCenter:null};VI.root.classList.add('editing');host.classList.add('on');viApplyEditorMedia();viWireEditor(frame,tutorial,cfg)
  })
 }
 function viWireEditor(frame,tutorial,cfg){
  const hideTut=()=>{if(tutorial.classList.contains('on')){tutorial.classList.remove('on');cfg.editorTutorialSeen=true;saveContacts().catch(()=>{})}};
  frame.onpointerdown=e=>{if(!VI.editing)return;e.preventDefault();e.stopPropagation();frame.setPointerCapture&&frame.setPointerCapture(e.pointerId);hideTut();const P=VI.editing.pointers;P.set(e.pointerId,{x:e.clientX,y:e.clientY});if(P.size===1)VI.editing.startCenter={x:e.clientX,y:e.clientY,fx:VI.editing.focal.x,fy:VI.editing.focal.y};if(P.size===2){const a=[...P.values()];VI.editing.startDist=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);VI.editing.startZoom=VI.editing.focal.zoom}};
  frame.onpointermove=e=>{if(!VI.editing||!VI.editing.pointers.has(e.pointerId))return;e.preventDefault();e.stopPropagation();const P=VI.editing.pointers;P.set(e.pointerId,{x:e.clientX,y:e.clientY});if(P.size>=2){const a=[...P.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(VI.editing.startDist>0)VI.editing.focal.zoom=viClamp(VI.editing.startZoom*d/VI.editing.startDist,1,2.4)}else if(P.size===1&&VI.editing.startCenter){const r=frame.getBoundingClientRect(),dx=e.clientX-VI.editing.startCenter.x,dy=e.clientY-VI.editing.startCenter.y;VI.editing.focal.x=viClamp(VI.editing.startCenter.fx-dx/Math.max(1,r.width),0,1);VI.editing.focal.y=viClamp(VI.editing.startCenter.fy-dy/Math.max(1,r.height),0,1)}viCommitEditorDraft(false);viApplyEditorMedia()};
  const up=e=>{if(!VI.editing)return;const P=VI.editing.pointers;P.delete(e.pointerId);if(P.size===1){const v=[...P.values()][0];VI.editing.startCenter={x:v.x,y:v.y,fx:VI.editing.focal.x,fy:VI.editing.focal.y}}else VI.editing.startCenter=null;viCommitEditorDraft(true)};frame.onpointerup=up;frame.onpointercancel=up
 }
 function viCommitEditorDraft(mark){if(!VI.editing)return;const a=VI.draftAv[VI.editing.index],f=VI.editing.focal;if(!a)return;a.focalX=f.x;a.focalY=f.y;a.scenePos=(f.x*100).toFixed(1)+'% '+(f.y*100).toFixed(1)+'%';a.pos=a.scenePos;a.sceneZoom=f.zoom;a.zoom=f.zoom;if(mark){VI.dirty=true;viUpdateControls()}}
 function viCloseEditor(){if(!VI.editing)return;viCommitEditorDraft(true);const target=VI.editing.target;VI.editing=null;VI.root.classList.remove('editing');const host=VI.root.querySelector('.hs-vi-editor');host.classList.remove('on');setTimeout(()=>{if(!VI.editing)host.innerHTML=''},220);const st=viFindStar(target);if(st){const con=target.kind==='emotion'&&VI.constellations.find(x=>x.fam===target.fam);if(con){VI.focusFam=con.fam;VI.focusAction=null;VI.focusZoom=viFocusZoomFor(con);VI.focusReady=false;VI.focusAnimating=true;viAnimateCamera(con.cx,con.cy,VI.focusZoom,235).then(()=>{VI.focusAnimating=false;VI.focusReady=true})}}}
 function viUpdateControls(){if(!VI.root)return;VI.root.classList.toggle('dirty',VI.dirty);VI.root.querySelector('.hs-vi-save').disabled=!VI.dirty}
 async function viSave(){const c=cNow();if(!c||!VI.dirty)return;c.av=viCopyAv(VI.draftAv);await saveContacts();VI.baseAv=viCopyAv(c.av);VI.dirty=false;VI.tempFids.clear();viUpdateControls();viShowLabel('Identité visuelle enregistrée',VI.vw*.5,VI.vh*.20,'#fff0c7');try{if(typeof buildHome==='function')buildHome()}catch(_){} }
 async function viDiscardTemps(){for(const fid of VI.tempFids){try{await idbDel(fid)}catch(_){ }}VI.tempFids.clear()}
 function viIntroWords(el,text,delay=300){return new Promise(resolve=>{el.innerHTML='';const words=String(text).split(/\s+/);words.forEach(w=>{const s=document.createElement('span');s.textContent=w;el.appendChild(s)});let i=0;const tick=()=>{if(i>=words.length){setTimeout(resolve,1050);return}el.children[i++].classList.add('on');setTimeout(tick,delay)};setTimeout(tick,220)})}
 async function viPlayIntro(c){const cfg=viCfg(c),el=VI.root.querySelector('.hs-vi-intro');if(cfg.introSeen){VI.root.classList.add('ready');return}VI.introPlaying=true;VI.root.classList.add('intro');el.classList.add('on');await viIntroWords(el,'ceci est l’identité visuelle de '+hname(c),310);el.classList.add('out');await new Promise(r=>setTimeout(r,720));el.classList.remove('out');await viIntroWords(el,'cherche dans les étoiles ses émotions…',340);el.classList.add('out');await new Promise(r=>setTimeout(r,820));el.classList.remove('on','out');VI.root.classList.remove('intro');VI.root.classList.add('ready');VI.introPlaying=false;cfg.introSeen=true;await saveContacts()}
 function viWirePointers(root){
  root.addEventListener('pointerdown',e=>{if(!VI.active||VI.introPlaying||VI.editing||e.target.closest('button,.hs-vi-ray,.hs-vi-editor,.hs-vi-confirm'))return;e.preventDefault();root.setPointerCapture&&root.setPointerCapture(e.pointerId);VI.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,t:performance.now()});VI.vx=VI.vy=0;if(VI.pointers.size===1)VI.gesture={type:'pan',moved:false,lastX:e.clientX,lastY:e.clientY,lastT:performance.now()};else if(VI.pointers.size===2){const a=[...VI.pointers.values()];VI.gesture={type:'pinch',dist:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),zoom:VI.cam.zoom,moved:true}}},{passive:false});
  root.addEventListener('pointermove',e=>{if(!VI.active||!VI.pointers.has(e.pointerId)||!VI.gesture)return;e.preventDefault();const p=VI.pointers.get(e.pointerId);p.x=e.clientX;p.y=e.clientY;if(VI.pointers.size>=2){const a=[...VI.pointers.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);VI.cam.zoom=viClamp(VI.gesture.zoom*d/Math.max(1,VI.gesture.dist),.14,2.6);VI.gesture.moved=true;viCloseRay();return}if(VI.gesture.type==='pan'){const now=performance.now(),dx=e.clientX-VI.gesture.lastX,dy=e.clientY-VI.gesture.lastY,dt=Math.max(8,now-VI.gesture.lastT);if(Math.hypot(e.clientX-p.sx,e.clientY-p.sy)>7)VI.gesture.moved=true;VI.cam.x=viWrapX(VI.cam.x-dx/VI.cam.zoom);VI.cam.y=viClamp(VI.cam.y-dy/VI.cam.zoom,80,VI.H-80);VI.vx=(-dx/VI.cam.zoom)/(dt/1000);VI.vy=(-dy/VI.cam.zoom)/(dt/1000);VI.gesture.lastX=e.clientX;VI.gesture.lastY=e.clientY;VI.gesture.lastT=now;if(VI.gesture.moved)viCloseRay()}},{passive:false});
  const end=e=>{if(!VI.pointers.has(e.pointerId))return;const was=VI.gesture&&VI.gesture.moved;VI.pointers.delete(e.pointerId);if(!VI.pointers.size){if(!was&&!VI.introPlaying&&!VI.editing){if(viFocusUsable()){const st=viHitFocusedStar(e.clientX,e.clientY);if(st)viSelectStar(st);else{viCloseRay();VI.selected=null}}else{const target=viHitFocusTarget(e.clientX,e.clientY);if(target&&target.kind==='constellation')viFocusConstellation(target.con);else if(target&&target.kind==='actionFocus')viFocusActionStar(target.star);else{viCloseRay();VI.selected=null}}}else if(was&&!viFocusUsable()){VI.focusReady=false}VI.gesture=null}else if(VI.pointers.size===1){const v=[...VI.pointers.values()][0];VI.gesture={type:'pan',moved:true,lastX:v.x,lastY:v.y,lastT:performance.now()}}};root.addEventListener('pointerup',end);root.addEventListener('pointercancel',end)
 }
 function viRecenter(){if(!VI.active||VI.introPlaying)return;viCloseRay();VI.selected=null;VI.focusFam=null;VI.focusAction=null;VI.focusReady=false;VI.focusAnimating=false;viAnimateCamera(VI.W/2,VI.H/2,viOverviewZoom(),350)}
 async function viClose(force=false){
  if(!VI.active||VI.closing)return;if(VI.editing){viCloseEditor();return}if(VI.ray){viCloseRay();return}if(VI.dirty&&!force){viConfirm(true);return}VI.closing=true;viConfirm(false);if(!VI.dirty){}else if(force){await viDiscardTemps();VI.draftAv=viCopyAv(VI.baseAv);VI.dirty=false}
  VI.active=false;H.visualIdentityActive=false;cancelAnimationFrame(VI.raf);VI.raf=0;window.removeEventListener('resize',VI.resize);try{if(window.Holo400&&Holo400.stopAmbient)await Holo400.stopAmbient()}catch(_){ }await viOrientationUnlock();if(VI.root){VI.root.classList.add('leaving');setTimeout(()=>{if(VI.root)VI.root.remove();VI.root=null},260)}VI.closing=false;const c=cNow(),o=c&&c.origin351;if(o&&o.setupPending&&window.Holo351&&Holo351.showSetupGate)setTimeout(()=>Holo351.showSetupGate(o.setupMode||'first-install'),300);else try{refreshSys()}catch(_){ }
 }
 function viBack(){if(VI.editing){viCloseEditor();return}if(VI.ray){viCloseRay();return}viClose(false)}
 async function viOpen(){
  if(VI.active)return;const c=cNow()||ensurePartner();if(!c)return;await viOrientationLock();VI.active=true;H.visualIdentityActive=true;VI.closing=false;VI.selected=null;VI.ray=null;VI.editing=null;VI.focusFam=null;VI.focusAction=null;VI.focusReady=false;VI.focusAnimating=false;VI.dirty=false;VI.baseAv=viCopyAv(c.av||[]);VI.draftAv=viCopyAv(c.av||[]);VI.tempFids.clear();viInjectDom();VI.root.classList.remove('leaving','ready','intro','dirty');VI.root.classList.add('on');viBuildDecor(c);viBuildWorld(c);VI.resize=()=>viResize();window.addEventListener('resize',VI.resize);viResize();VI.cam.x=VI.W/2;VI.cam.y=VI.H/2;VI.cam.zoom=viOverviewZoom();VI.vx=VI.vy=0;viUpdateControls();const inp=q('#fileIn');if(inp)inp.onchange=viFilesChosen;try{if(window.Holo400&&Holo400.startAmbient)Holo400.startAmbient().catch(()=>{})}catch(_){ }VI.lastTs=performance.now();VI.raf=requestAnimationFrame(viLoop);await viPlayIntro(c)
 }
 H.openVisualIdentity=viOpen;H.closeVisualIdentity=viClose;H.visualIdentityBack=viBack;H.visualIdentityActive=false;
 const viAvBtn=q('#goAvatars');if(viAvBtn)viAvBtn.onclick=()=>viOpen();
 function viInstallDiagnostic(){if(typeof makeDiagnostic!=='function'||makeDiagnostic.__vi471)return;const base=makeDiagnostic;window.makeDiagnostic=async function(){const d=await base.apply(this,arguments);d.visualIdentity471={version:'4.7.1',model:'emotional-constellations',families:(FAM||[]).length,variations:Object.keys(NU||{}).length,functionalEmotionStars:(FAM||[]).length+Object.keys(NU||{}).length,activities:VI_ACTIONS.map(x=>x.id),contacts:CONTACTS.map(c=>{const cfg=viCfg(c),av=c.av||[];return{id:c.id,name:hname(c),discovered:Object.keys(cfg.discovered||{}).filter(k=>cfg.discovered[k]),introSeen:!!cfg.introSeen,directEmotionMedia:av.filter(a=>a&&a.mood&&!a.sceneActivity&&String(a.sceneType||'').toUpperCase()!=='EVENT').length,activityMedia:av.filter(a=>a&&a.sceneActivity).map(a=>a.sceneActivity),legacyOriginFlags:av.filter(a=>a&&a.originStart).length}})};return d};window.makeDiagnostic.__vi471=true}
 viInstallDiagnostic();

})();
