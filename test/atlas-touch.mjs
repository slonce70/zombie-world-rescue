// Перемикання за живим DOM, великі й найнижчі горизонтальні екрани.
import {mkdir} from 'node:fs/promises';
import {openBrowserTest} from './_browser.mjs';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},isMobile:true,deviceScaleFactor:2,serviceWorkers:'block'},
  captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/tests/guide';
const panel=page.locator('#route-map'),zoom=panel.locator('#route-zoom');
const tap=async button=>button.tap({timeout:5000});
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  await page.addStyleTag({content:'#fps{display:none!important}'});
  await page.evaluate(()=>{
    window.g=window.__game;
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
  });
  for (const id of ['ESP','POL']){
    await page.evaluate(async id=>{
      if(g.level)g.endLevel();
      await g.startLevel(id);
      const l=g.level,w=l.world,d=l.missions.delegate,manor=w.zombieManor,t=w.castleDungeon;
      for(const act of g.test.storyObjectiveIds().slice(0,-1))g.test.completeStoryObjective(act);
      const m=d.get(t?'castle':'manor');
      if(t){
        w.destroyCastleGate();
        w.openCastleDungeon();
        g.test.teleport(t.tunnelStartX-3.1,t.entranceZ);
      }else{
        d._activateManorMission(m);
        g.test.teleport(manor.entrance.x-5,manor.entrance.z);
      }
      m.phase='rescue';
      m.title=t?'Дійди до кінця підземелля і звільни людей':'Піднімися на 2 поверх і врятуй людей';
      g.hud._bnQueue=[];g.hud.bannerT=0;
      g.level.player.yaw=-Math.PI*.5;
    },id);
    for(const [width,height] of [[844,390],[568,320],[1024,568]]){
      await page.setViewportSize({width,height});
      await page.evaluate(async()=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        g._step(.021,true);g._step(.02,false);
      });
      await tap(page.locator('#route-toggle'));
      assert.equal(await zoom.innerText(),'Карта країни');
      const frame=()=>panel.evaluate(el=>{
        const box=el.getBoundingClientRect();
        if(box.x<0||box.y<0||box.right>innerWidth||box.bottom>innerHeight)throw Error('план не вміщується');
        const b=el.querySelector('#route-close').getBoundingClientRect();
        for(const n of el.querySelectorAll('header *')){
          const r=n.getBoundingClientRect();
          if(r.width&&n.scrollWidth>n.clientWidth+1)throw Error('обрізаний текст '+n.textContent);
          if(r.width&&r.bottom>el.querySelector('canvas').getBoundingClientRect().top+.5)throw Error('перекриття плану');
        }
        if(b.width<43||b.height<43)throw Error('мала зона закриття');
        return el.querySelector('canvas').toDataURL();
      });
      const base=await frame();
      await page.screenshot({path:output+'/'+id+'-'+width+'.png'});
      await tap(zoom);
      assert.equal(await zoom.innerText(),'План приміщення');
      assert.ok(await frame()!==base,'карта має змінити масштаб');
      if(width===568)await page.screenshot({path:output+'/'+id+'-country.png'});
      await tap(zoom);
      assert.ok(await frame()===base,'повертаємось у те ж місце');
      await tap(panel.locator('#route-close'));
      assert.ok(!await panel.isVisible());
      console.log(id,width,'×',height,'✓');
    }
  }
  // Гравець спершу відстежує друга. Після відкриття другого
  // етапу перемикання на мур має одночасно змінити і стрілку HUD.
  await page.setViewportSize({width:568,height:320});
  await page.evaluate(async()=>{
    g.endLevel();
    await g.startLevel('CHN');
    g.level.rescueCage.seen=true;
    g._step(.016,false);
  });
  await tap(page.locator('#route-toggle'));
  assert.match(await zoom.innerText(),/До друга/);
  await tap(zoom);
  assert.equal(await page.evaluate(()=>g.hud._waypointTarget(g.level).icon),'🤝');
  await tap(panel.locator('#route-close'));
  await page.evaluate(()=>{
    g.test.completeStoryObjective(g.test.storyObjectiveIds()[0]);
    g._step(.05,true);g._step(.05,false);
  });
  await tap(page.locator('#route-toggle'));
  assert.match(await zoom.innerText(),/стіні/);
  await tap(zoom);
  assert.ok(await page.evaluate(()=>g.hud._waypointTarget(g.level).onWall&&!g.level.rescueCage.tracking));
  await page.screenshot({path:output+'/CHN-wall.png',animations:'disabled'});
  await page.keyboard.press('j');
  await page.evaluate(()=>window.__game._step(.016,false));
  assert.match(await zoom.innerText(),/стіні/);
  assert.ok(await page.evaluate(()=>!g.hud._waypointTarget(g.level).onWall));
  console.log('CHN · друг → стіна → вогонь ✓');
  assert.deepEqual(errors,[]);
}finally {await closeTest()}
