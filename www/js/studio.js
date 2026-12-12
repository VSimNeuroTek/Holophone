/* One approved neutral portrait per contact. Only approved files enter the scene. */
window.PortraitStudio = (() => {
  'use strict';
  const fields = [
    ['face','Visage et chevelure','Traits, teint, regard, coupe et texture des cheveux'],
    ['body','Physique','Silhouette, carrure, posture, particularités'],
    ['voice','Voix','Timbre, débit, accent, façon de parler'],
    ['style','Style','Vêtements, couleurs, accessoires']
  ];
  const valid = c => !!(c?.first?.trim() && c.sex?.trim() && c.orient?.trim() &&
    Number.isInteger(+c.age) && +c.age>21 && +c.age<=120);
  const find = (c,key) => c?.av?.find(a=>a.fid && a.fid===c.studio?.ids?.[key] && a.src);
  const neutral = c=>find(c,'neutral');
  const count = c=>FAM.filter(([k])=>find(c,k)).length;
  function index(c,conv){
    const ref=neutral(c);
    if(!ref)return -1;
    return c.av.indexOf(find(c,conv?.mood||fondOf(c).fam)||ref);
  }
  function el(parent,tag,text,cls){
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text)node.textContent=text;
    parent.append(node);
    return node;
  }
  function button(parent,text,click,cls=''){
    const b=el(parent,'button',text,cls);
    b.type='button'; b.onclick=click; return b;
  }
  function identity(c,host){
    host.replaceChildren();
    const form=el(host,'form','','portrait-form');
    el(form,'small','PERSONA   /   01');
    el(form,'h2','Son identité');
    const inputs={};
    for(const [name,title,placeholder] of [
      ['first','Prénom','Camille'],['age','Âge · 22 ans minimum','28'],
      ['sex','Sexe','Femme, homme…'],['orient','Orientation sexuelle','Hétéro, bi, gay, lesbienne, asexuelle…']
    ]){
      const label=el(form,'label',title);
      const input=inputs[name]=el(label,'input','','txtin');
      Object.assign(input,{name,required:true,placeholder,value:c[name]||'',maxLength:60});
      if(name==='age')Object.assign(input,{type:'number',min:'22',max:'120',step:'1',inputMode:'numeric'});
    }
    const error=el(form,'p');error.role='alert';
    const submit=el(form,'button','Enregistrer','primary');
    form.onsubmit=async e=>{
      e.preventDefault();
      const values=Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value.trim()]));
      if(!valid(values)){error.textContent='Remplis les quatre champs avec un âge entier de 22 à 120 ans.';return}
      submit.disabled=true;
      try{
        Holo400.setAge(c,+values.age);
        Object.assign(c,values);
        await saveContacts();
        $('#idBack').click();
      }catch{error.textContent='Échec de l’enregistrement. Vérifie le stockage.';submit.disabled=false}
    };
  }
  const descriptions = a=>fields.filter(([k])=>k!=='voice').map(([k,t])=>t+' : '+a[k]).join('\n');
  async function generate(c,draft,key,label){
    if(!valid(c))throw Error('Complète d’abord son identité.');
    if(!API.keys.google)throw Error('Ajoute ta clé Google dans Moteur IA.');
    if(!genLeft())throw Error('Plafond atteint. Reprends demain ou ajuste le plafond.');
    const parts=[];
    if(key!=='neutral'){
      const ref=neutral(c);
      const blob=ref && await idbGet(ref.fid);
      if(!blob)throw Error('Portrait neutre introuvable. Valide une nouvelle référence.');
      const data=await startupBlobData(blob);
      parts.push({inlineData:{mimeType:blob.type,data:data.split(',')[1]}});
    }
    const expression=key==='neutral'?
      'Expression neutre, bouche détendue, sans sourire.':
      'Modifie UNIQUEMENT l’expression pour montrer avec naturel cette émotion : '+label+
      '. Conserve exactement la personne de la référence, ses traits, sa coiffure, sa tenue, la lumière et le cadrage.';
    parts.push({text:'Photo réaliste d’une seule personne fictive adulte de '+c.age+' ans ('+c.sex+'). '+
      'Portrait vertical en gros plan, de face, yeux dirigés droit dans l’objectif, épaules habillées, fond uni, lumière douce, sans texte. '+
      expression+'\n'+descriptions(draft)});
    const response=await fetchT('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(GEN.model)+':generateContent',{
      method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':API.keys.google},
      body:JSON.stringify({contents:[{role:'user',parts}],generationConfig:{responseModalities:['TEXT','IMAGE'],imageConfig:{aspectRatio:'3:4'}}})
    },120000);
    if(!response.ok)throw Error('Gemini · HTTP '+response.status+' — vérifie la clé, le modèle et ton quota.');
    const result=await response.json();
    const image=result.candidates?.[0]?.content?.parts?.find(p=>p.inlineData?.data&&!p.thought)?.inlineData;
    if(!image||!/^image\/(jpeg|png|webp)$/.test(image.mimeType))throw Error('Aucun portrait reçu. Modifie la description ou réessaie.');
    GEN.count=(GEN.count||0)+1;
    await saveGen();
    const img=new Image();
    img.src='data:'+image.mimeType+';base64,'+image.data;
    await img.decode();
    return img.src;
  }
  async function accept(c,draft,key,src){
    const x=await storeBlob(await (await fetch(src)).blob());
    const old=c.studio,prev=c.av,selfie=c.selfie351;
    const ids=key==='neutral'?{}:{...old.ids};
    const retired=new Set(key==='neutral'?Object.values(old?.ids||{}):[ids[key]]);
    retired.delete(undefined);
    ids[key]=x.fid;
    const avatar={fid:x.fid,src:x.src,name:key,kind:'image',mood:key==='neutral'?'':key,
      nu:'',lmin:1,lmax:5,pos:'50% 35%',scenePos:'50% 35%',zoom:1,tick:'·'+key};
    c.av=prev.map(a=>retired.has(a.fid)?{...a,mood:'',nu:''}:a).concat(avatar);
    c.studio={...draft,ids};
    if(key==='neutral'){
      c.selfie351={...selfie,general:descriptions(draft),face:draft.face,body:draft.body};
    }
    try{await saveContacts()}
    catch(e){
      Object.assign(c,{studio:old,av:prev,selfie351:selfie});
      URL.revokeObjectURL(x.src);await idbDel(x.fid);throw e;
    }
  }
  let close=null;
  function open(c){
    if(close)return;
    if(!valid(c)){$('#goIdent').click();return}
    const root=el(document.body,'section','','portrait-form');
    root.id='portraitStudio';root.role='dialog';root.setAttribute('aria-modal','true');
    const card=el(root,'div','','studio-card');
    const draft=Object.fromEntries(fields.map(([k])=>[k,c.studio?.[k]||'']));
    let busy=false;
    close=()=>{
      if(busy)return;
      root.remove();close=null;
      if(c.origin351?.setupPending)Holo351.showSetupGate();
      else refreshSys();
    };
    function header(title,step){
      card.replaceChildren();card.scrollTop=0;
      button(card,'Fermer',close,'dismiss');
      el(card,'small','STUDIO   /   0'+step);
      el(card,'h2',title);
    }
    async function run(status,job){
      if(busy)return;
      busy=true;
      const controls=[...card.querySelectorAll('button:not(:disabled),textarea')];
      controls.forEach(b=>b.disabled=true);
      try{await job()}
      catch(e){status.textContent=String(e.message||'Erreur de génération').slice(0,200)}
      finally{busy=false;controls.forEach(b=>b.disabled=false)}
    }
    function settings(resumeView){
      el(card,'p',GEN.model+' · '+genLeft()+' image(s) disponible(s) aujourd’hui. Chaque génération peut être facturée par Google. Les variantes utilisent aussi le portrait neutre.');
      const row=el(card,'div','','studio-row');
      for(const [id,title,backId] of [['goBrain','Clé API','brBack'],['goSearch','Modèle et plafond','seBack']]){
        button(row,title,()=>{
          root.hidden=true;
          $('#'+id).click();
          const back=$('#'+backId);
          function resume(e){
            e.preventDefault();e.stopImmediatePropagation();
            back.removeEventListener('click',resume,true);
            root.hidden=false;
            if(!c.origin351?.setupPending)show($('#screenSys'));
            resumeView();
          }
          back.addEventListener('click',resume,true);
          root.resume=()=>back.click();
        });
      }
    }
    function describe(){
      header('Décrire '+c.first,1);
      el(card,'p','Écris quelques mots ou demande une suggestion au moteur IA. La voix guide le dialogue et ne change pas la synthèse audio.');
      for(const [k,title,hint] of fields){
        const label=el(card,'label',title);
        const area=el(label,'textarea');
        Object.assign(area,{placeholder:hint,rows:2,value:draft[k],maxLength:500});
        area.oninput=()=>draft[k]=area.value.trim();
        const msg=el(card,'div','','suggestion');
        button(card,'✦  Proposer · '+title,()=>run(msg,async()=>{
          if(!API.key)throw Error('Configure le moteur IA.');
          msg.textContent='Recherche d’une proposition…';
          const result=await callModel('Propose en français uniquement une description brève, concrète et cohérente du bloc demandé pour un personnage adulte fictif. Respecte les détails fournis. Deux phrases maximum.',
            [{role:'user',content:JSON.stringify({age:c.age,sexe:c.sex,bloc:title,indices:hint,description:draft})}],
            null,null,undefined,{think:-1,json:false});
          const suggestion=String(result||'').trim().slice(0,500);
          if(!suggestion)throw Error('Suggestion vide.');
          msg.textContent=suggestion;
          button(msg,'Utiliser',()=>{area.value=draft[k]=suggestion;msg.replaceChildren()});
        }),'assist');
      }
      settings(describe);
      const status=el(card,'p');status.role='status';
      button(card,'Créer le portrait neutre',()=>run(status,async()=>{
        if(fields.some(([k])=>!draft[k]))throw Error('Complète les quatre descriptions.');
        status.textContent='Création du portrait…';
        preview('neutral','Neutre',await generate(c,draft,'neutral','Neutre'));
      }),'primary');
      if(neutral(c))button(card,'Garder la série actuelle',()=>{Object.assign(draft,c.studio);gallery()});
    }
    function preview(key,title,src){
      header(title,key==='neutral'?2:3);
      if(key==='neutral')el(card,'p','Vérifie le gros plan, le regard face caméra et l’expression neutre.'+
        (neutral(c)?' Valider cette nouvelle référence remplacera toute la série active.':''));
      const image=el(card,'img','','candidate');image.src=src;image.alt=title;
      const status=el(card,'p',genLeft()+' génération(s) restante(s)');status.role='status';
      button(card,'Valider · '+title,()=>run(status,async()=>{
        await accept(c,draft,key,src);
        gallery();
      }),'primary');
      button(card,'Régénérer',()=>run(status,async()=>{
        status.textContent='Nouvelle proposition…';
        preview(key,title,await generate(c,draft,key,title));
      }));
      button(card,'Retour',key==='neutral'?describe:gallery);
    }
    function gallery(){
      header('Expressions',3);
      el(card,'p',count(c)+' / '+FAM.length+' validées. Choisis une expression. Le visage neutre reste affiché pour les autres.');
      const row=el(card,'div','','studio-row');
      const ref=el(row,'img');ref.src=neutral(c).src;ref.alt='Neutre';
      button(row,'Revoir la description et le portrait',describe);
      settings(gallery);
      const status=el(card,'p');status.role='status';
      const grid=el(card,'div','','portrait-grid');
      for(const [k,title,color] of FAM){
        const a=find(c,k);
        const tile=button(grid,'',()=>run(status,async()=>{
          status.textContent='Création · '+title+'…';status.scrollIntoView({block:'nearest'});
          preview(k,title,await generate(c,draft,k,title));
        }));
        tile.style.setProperty('--tone',color);
        if(a){const img=el(tile,'img');img.src=a.src;img.alt=title}
        el(tile,'b',title);el(tile,'span',a?'✓ Régénérer':'+ Générer');
      }
      button(card,'Terminer',close,'primary');
    }
    neutral(c)?gallery():describe();
  }
  return {open,valid,identity,index,neutral,count,back(){
    const root=$('#portraitStudio');
    if(!root)return false;
    if(root.hidden)root.resume();else close();
    return true;
  }};
})();
