// Вікно 180×110 навколо прицілу має бути доступне навіть за одночасних
// повідомлень, комбо, відліку орди та підказки дії.
import {mkdir,writeFile} from 'node:fs/promises';
import {openBrowserTest} from './_browser.mjs';
import {districtRoom} from './_district-net.mjs';
import {spawnRelay} from './_relay.mjs';
const coop=process.argv.includes('--coop');
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,isMobile:true,viewport:{width:844,height:390},deviceScaleFactor:2,
    serviceWorkers:'block',reducedMotion:'reduce'},captureConsole:false,
});
const output='shots/v810/tests/hud'+(coop?'-coop':'');
const relay=coop?await spawnRelay(8917):null;
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  if(coop) {
    const {boot,create}=districtRoom({A:page,B:null,BASE,RELAY:'ws://localhost:8917'});
    await boot(page,'CHN');
    await create('CHN');
    // Вимірюємо панель з довгими іменами для повної команди. Мережу
    // двох справжніх гравців перевіряє coop-entrances.
    await page.evaluate(()=>{
      const l=g.level,session=g.coop.session;
      for(let pid=2;pid<=4;pid++)session.roster.set(pid,{pid,nick:'Мандрівниця'+pid});
      g.coop.updateRoomChip();
      const net=l.net;
      net.update=()=>{};
      net.remotes=new Map([...session.roster].filter(([pid])=>pid>1).map(([pid,p])=>[pid,{
        ...p,health:pid===4?0:97,maxHealth:100,pos:l.player.pos.clone(),yaw:0,
      }]));
    });
  }else{
    await ctx.routeWebSocket('**/*',s=>s.close());
    await page.goto(BASE+'/?test&fresh&lang=uk&mute');
    await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
    await page.evaluate(async()=>{
      const g=window.g=window.__game;
      localStorage.setItem('zr-touch-coached','1');
      g.renderer.setAnimationLoop(null);
      g._ticker?.terminate();
      await g.startLevel('CHN');
    });
  }
  await page.evaluate(()=>{
    g.test.god();
    const l=g.level,h=g.hud;
    const door=l.world.barnDoorCollider;
    g.test.teleport(door.x,door.z-9.17);
    g.test.setAim(Math.PI,-.021);
    for(let i=0;i<28;i++){
      l.player.update(.05,g.input,false);
      l.missions.update(.05,g.input,true);
      l.world.update(.05,l.player.pos);
      l.effects.update(.05);
      g.input.postUpdate();
    }
    g.renderer.render(l.scene,l.player.camera);
    h.clearBanners();
    l.combo.n=16;
    l.zombies.hordeActive=true;
    l.zombies.hordeRemaining=37;
    l.missions.prompt={text:'Сумісти золоту стрілку з бірюзовою',hold:true,progress:.825};
    h.update(.05);
    for(let j=1;j<=6;j++)h.toast('Браму відкрито! Проведи мешканців до площі біля вежі. '+j);
    h.toast('⚠️ Бос розганяється — тікай убік!');
  });
  const result=[];
  for(const [width,height] of [[568,320],[640,360],[667,375],[740,360],[844,390],[932,430],[1024,600]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height]);
    for(const mode of ['horde','banner','boss']){
      const row=await page.evaluate(async({mode,coop})=>{
        const h=g.hud,l=g.level;
        h.clearBanners();
        l.zombies.hordeActive=mode!=='boss';
        if(mode==='banner')h.banner('МІСІЮ ВИКОНАНО!','Врятуй учених із дому сувоїв · +150 монет 💰');
        h.update(.017);
        if(mode==='boss')h.showBoss(true);
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const safe={left:innerWidth/2-90,right:innerWidth/2+90,top:innerHeight/2-55,bottom:innerHeight/2+55};
        const boxes={},issues=[];
        if(document.getElementById('mission-step').textContent!=='1/3')issues.push('wrong first step');
        const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
        const selectors=['#combat-info #combo.show','#horde-counter.show','#bossbar.show','#toasts .toast:not([hidden])',
          '#banner.show','#prompt.show','#mission-panel','#touch-util','#ammo','#health','#touch-right','#topright'];
        if(coop)selectors.push('#team-panel','#kid-chip','#coop-room');
        for(const sel of selectors){
          const el=document.querySelector(sel);
          if(!el)continue;
          const r=el.getBoundingClientRect();
          if(!r.width||!r.height)continue;
          const key=sel.split(' ')[0]==='#combat-info'?'#combo':sel.split(/[. ]/)[0];
          if(r.x<-.1||r.y<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1)issues.push('crop '+key);
          if(overlap(r,safe))issues.push('center '+key);
          for(const [name,box] of Object.entries(boxes)){
            if(overlap(r,box))issues.push(key+'/'+name);
          }
          boxes[key]=r.toJSON();
        }
        const count=document.querySelectorAll('#toasts .toast:not([hidden])').length;
        if(count!==(mode==='banner'?0:1))issues.push('messages '+count);
        if(!boxes['#'+(mode==='boss'?'bossbar':'horde-counter')])issues.push('missing meter');
        if(coop){
          if(!boxes['#team-panel']||!boxes['#coop-room'])issues.push('no team');
          for(const btn of ['[data-share]','[data-ping]']){
            const el=document.querySelector('#coop-room '+btn);
            if(!el){issues.push('missing '+btn);continue}
            const r=el.getBoundingClientRect();
            const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
            if(r.width<44||r.height<44||!el.contains(top))issues.push('hit '+btn);
          }
        }
        g.renderer.render(l.scene,l.player.camera);
        return {width:innerWidth,height:innerHeight,mode,boxes,issues};
      },{mode,coop});
      if(row.issues.length)console.log(width,mode,row.issues.join(' '));
      result.push(row);
      if(row.issues.length||mode==='horde')await page.screenshot({path:output+'/'+width+'-'+mode+'.png',scale:'css',animations:'disabled'});
    }
  }
  await writeFile(output+'/layouts.json',JSON.stringify(result,null,2)+'\n');
  if(coop&&!result.some(r=>r.issues.length)){
    await page.evaluate(()=>{g.coop._shareInvite=()=>{window.invites=(window.invites||0)+1}});
    let clicks=0;
    for(const [width,height] of [[568,320],[844,390],[1024,600]]){
      await page.setViewportSize({width,height});
      await page.locator('#coop-room [data-ping]').tap();
      assert.equal(await page.locator('#overlay-ping.show .ping-btn').count(),12);
      const overflow=await page.evaluate(()=>{
        const card=document.querySelector('#overlay-ping .overlay-card');
        return [card.scrollHeight-card.clientHeight,card.scrollWidth-card.clientWidth];
      });
      assert.deepEqual(overflow,[0,0],'усі стікери вміщуються '+width);
      await page.locator('#overlay-ping .panel-close').tap();
      await page.locator('#coop-room [data-share]').tap();
      assert.deepEqual(await page.evaluate(()=>[window.invites,!!document.querySelector('#overlay-ping.show')]),[++clicks,false]);
    }
  }
  const lifecycle=await page.evaluate(()=>{
    const h=g.hud;
    for(let i=0;i<400;i++)h._advanceNotices(.05);
    return [h.notices.length,h.el.toasts.childElementCount];
  });
  assert.deepEqual(lifecycle,[0,0]);
  assert.deepEqual(result.flatMap(r=>r.issues),[]);
  assert.deepEqual(errors,[]);
  console.log('Вільний центр, без перетинів, 21 комбінація.');
}finally {relay?.kill();await closeTest()}
