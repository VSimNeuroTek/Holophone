const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
 p.setDefaultTimeout(9000);
 try {
  await p.goto('http://127.0.0.1:8272');
  await p.waitForFunction(()=>bootReady);
  await p.waitForTimeout(1400);
  await p.click('#warnGo');
  await p.evaluate(()=>{
   API.keys[API.prov]=API.keys.google='test';
   GEN.max=15;
   window.requests=[];
   callModel=async()=>'Boucles noires';
   fetchT=async(url,opt)=>{
    const parts=JSON.parse(opt.body).contents[0].parts;
    requests.push(parts);
    const data=document.createElement('canvas').toDataURL().split(',')[1];
    return {ok:true,json:async()=>({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data}}]}}]})};
   };
  });
  const click=t=>p.locator('#h351Setup button,#portraitStudio button,#idBody button').filter({hasText:t}).first().click();
  await click('Son identité');
  assert.equal(await p.locator('#idBody input').count(),4);
  for(const [k,v] of Object.entries({first:'Camille',sex:'Femme',age:'21',orient:'Bi'}))
   await p.fill('#idBody [name='+k+']',v);
  await click('Enregistrer');
  assert.equal(await p.evaluate(()=>PortraitStudio.valid(C())),false);
  await p.fill('#idBody [name=age]','22');
  await click('Enregistrer');
  await click('Son apparence');
  await click('Proposer · Visage');
  await click('Utiliser');
  for(let i=1;i<4;i++)await p.locator('#portraitStudio textarea').nth(i).fill('Description '+i);
  await click('Créer le portrait neutre');
  await click('Régénérer');
  assert.equal(await p.locator('.portrait-grid').count(),0);
  await click('Valider');
  for(let i=0;i<10;i++){
   await p.locator('.portrait-grid button').nth(i).click();
   await click('Valider');
  }
  await click('Terminer');
  assert.equal(await p.evaluate(()=>requests.length===12&&requests.slice(2).every(parts=>parts[0].inlineData?.data)),true);
  await p.reload();
  await p.waitForFunction(()=>bootReady);
  assert.equal(await p.evaluate(()=>PortraitStudio.count(C())),10);
  assert.equal(await p.evaluate(()=>FAM.every(([mood])=>C().av[PortraitStudio.index(C(),{mood})].mood===mood)),true);
  await p.evaluate(()=>{
   const c=C();
   Object.assign(c.origin351,{setupPending:false,presenceFrozen:false,awaitingAwakening:false,awakeningActive:false});
   c.life={name:'travail',until:Date.now()+3600000};
   HolophoneV2.presence.update(c,true,null);
   if(c.life.name||c.life.next||c.life.until)throw Error('Activité planifiée résiduelle');
  });
  assert.deepEqual(errors,[]);
 } catch(e) {
  console.error((await p.locator('body').innerText()).slice(-800));
  throw e;
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
